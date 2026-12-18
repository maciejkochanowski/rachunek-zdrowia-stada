"""Build the shared test vectors (tests/vectors/cross_impl.json).

Inputs are fixed or drawn from a seeded generator and rounded, so the file is reproducible.
Expected outputs are the Python reference values; the JavaScript test (v2/tests/test.js) must
reproduce them within 1e-9 relative or 1e-6 absolute (validation plan D4).

    python -m rzs.vectors            # write tests/vectors/cross_impl.json
    python -m rzs.vectors --check    # recompute and compare with the stored file
"""
import json
import math
import random
import sys
from pathlib import Path

from . import amu, ladder, model, prices, programme
from .spec import load

OUT = Path(__file__).resolve().parents[2] / "tests" / "vectors" / "cross_impl.json"

EX_B = dict(n=1000, wi=30, wo=120, adg=850, fcr=2.8, mort=3, price=4.8, feedPrice=1150, weaner=200, vet=18,
            dayCost=0.4, refill=False, emptyDays=7)
EX_NB = dict(n=2600, wi=7, wo=30, adg=430, fcr=1.7, mort=2.5, price=200 / 30, feedPrice=1700, weaner=100, vet=10,
             dayCost=0.15, refill=False, emptyDays=5)
EX_SOW = dict(n=100, lb=13.5, lsy=2.3, mort=13, value=100, cPig=25, feedKg=1200, feedPrice=1100, vet=150, other=400)


def _r(x, d=4):
    return round(x, d)


def random_herd(rng):
    return dict(n=rng.randint(50, 20000), wi=_r(rng.uniform(15, 50), 2), wo=_r(rng.uniform(90, 150), 2),
                adg=_r(rng.uniform(500, 1200), 1), fcr=_r(rng.uniform(2.2, 3.8), 3), mort=_r(rng.uniform(0, 10), 2),
                price=_r(rng.uniform(3, 8), 3), feedPrice=_r(rng.uniform(800, 2400), 1), weaner=_r(rng.uniform(100, 500), 1),
                vet=_r(rng.uniform(0, 40), 2), dayCost=_r(rng.uniform(0, 1.5), 3), refill=rng.random() < 0.5,
                emptyDays=rng.randint(0, 14))


def random_change(rng):
    return dict(dAdg=_r(rng.uniform(-50, 80), 2), dFcr=_r(rng.uniform(-0.2, 0.3), 3), dMort=_r(rng.uniform(-2, 4), 2),
                dVet=_r(rng.uniform(-5, 20), 2), costPerPig=_r(rng.uniform(0, 10), 2), oneOff=_r(rng.uniform(0, 50000), 0),
                years=rng.randint(1, 10))


def assumptions(b, k=0.5, mj=13.0):
    return dict(k=k, fm=model.maintenance_feed(b["wi"], b["wo"], mj))


def _clean(o):
    """JSON-safe: NaN -> None, tuples -> lists, int dict keys -> str."""
    if isinstance(o, float):
        return None if math.isnan(o) else o
    if isinstance(o, dict):
        return {str(k): _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    return o


def build():
    s = load()
    rng = random.Random(20261204)
    v = {"spec_version": s["spec_version"], "tolerance": {"relative": 1e-9, "absolute": 1e-6}}

    v["maintenance_feed"] = [{"in": [wi, wo, mj], "out": model.maintenance_feed(wi, wo, mj)}
                             for wi, wo, mj in [(30, 120, 13), (7, 30, 13), (22.1, 111, 13.5), (15, 150, 11)]]

    runs = []
    fixed = [(EX_B, {}), (EX_B, {"dMort": 1}), (EX_B, {"dFcr": 0.05}), (EX_B, {"dAdg": 10}), (EX_B, {"dVet": 1}),
             (dict(EX_B, refill=True), {"dAdg": 10}), (EX_B, {"dFcr": 0.05, "costPerPig": 2, "oneOff": 10000, "years": 5}),
             (EX_NB, {}), (EX_NB, {"dAdg": 10, "dMort": 0.5, "dVet": 2, "costPerPig": 1, "oneOff": 8000, "years": 5})]
    for b, ch in fixed:
        runs.append({"b": b, "a": assumptions(b), "ch": ch})
    for _ in range(300):
        b = random_herd(rng)
        runs.append({"b": b, "a": assumptions(b, k=_r(rng.uniform(0, 1), 3), mj=_r(rng.uniform(11, 15), 2)),
                     "ch": random_change(rng)})
    for c in runs:
        c["out"] = model.run(c["b"], c["a"], c["ch"])
    v["run"] = runs

    sows = [{"b": EX_SOW, "ch": ch} for ch in ({}, {"dMort": 1}, {"dLb": 0.1}, {"dLsy": 0.05}, {"dVet": 10},
                                               {"dMort": 2, "costPerUnit": 20, "oneOff": 5000, "years": 5})]
    for _ in range(50):
        b = dict(n=rng.randint(20, 3000), lb=_r(rng.uniform(9, 20), 2), lsy=_r(rng.uniform(1.8, 2.6), 3),
                 mort=_r(rng.uniform(3, 30), 2), value=_r(rng.uniform(50, 400), 1), cPig=_r(rng.uniform(5, 80), 1),
                 feedKg=_r(rng.uniform(900, 1500), 0), feedPrice=_r(rng.uniform(800, 2400), 0),
                 vet=_r(rng.uniform(0, 300), 1), other=_r(rng.uniform(0, 1000), 0))
        ch = dict(dLb=_r(rng.uniform(-1, 2), 2), dLsy=_r(rng.uniform(-0.2, 0.3), 3), dMort=_r(rng.uniform(-3, 8), 2),
                  dVet=_r(rng.uniform(-20, 60), 1), costPerUnit=_r(rng.uniform(0, 60), 1), oneOff=_r(rng.uniform(0, 20000), 0),
                  years=rng.randint(1, 10))
        sows.append({"b": b, "ch": ch})
    for c in sows:
        c["out"] = model.run_sow(c["b"], c["ch"])
    v["run_sow"] = sows

    v["explain_grow"] = [{"b": b, "a": assumptions(b), "out": model.explain_grow(b, assumptions(b))} for b in (EX_B, EX_NB)]

    bes = []
    for lever, hi in (("dAdg", 400), ("dFcr", 1.4), ("dMort", 3), ("dVet", 18)):
        base = {"costPerPig": 2, "oneOff": 10000, "years": 5}
        a = assumptions(EX_B)
        x = model.break_even(lambda t: model.run(EX_B, a, dict(base, **{lever: t}))["net"], hi)
        bes.append({"b": EX_B, "a": a, "base": base, "lever": lever, "hi": hi, "out": x})
    v["break_even"] = bes

    v["signal"] = [{"n": 500, "days": 106, "rows": rows, "out": model.signal(500, 106, rows)} for rows in (
        [dict(reason="resp", animals=500, days=5, mode="group", week=3), dict(reason="resp", animals=30, days=3, mode="ind", week=3.7),
         dict(reason="other", animals=12, days=3, mode="ind")],)]

    v["rung_boxes"] = ladder.rung_boxes(s)
    lads = []
    for b, ch, th in [(EX_B, dict(dVet=3, costPerPig=3, oneOff=10000, years=5), dict(dAdg=5.9, dMort=0.6, dFcr=0)),
                      (dict(EX_B, refill=True), dict(dVet=3, costPerPig=3, oneOff=10000, years=5), dict(dAdg=5.9, dMort=0.6, dFcr=0))]:
        lads.append({"b": b, "a": assumptions(b), "ch": ch, "theta": th, "out": ladder.ladder(b, assumptions(b), ch, th, s)})
    for _ in range(40):
        b = random_herd(rng)
        ch = random_change(rng)
        for key in ("dAdg", "dMort", "dFcr"):
            ch.pop(key)
        th = dict(dAdg=_r(rng.uniform(0, 20), 2), dMort=_r(rng.uniform(0, 2), 2), dFcr=_r(rng.uniform(0, 0.1), 3))
        lads.append({"b": b, "a": assumptions(b), "ch": ch, "theta": th, "out": ladder.ladder(b, assumptions(b), ch, th, s)})
    direct = dict(dAdg=5.9, dMort=0.6, dFcr=0.1, finalFcr=2.8)
    costs = lads[0]["ch"]
    a = assumptions(EX_B)
    lads.append(dict(b=EX_B, a=a, ch=costs, theta=direct, out=ladder.ladder(EX_B, a, costs, direct, s)))
    v["ladder"] = lads
    v["fcr_metrics"] = []
    for case in lads:
        r = ladder.scenario(case["b"], case["a"], {**case["ch"], **case["theta"]})
        v["fcr_metrics"].append(ladder.fcr_metrics(case["b"], r))

    v["mulberry32"] = [{"seed": seed, "out": [g() for g in [prices.mulberry32(seed)] for _ in range(25)]}
                       for seed in (0, 1, 20261204, 2 ** 31 - 1, 123456789)]
    v["draws"] = [{"n": 50, "seed": seed, "out": prices.draws(50, seed, s["price_risk"]["pairs"])} for seed in (1, 20261204)]
    pv = [3.0, 1.0, 2.0, 5.0, 4.0]
    v["percentile"] = [{"x": pv, "q": q, "out": prices.percentile(sorted(pv), q)} for q in (0, 0.05, 0.5, 0.95, 1)]
    boxes = ladder.rung_boxes(s)
    v["simulate"] = [{"b": EX_B, "a": assumptions(EX_B), "ch": dict(dVet=3, costPerPig=3, oneOff=10000, years=5),
                      "theta": dict(dAdg=5.9, dMort=0.6, dFcr=0), "n": 400, "seed": 20261204,
                      "out": prices.simulate(EX_B, assumptions(EX_B), dict(dVet=3, costPerPig=3, oneOff=10000, years=5),
                                             dict(dAdg=5.9, dMort=0.6, dFcr=0), boxes, 400, 20261204, s["price_risk"]["pairs"])}]
    v["r4_breakdown"] = [{"b": b, "a": assumptions(b), "ch": ch, "out": ladder.r4_breakdown(b, assumptions(b), ch, s)}
                         for b, ch in [(EX_B, dict(dVet=3, costPerPig=3, oneOff=10000, years=5)),
                                       (dict(EX_B, refill=True, price=5.5), dict(dVet=1, costPerPig=1, oneOff=0, years=1))]]

    cats = {"suckling": {"animal_days": 1200 * 26, "stage_days": 26}, "weaned": {"animal_days": 1150 * 49, "stage_days": 49},
            "fattening": {"animal_days": 1100 * 110, "stage_days": 110}, "sows": {"animal_days": 100 * 365, "stage_days": None}}
    rows = [dict(category="weaned", mode="group", ameg="D", animals=1150, days=5),
            dict(category="weaned", mode="individual", ameg="B", animals=40, days=3),
            dict(category="suckling", mode="individual", ameg="C", mg=20000, dddvet=10),
            dict(category="fattening", mode="group", ameg="D", mg=440000, dddvet=20),
            dict(category="sows", mode="individual", ameg="B", animals=6, days=3)]
    rows_ema = [dict(category="weaned", mode="group", substance="Colistin", route="Oral except premix", mg=40000),
                dict(category="weaned", mode="group", substance="Ampicillin", route="Premix", mg=120000),
                dict(category="fattening", mode="group", substance="Tiamulin", route="Premix", mg=300000),
                dict(category="fattening", mode="individual", substance="Amoxicillin + clavulanic acid", route="Parenteral", mg=9000),
                dict(category="fattening", mode="group", substance="Lincomycin_spec", route="Premix", mg=50000),
                dict(category="sows", mode="individual", substance="Oxytetracycline", animals=5, days=4)]
    v["herd_amu"] = [{"categories": cats, "rows": rows, "out": amu.herd_amu(cats, rows, s)},
                     {"categories": cats, "rows": rows_ema, "out": amu.herd_amu(cats, rows_ema, s)}]
    partial = [rows[1], dict(category="weaned", mode="group", animals=50, days=4)]
    v["herd_amu"].append({"categories": cats, "rows": partial, "out": amu.herd_amu(cats, partial, s)})

    r_lo, r_hi = programme.reduction_interval(s)
    v["programme"] = [{"in": [td, r_lo, r_hi, L, U, c], "out": programme.cost_per_avoided_day(td, r_lo, r_hi, L, U, c)}
                      for td, L, U, c in [(25000, -11834.0, 18958.0, 5000.0), (8000, 100.0, 900.0, 300.0), (0, -1.0, 1.0, 10.0)]]
    refill = lads[1]
    r4 = refill["out"][-1]
    cost = programme.annual_cost_bounds(refill["b"], refill["a"], refill["ch"], r4["box"])
    args = [3410, r_lo, r_hi, r4["L"], r4["U"], cost]
    v["programme"].append({"in": args, "out": programme.cost_per_avoided_day(*args)})
    v["reduction_interval"] = [r_lo, r_hi]
    return _clean(v)


def _cmp(a, b, path, tol, errs):
    if isinstance(a, dict):
        for k in a:
            _cmp(a[k], b.get(k) if isinstance(b, dict) else None, path + "." + k, tol, errs)
    elif isinstance(a, list):
        if not isinstance(b, list) or len(a) != len(b):
            errs.append(path)
            return
        for i, (x, y) in enumerate(zip(a, b)):
            _cmp(x, y, f"{path}[{i}]", tol, errs)
    elif isinstance(a, float) and isinstance(b, (int, float)) and not isinstance(b, bool):
        if abs(a - b) > max(tol["absolute"], tol["relative"] * abs(a)):
            errs.append(f"{path}: {a} vs {b}")
    elif a != b:
        errs.append(f"{path}: {a!r} vs {b!r}")


def check():
    stored = json.loads(OUT.read_text(encoding="utf-8"))
    fresh = json.loads(json.dumps(build()))
    errs = []
    _cmp(stored, fresh, "", stored["tolerance"], errs)
    return errs


if __name__ == "__main__":
    if "--check" in sys.argv:
        e = check()
        print("vectors match" if not e else "\n".join(e[:50]))
        sys.exit(1 if e else 0)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(build(), indent=1) + "\n", encoding="utf-8")
    print("written", OUT)
