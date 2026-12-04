"""The hand-computed checks of tests/test.js (v1.1), run against the Python port."""
import math

import pytest

from rzs import model as M

B = dict(n=1000, wi=30, wo=120, adg=850, fcr=2.8, mort=3, price=4.8, feedPrice=1150, weaner=200, vet=18,
         dayCost=0.4, refill=False, emptyDays=7)
FM = M.maintenance_feed(30, 120, 13)
A = dict(k=0.5, fm=FM)
SOW = dict(n=100, lb=13.5, lsy=2.3, mort=13, value=100, cPig=25, feedKg=1200, feedPrice=1100, vet=150, other=400)
NB = dict(n=2600, wi=7, wo=30, adg=430, fcr=1.7, mort=2.5, price=200 / 30, feedPrice=1700, weaner=100, vet=10,
          dayCost=0.15, refill=False, emptyDays=5)
NA = dict(k=0.5, fm=M.maintenance_feed(7, 30, 13))


def near(a, b, tol):
    assert abs(a - b) <= tol, (a, b)


def test_maintenance_feed():
    near(FM, 197 * ((120 ** 1.6 - 30 ** 1.6) / (1.6 * 90)) / (13 / 0.004184), 1e-12)
    near(FM, 0.832, 0.005)


def test_baseline():
    r = M.run(B, A, {})
    near(r["A"]["days"], 90 / 0.85, 1e-9)
    near(r["A"]["parts"]["revenue"], 0.97 * 120 * 4.8, 1e-9)
    near(r["A"]["parts"]["feed"], 0.97 * 90 * 2.8 * 1.15, 1e-9)
    near(r["A"]["parts"]["day"], 0.985 * (90 / 0.85) * 0.4, 1e-9)
    near(r["A"]["parts"]["margin"], 558.72 - 200 - 281.1060 - 41.7176 - 18, 0.001)
    near(r["A"]["annual"], 17896, 1)
    near(r["net"], 0, 1e-9)
    near(r["B"]["fcr"], 2.8, 1e-12)


def test_levers():
    r = M.run(B, A, {"dMort": 1})
    feedA = 90 * 2.8 * 0.97 / 0.985
    saved = 576 - 0.5 * feedA * 1.15 - 0.5 * (90 / 0.85) * 0.4
    near(r["net"], 1000 * 0.01 * saved, 0.01)
    assert r["B"]["fcr"] < 2.8
    near(M.run(B, A, {"dFcr": 0.05})["net"], 1000 * 0.985 * 0.05 * 90 * 1.15, 0.01)
    d_days = 90 / 0.85 - 90 / 0.86
    near(M.run(B, A, {"dAdg": 10})["net"], 1000 * 0.985 * d_days * (FM * 1.15 + 0.4), 0.01)
    near(M.run(B, A, {"dVet": 1})["net"], 1000, 1e-6)


def test_refill_and_costs():
    b2 = dict(B, refill=True)
    r = M.run(b2, A, {"dAdg": 10})
    near(r["B"]["pigs"], 1000 * (90 / 0.85 + 7) / (90 / 0.86 + 7), 1e-9)
    near(r["net"], r["B"]["pigs"] * r["B"]["parts"]["margin"] - 17896.4, 0.5)
    r = M.run(B, A, {"dFcr": 0.05, "costPerPig": 2, "oneOff": 10000, "years": 5})
    near(r["B"]["cost"], 4000, 1e-9)
    near(r["net"], 1000 * 0.985 * 0.05 * 90 * 1.15 - 4000, 0.01)


def test_break_even():
    cost = {"costPerPig": 2, "oneOff": 10000, "years": 5}
    max_l = {"dAdg": 400, "dFcr": 1.4, "dMort": 3, "dVet": 18}

    def be(c, lever):
        return M.break_even(lambda x: M.run(B, A, dict(c, **{lever: x}))["net"], max_l[lever])

    for lever in max_l:
        x = be(cost, lever)
        assert x > 0
        near(M.run(B, A, dict(cost, **{lever: x}))["net"], 0, 0.01)
    near(be(cost, "dVet"), 4, 1e-6)
    near(be(cost, "dFcr"), 4000 / (1000 * 0.985 * 90 * 1.15), 1e-6)
    assert be({"costPerPig": 30, "oneOff": 0, "years": 1}, "dVet") is None


def test_signal():
    s = M.signal(500, 106, [dict(reason="resp", animals=500, days=5, mode="group"),
                            dict(reason="resp", animals=30, days=3, mode="ind"),
                            dict(reason="other", animals=12, days=3, mode="ind")])
    near(s["pct"], 100 * (2500 + 90 + 36) / 53000, 1e-9)
    near(s["groupShare"], 100 * 2500 / 2626, 1e-9)
    near(s["by"]["resp"], 2590, 1e-9)
    sw = M.signal(500, 106, [dict(reason="resp", animals=500, days=5, mode="group", week=3),
                             dict(reason="resp", animals=30, days=3, mode="ind", week=3.7),
                             dict(reason="other", animals=12, days=3, mode="ind")])
    near(sw["weeks"][3], 2590, 1e-9)
    near(sw["timed"], 2590, 1e-9)


def test_sows():
    q = M.run_sow(SOW, {})
    near(q["A"]["parts"]["w"], 13.5 * 2.3 * 0.87, 1e-12)
    near(q["A"]["parts"]["margin"], 27.0135 * 75 - 1320 - 150 - 400, 1e-9)
    near(q["net"], 0, 1e-9)
    near(M.run_sow(SOW, {"dMort": 1})["net"], 100 * 13.5 * 2.3 * 0.01 * 75, 1e-6)
    near(M.run_sow(SOW, {"dLb": 0.1})["net"], 100 * 0.1 * 2.3 * 0.87 * 75, 1e-6)
    near(M.run_sow(SOW, {"dLsy": 0.05})["net"], 100 * 13.5 * 0.05 * 0.87 * 75, 1e-6)
    near(M.run_sow(SOW, {"dVet": 10})["net"], 1000, 1e-9)
    q = M.run_sow(SOW, {"dMort": 2, "costPerUnit": 20, "oneOff": 5000, "years": 5})
    near(q["B"]["cost"], 3000, 1e-9)
    near(q["net"], 100 * 13.5 * 2.3 * 0.02 * 75 - 3000, 1e-6)
    xs = M.break_even(lambda x: M.run_sow(SOW, {"dMort": x, "costPerUnit": 20, "oneOff": 5000, "years": 5})["net"], SOW["mort"])
    near(xs, 3000 / (100 * 13.5 * 2.3 * 0.01 * 75), 1e-6)


def test_nursery_and_explain():
    nr = M.run(NB, NA, {})
    near(nr["A"]["parts"]["revenue"], 0.975 * 200, 1e-9)
    near(nr["A"]["parts"]["feed"], 0.975 * 23 * 1.7 * 1.7, 1e-9)
    near(nr["A"]["days"], 23 / 0.43, 1e-9)
    ex = M.explain_grow(B, A)
    near(ex["adg"], M.run(B, A, {"dAdg": 10})["net"], 1e-6)
    near(ex["fcr"], M.run(B, A, {"dFcr": 0.05})["net"], 1e-6)
    near(ex["mort"], M.run(B, A, {"dMort": 1})["net"], 1e-6)
    near(ex["vet"], M.run(B, A, {"dVet": 1})["net"], 1e-6)
    exn = M.explain_grow(NB, NA)
    near(exn["adg"], M.run(NB, NA, {"dAdg": 10})["net"], 1e-6)
    near(exn["mort"], M.run(NB, NA, {"dMort": 1})["net"], 1e-6)


def test_effect_fraction_and_printed_values():
    full = dict(dAdg=5.9, dMort=0.6, dVet=3)
    cst = dict(costPerPig=3, oneOff=10000, years=5)

    def net_f(f):
        return M.run(B, A, dict(cst, **{k: v * f for k, v in full.items()}))["net"]

    fr = M.break_even(net_f, 1)
    assert 0 < fr < 1
    near(net_f(fr), 0, 0.01)
    # values printed by tests/test.js in v1.1
    assert round(net_f(1)) == 1452
    assert round(100 * fr) == 77
    assert round(net_f(0.5)) == -1773
    assert round(M.run(B, A, {"dAdg": 10})["net"]) == 1646
    assert round(M.run(B, A, {"dFcr": 0.05})["net"]) == 5097
    assert round(M.run(B, A, {"dMort": 1})["net"]) == 4121
    assert round(M.run_sow(SOW, {})["A"]["parts"]["margin"]) == 156
    assert f"{M.run(NB, NA, {})['A']['parts']['margin']:.2f}" == "12.27"


def test_js_defaults():
    # undefined or NaN change components count as 0; years <= 0 counts as 1; negative empty days count as 0
    r1 = M.run(B, A, {"dAdg": None, "dFcr": math.nan, "oneOff": 100, "years": 0})
    near(r1["net"], -100, 1e-9)
    r2 = M.run(dict(B, refill=True, emptyDays=-3), A, {"dAdg": 10})
    near(r2["B"]["pigs"], 1000 * (90 / 0.85) / (90 / 0.86), 1e-9)


if __name__ == "__main__":
    pytest.main([__file__])
