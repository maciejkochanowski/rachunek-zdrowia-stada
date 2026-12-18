"""Ladder, prices, AMU, programme and vectors: hand checks and consistency with the stored vectors."""
import json
import math
import re
from pathlib import Path

import pytest

from rzs import amu, ladder, model, prices, programme, spec, vectors

ROOT = Path(__file__).resolve().parents[2]
Z = 1.959963984540054


def test_packaged_spec_is_the_repository_spec():
    packaged = Path(spec.__file__).resolve().parent / "data" / "model-spec.json"
    assert packaged.read_bytes() == (ROOT / "spec" / "model-spec.json").read_bytes()


def test_rung_boxes_from_published_numbers():
    R = ladder.rung_boxes()
    assert R["R1"] == {"dAdg": (5.9, 5.9), "dMort": (1.1, 1.1), "dFcr": (0, 0)}
    assert R["R2"]["dAdg"] == pytest.approx((767.0 - 761.9, 5.9), abs=1e-12)
    assert R["R2"]["dMort"] == pytest.approx((3.0 - 2.1, 1.1), abs=1e-12)
    assert R["R3"]["dAdg"] == pytest.approx((5.9 - Z * 3.4, 5.9 + Z * 3.4), abs=1e-12)
    assert R["R3"]["dMort"] == pytest.approx((1.1 - Z * 0.5, 1.1 + Z * 0.5), abs=1e-12)
    assert R["R3"]["dFcr"] == pytest.approx((-0.1, 0.1), abs=1e-12)
    assert R["R4"]["dAdg"] == pytest.approx((-177.95, 172.2), abs=1e-9)
    assert R["R4"]["dMort"] == pytest.approx((-2.325, 2.825), abs=1e-12)
    assert R["R4"]["dFcr"] == pytest.approx((-0.475, 0.475), abs=1e-12)
    ids = ["R1", "R2", "R3", "R4"]
    for o in ladder.OUTCOMES:
        for p, q in zip(ids, ids[1:]):
            assert R[q][o][0] <= R[p][o][0] and R[q][o][1] >= R[p][o][1]


def test_quartile_bounds_are_sharp():
    """The bound is attained by a distribution with 25% mass at a, q1, m, q3 (lower) and at q1, m, q3, b (upper)."""
    lo, hi = ladder._qbounds((10, 20, 30), 0.0, (0, 100))
    assert (lo, hi) == (15.0, 40.0)


@pytest.mark.parametrize("refill", [True, False])
def test_target_fcr_and_break_even(refill):
    b = dict(vectors.EX_B, refill=refill)
    a = vectors.assumptions(b)
    ch = dict(dVet=3, costPerPig=3, oneOff=10000, years=5)
    th = dict(dAdg=5.9, dMort=0.6, finalFcr=2.8, dFcr=0.3)
    r = ladder.scenario(b, a, dict(ch, **th))
    assert r["B"]["parts"]["feed"] == pytest.approx(0.976 * 90 * 2.8 * 1.15)
    assert ladder.ladder(b, a, ch, th)[0]["L"] == pytest.approx(r["net"])
    m = ladder.fcr_metrics(b, r)
    assert m["perPig"] * r["B"]["pigs"] == pytest.approx(r["net"])
    assert m["flatNet"] == pytest.approx(r["net"])
    assert ladder.scenario(b, a, {**ch, **th, "finalFcr": m["limit"]})["net"] == pytest.approx(0, abs=1e-7)
    if not refill:
        assert r["net"] == pytest.approx(-121.4095132)
        assert m["limit"] == pytest.approx(2.798798116)
    with pytest.raises(ValueError):
        ladder.scenario(b, a, {"finalFcr": 0})


def test_decisions():
    assert ladder.decide(0, 1)["decision"] == "adopt_dominant"
    assert ladder.decide(-1, 0)["decision"] == "reject_dominated"
    assert ladder.decide(-2, 3)["decision"] == "adopt_minimax_regret"
    assert ladder.decide(-3, 2)["decision"] == "reject_minimax_regret"
    assert ladder.decide(-2, 2)["decision"] == "indifferent"
    t = ladder.thresholds(-100.0, 300.0)
    assert t == {"dominant_up_to": -100.0, "minimax_regret_up_to": 100.0}


def test_threshold_is_where_decision_flips():
    """The total limit replaces the annual payment. Only the unused part can be added."""
    b = vectors.EX_B
    a = vectors.assumptions(b)
    box = ladder.rung_boxes()["R3"]
    ch = dict(dVet=3, costPerPig=3, oneOff=10000, years=5)
    bd = ladder.bounds(b, a, ch, box)
    thr = ladder.thresholds(bd["G_L"], bd["G_U"])["minimax_regret_up_to"]
    bd2 = ladder.bounds(b, a, dict(ch, oneOff=thr, years=1), box)
    assert bd2["L"] + bd2["U"] == pytest.approx(0, abs=1e-6)
    extra = ladder.thresholds(bd["L"], bd["U"])["minimax_regret_up_to"]
    assert extra == pytest.approx(thr - 2000)
    bd3 = ladder.bounds(b, a, dict(ch, oneOff=10000 + 5 * extra), box)
    assert bd3["L"] + bd3["U"] == pytest.approx(0, abs=1e-6)


def test_mulberry32_known_values():
    g = prices.mulberry32(20261204)
    assert [g() for _ in range(3)] == [0.4829531970899552, 0.6374676111154258, 0.3480414592195302]


def test_price_pairs_come_from_the_eurostat_series():
    """Spec pairs = observed ratios divided by their geometric means (evidence/price_changes_pl.csv)."""
    import csv
    rows = list(csv.DictReader(open(ROOT / "evidence" / "price_changes_pl.csv", encoding="utf-8")))
    pr = spec.load()["price_risk"]
    assert len(pr["pairs"]) == len(rows) == 30
    gp = math.exp(sum(math.log(float(r["live_pig_ratio"])) for r in rows) / len(rows))
    gf = math.exp(sum(math.log(float(r["pig_feed_ratio"])) for r in rows) / len(rows))
    for (p, f), r in zip(pr["pairs"], rows):
        assert p == pytest.approx(float(r["live_pig_ratio"]) / gp, abs=1e-9)
        assert f == pytest.approx(float(r["pig_feed_ratio"]) / gf, abs=1e-9)
    assert sum(math.log(p) for p, _ in pr["pairs"]) == pytest.approx(0, abs=1e-8)


def test_bootstrap_uses_every_year_about_equally():
    d = prices.draws(30000, 11, spec.load()["price_risk"]["pairs"])
    counts = {}
    for x in d:
        counts[tuple(x)] = counts.get(tuple(x), 0) + 1
    assert len(counts) == 30 and min(counts.values()) > 800 and max(counts.values()) < 1200


def test_r4_breakdown():
    b, a = vectors.EX_B, vectors.assumptions(vectors.EX_B)
    ch = dict(dVet=3, costPerPig=3, oneOff=10000, years=5)
    r = ladder.r4_breakdown(b, a, ch)
    assert r["at_hull"]["support"] == {"adg": [714.3, 816.3], "mort": [1.4, 4.2], "fcr": [2.6, 2.8]}
    if r["first_change"] is not None:
        c = r["first_change"]["c"]
        before = ladder.r4_box_with_support(ladder.support_at(round(c - 0.01, 6)))
        bd = ladder.bounds(b, a, ch, before)
        assert ladder.decide(bd["L"], bd["U"])["decision"] == r["at_hull"]["decision"]
    # the default R4 (plausibility ranges) equals R4 computed with those ranges as support
    sup = spec.load()["ladder"]["support"]
    assert ladder.r4_box_with_support({k: sup[k] for k in ("adg", "mort", "fcr")}) == ladder.rung_boxes()["R4"]


def test_price_risk_mean_matches_linearity():
    """NB is affine in the two prices, so its mean over the draws equals NB at the mean multipliers."""
    b, a = vectors.EX_B, vectors.assumptions(vectors.EX_B)
    ch, th = dict(dVet=3, costPerPig=3, oneOff=10000, years=5), dict(dAdg=5.9, dMort=0.6, dFcr=0)
    pairs = spec.load()["price_risk"]["pairs"]
    d = prices.draws(4000, 7, pairs)
    mp, mf = sum(x for x, _ in d) / len(d), sum(y for _, y in d) / len(d)
    res = prices.simulate(b, a, ch, th, {}, 4000, 7, pairs)
    direct = model.run(dict(b, price=b["price"] * mp, feedPrice=b["feedPrice"] * mf), a, dict(ch, **th))["net"]
    assert res["R0"]["mean"] == pytest.approx(direct, rel=1e-9, abs=1e-6)


def test_amu_by_hand():
    cats = {"weaned": {"animal_days": 1000 * 50, "stage_days": 50}, "fattening": {"animal_days": 950 * 100, "stage_days": 100}}
    rows = [dict(category="weaned", mode="group", ameg="D", animals=1000, days=5),
            dict(category="fattening", mode="individual", ameg="B", mg=35000, dddvet=10)]
    r = amu.herd_amu(cats, rows)
    assert r["ti"]["weaned"] == pytest.approx(10.0)
    assert r["ti"]["fattening"] == pytest.approx(100 * 100 / 95000)  # 35000 / (10 x 35 kg) = 100 DDD
    assert r["lifetime_ti"] == pytest.approx((10.0 * 50 + 100 * 100 / 95000 * 100) / 150)
    assert r["ameg_b_share"] == pytest.approx(100 / 5100)
    assert r["group_share"] == pytest.approx(5000 / 5100)
    with pytest.raises(ValueError):
        amu.herd_amu(cats, [dict(category="weaned", mg=10, dddvet=0)])


def test_ameg_missing_class_bounds_and_zero_use():
    cats = {"weaned": {"animal_days": 500}}
    rows = [dict(category="weaned", substance="Colistin", animals=10, days=2),
            dict(category="weaned", ameg="D", animals=50, days=1),
            dict(category="weaned", animals=30, days=1)]
    r = amu.herd_amu(cats, rows)
    assert math.isnan(r["ameg_b_share"])
    assert r["ameg_b_bounds"] == pytest.approx((0.2, 0.5))
    assert amu.herd_amu(cats, rows[-1:])["ameg_b_bounds"] == (0, 1)
    rows[-1]["ameg"] = "D"
    assert amu.herd_amu(cats, rows)["ameg_b_share"] == pytest.approx(0.2)
    assert amu.herd_amu(cats, [])["ameg_b_bounds"] is None


def test_programme_interval_and_bounds():
    assert programme.reduction_interval() == (0.13, 0.61)
    assert programme.reduction_interval(include_sensitivity=True) == (0.13, 0.61)
    r = programme.cost_per_avoided_day(10000, 0.13, 0.61, -2000.0, 1000.0, 3000.0)
    assert r["gross"] == pytest.approx((3000 / 6100, 3000 / 1300))
    assert r["net"] == pytest.approx((-1000 / 1300, 2000 / 1300))
    assert programme.cost_per_avoided_day(10000, 0.0, 0.5, -1, 1, 1)["net"] is None


def test_programme_cost_depends_on_selected_growth_range_with_refill():
    b = dict(vectors.EX_B, refill=True, emptyDays=0, adg=800)
    a = vectors.assumptions(b)
    ch = dict(costPerPig=3, oneOff=10000, years=5)
    box = dict(dAdg=(-80, 160), dMort=(0, 0), dFcr=(0, 0))
    # No empty days: throughput is proportional to ADG, so 900 to 1200 pigs.
    cost = programme.annual_cost_bounds(b, a, ch, box)
    assert cost == pytest.approx((4700, 5600))
    assert programme.annual_cost_bounds(dict(b, refill=False), a, ch, box) == (5000, 5000)
    r = programme.cost_per_avoided_day(1000, 0.2, 0.5, -400, 600, cost)
    assert r["gross"] == pytest.approx((4700 / 500, 5600 / 200))
    assert r["net"] == pytest.approx((-600 / 200, 400 / 200))


@pytest.mark.parametrize("lo, hi", [(0.8, 0.2), (0.2, 1.01), (0.1, math.nan)])
def test_programme_rejects_impossible_ranges(lo, hi):
    with pytest.raises(ValueError):
        programme.cost_per_avoided_day(1000, lo, hi, -10, 10, 300)


def test_vectors_file_is_current():
    assert vectors.check() == []


def test_spec_provenance_keys_exist_in_extraction_sheet():
    import csv
    ids = {r["id"] for r in csv.DictReader(open(ROOT / "evidence" / "extraction.csv", encoding="utf-8"))}
    s = json.loads((ROOT / "spec" / "model-spec.json").read_text(encoding="utf-8"))
    found = []

    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("source", "id") and isinstance(v, str) and re.fullmatch(r"[A-Z0-9]+(_[A-Z0-9]+)+", v):
                    found.append(v)
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    walk(s)
    assert found, "no provenance keys found"
    missing = sorted(set(found) - ids)
    assert not missing, missing


def test_numbers_in_spec_evidence_match_extraction_sheet():
    import csv
    rows = {r["id"]: r for r in csv.DictReader(open(ROOT / "evidence" / "extraction.csv", encoding="utf-8"))}
    s = spec.load()
    ev = s["evidence"]
    assert ev["flemish_did"]["dAdg"]["est"] == float(rows["RG16_ADWG_DID"]["value"])
    assert -ev["flemish_did"]["dMort"]["est"] == float(rows["RG16_MF_DID"]["value"])
    for var, rid in (("adg", "CT16_ADG"), ("fcr", "CT16_FCR"), ("mort", "CT16_MF")):
        r = rows[rid]
        med = [float(x) for x in r["value"].split(";")]
        lo = [float(x) for x in r["lo"].split(";")]
        hi = [float(x) for x in r["hi"].split(";")]
        assert ev["minapig_finishing"][var]["before"] == [lo[0], med[0], hi[0]]
        assert ev["minapig_finishing"][var]["after"] == [lo[1], med[1], hi[1]]
    progs = {d["id"]: d["reduction_pct"] for d in s["programme"]["datasets"]}
    for pid, rid in (("flemish", "P17_AMU_BS"), ("minapig", "C17_AMU"), ("belgian_rwa", "B22_AMU"),
                     ("dutch_high_users", "PR24_AMU"), ("dutch_ssuis_vets", "W24_AMU")):
        assert [-float(x) for x in rows[rid]["value"].split(";")] == progs[pid]
    assert s["amu"]["weights_kg"]["value"] == dict(zip(["suckling", "weaned", "fattening", "gilts", "sows"],
                                                       [int(x) for x in rows["R20_WEIGHTS"]["value"].split(";")]))
    ti200 = iter((0, 1))
    for ref in s["amu"]["references"]:
        r = rows[ref["id"]]
        assert f'per {ref["per"]} pig-days' in r["unit"]
        if ref["id"] == "R20_TI200":
            i = next(ti200)
            for key, col in (("median", "value"), ("q25", "lo"), ("q75", "hi")):
                assert ref[key] == float(r[col].split(";")[i])
        else:
            assert ref["median"] == float(r["value"]) and ref["p10"] == float(r["lo"]) and ref["p90"] == float(r["hi"])
    for stage, rid in (("fin", "R20_TIF"), ("nur", "R20_TIW")):
        ref = s["programme"]["minapig_by_stage"][stage]
        r = rows[rid]
        assert ref["source"] == rid and ref["n"] == int(r["n"])
        assert ref["medians"] == [float(x) for x in r["value"].split(";")]
        assert f'per {ref["per"]} pig-days' == r["unit"]
        assert r["quote"].endswith(str(ref["p"])) and ("<" in r["quote"]) == (ref["op"] == "<")
    assert math.isclose(s["core"]["lung_adg_loss_g_per_pct"]["value"] * 10, float(rows["TH02_LUNG"]["value"]))


def test_ema_dddvet_lookup_and_ameg():
    assert amu.dddvet("Colistin", "Oral except premix") == 5.0
    assert amu.dddvet("Tiamulin", "Premix") == 9.7
    assert amu.dddvet("Ampicillin", "Premix") == 30.0          # no premix value: oral except premix applies
    assert amu.dddvet("Amoxicillin + clavulanic acid", "Parenteral") == 8.9
    assert amu.dddvet("Lincomycin_spec", "Premix") == 2.2
    assert amu.dddvet("Gamithromycin_LA", "Parenteral") is None  # not assigned by EMA
    with pytest.raises(KeyError):
        amu.dddvet("Cefquinome", "Premix")
    assert [amu.ameg_category(x) for x in ("Colistin", "Enrofloxacin", "Ceftiofur_LA", "Tylosin", "Amoxicillin",
                                          "Amoxicillin + clavulanic acid", "Spectinomycin_linc", "Paromomycin")] == \
        ["B", "B", "B", "C", "D", "C", "D", "C"]
    cats = {"weaned": {"animal_days": 1000 * 50, "stage_days": 50}}
    r = amu.herd_amu(cats, [dict(category="weaned", mode="group", substance="Colistin", route="Oral except premix", mg=35000)])
    assert r["ti"]["weaned"] == pytest.approx(100 * (35000 / (5.0 * 7)) / 50000)
    assert r["ameg_b_share"] == 1.0


def test_dddvet_table_matches_extraction_and_has_all_rows():
    import csv
    rows = list(csv.DictReader(open(ROOT / "evidence" / "ema_dddvet_pigs.csv", encoding="utf-8")))
    spec_rows = spec.load()["amu"]["dddvet"]["rows"]
    assert len(rows) == len(spec_rows) == 115
    for r, q in zip(rows, spec_rows):
        assert q[0] == r["substance"] and q[1] == r["route"]
        assert q[2] == (None if r["dddvet_mg_per_kg"] == "" else float(r["dddvet_mg_per_kg"]))
    subs = {r["substance"].split("_")[0] for r in rows}
    assert subs <= set(spec.load()["amu"]["ameg"]["substances"])
