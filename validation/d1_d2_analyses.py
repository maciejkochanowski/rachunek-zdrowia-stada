"""Validation D1 and D2: what can be run on public data, and why the frozen tests are INCONCLUSIVE.

D1b exploratory (not the frozen test): finishing-stage part of the Rojo-Gimeno et al. (2016)
Pigs2win result, recomputed with the v1.1 model for the 11 Flemish virtual farms (Table 3), the
DID effects (Table 7) and the median direct costs. Farrowing effects (FI, LS) are omitted because
their unit is unresolved (extraction rows RG16_FI_DID, RG16_LS_DID); sow and piglet feed use is
not reported. The comparison shows how much of the published result a finishing-only account
explains; it is not a PASS/FAIL test.

D2 secondary (not the frozen test): leave-one-dataset-out on the relative AMU change, using the
range of the remaining datasets' reported reductions (no within-study variances are published,
so the frozen REML/Hartung-Knapp step cannot be run).

Run from the repository root: python validation/d1_d2_analyses.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from rzs import model  # noqa: E402
from rzs.spec import load  # noqa: E402

# Rojo-Gimeno et al. 2016, Table 3 (finishing phase) and number of sows; Table 9 "no volatility" means
T3 = {
    "start_kg": [22.1, 23.2, 23.0, 20.0, 22.0, 22.0, 21.1, 20.1, 24.7, 24.5, 23.5],
    "PFF": [0.26, 0.26, 0.25, 0.26, 0.26, 0.24, 0.25, 0.26, 0.26, 0.24, 0.27],
    "final_kg": [111, 107, 109, 111, 111, 121, 111, 111, 108, 114, 111],
    "present": [1239.0, 941.1, 895.7, 1229.2, 1171.8, 1707.4, 1203.9, 1071.4, 339.2, 1020.0, 803.5],
    "PYF": [1.20, 1.19, 1.17, 1.19, 1.20, 1.18, 1.21, 1.19, 1.16, 1.18, 1.19],
    "MF": [2.18, 4.06, 2.68, 1.29, 3.52, 1.75, 6.15, 2.66, 3.59, 2.13, 4.53],
    "ADWG": [709, 651, 613, 665, 622, 762, 609, 645, 654, 561, 579],
    "FC": [2.77, 2.85, 3.08, 2.51, 2.95, 2.78, 3.09, 2.76, 2.68, 3.33, 3.25],
    "sows": [162, 146, 132, 140, 150, 220, 148, 143, 61, 161, 118],
}
T9_NO_VOL = [153.44, 114.94, 62.38, 98.21, 74.91, 108.23, 96.18, 217.53, 55.61, 67.22, 136.47]
DIRECT_COST_SAVING = 7.68 - 3.96 - 0.00  # EUR/sow/year: antimicrobials minus biosecurity minus vaccination (medians)


def spearman(x, y):
    def ranks(v):
        order = sorted(range(len(v)), key=lambda i: v[i])
        r = [0.0] * len(v)
        for k, i in enumerate(order):
            r[i] = k + 1.0
        return r
    rx, ry = ranks(x), ranks(y)
    n = len(x)
    mx, my = sum(rx) / n, sum(ry) / n
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = (sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry)) ** 0.5
    return num / den


def d1b_exploratory():
    out = []
    for i in range(11):
        wi, wo, adg = T3["start_kg"][i], T3["final_kg"][i], T3["ADWG"][i]
        days = (wo - wi) / (adg / 1000)
        b = dict(n=T3["present"][i] * 365 / days, wi=wi, wo=wo, adg=adg, fcr=T3["FC"][i], mort=T3["MF"][i],
                 price=T3["PYF"][i], feedPrice=1000 * T3["PFF"][i], weaner=0.0, vet=0.0, dayCost=0.0,
                 refill=False, emptyDays=0)
        a = dict(k=0.5, fm=model.maintenance_feed(wi, wo, 13))
        fin = model.run(b, a, {"dAdg": 5.9, "dMort": 1.1})["net"] / T3["sows"][i]
        out.append({"farm": i + 1, "finishing_only": fin, "with_direct_costs": fin + DIRECT_COST_SAVING,
                    "pigs2win_no_volatility": T9_NO_VOL[i]})
    ours = [r["with_direct_costs"] for r in out]
    rel = sorted(abs(o - t) / abs(t) for o, t in zip(ours, T9_NO_VOL))
    med_rel = (rel[5] if len(rel) % 2 else (rel[4] + rel[5]) / 2)
    return {"farms": out, "spearman_rho": spearman(ours, T9_NO_VOL), "median_abs_relative_error": med_rel,
            "mean_ours": sum(ours) / 11, "mean_pigs2win": sum(T9_NO_VOL) / 11,
            "frozen_criteria_for_reference": "rho >= 0.80 and median absolute relative error <= 25%"}


def d2_secondary():
    s = load()
    ds = [d for d in s["programme"]["datasets"] if not d.get("sensitivity_only")]
    res = []
    for d in ds:
        others = [v for o in ds if o is not d for v in o["reduction_pct"]]
        lo, hi = min(others), max(others)
        vals = d["reduction_pct"]
        res.append({"held_out": d["id"], "values": vals, "interval_from_others": [lo, hi],
                    "all_inside": all(lo <= v <= hi for v in vals),
                    "midpoint_inside": lo <= (min(vals) + max(vals)) / 2 <= hi})
    return {"datasets": res, "misses_all_values_rule": sum(not r["all_inside"] for r in res),
            "misses_midpoint_rule": sum(not r["midpoint_inside"] for r in res),
            "frozen_rule_for_reference": "at most one miss when k <= 5"}


if __name__ == "__main__":
    print(json.dumps({"D1b_exploratory": d1b_exploratory(), "D2_secondary": d2_secondary()}, indent=1))
