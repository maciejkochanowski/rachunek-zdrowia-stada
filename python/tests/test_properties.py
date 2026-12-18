"""Property tests (validation D4). Set HYPOTHESIS_PROFILE=frozen for 10 000 examples per property.

Monotonicity holds unconditionally for the FCR and medicine levers. For mortality it holds when a
saved pig is worth keeping (revenue above the feed and day costs it still incurs), and for ADG with
the refill option it holds when the margin net of time-dependent costs is not negative
(docs/METHODS.md, section 3). Those conditions are part of the properties below; the unrestricted
versions of the frozen criterion are counted in validation/d4_frozen_properties.py.
"""
import math
import os

from hypothesis import HealthCheck, assume, given, settings
from hypothesis import strategies as st

from rzs import ladder, model

settings.register_profile("frozen", max_examples=10000, deadline=None, suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much])
settings.register_profile("default", max_examples=400, deadline=None, suppress_health_check=[HealthCheck.filter_too_much])
settings.load_profile(os.environ.get("HYPOTHESIS_PROFILE", "default"))

f = st.floats


@st.composite
def herds(draw, refill=None):
    b = dict(n=draw(st.integers(1, 100000)), wi=draw(f(15, 50)), wo=draw(f(90, 150)), adg=draw(f(500, 1200)),
             fcr=draw(f(2.2, 3.8)), mort=draw(f(0, 10)), price=draw(f(2, 9)), feedPrice=draw(f(600, 2500)),
             weaner=draw(f(50, 600)), vet=draw(f(0, 60)), dayCost=draw(f(0, 2)),
             refill=draw(st.booleans()) if refill is None else refill, emptyDays=draw(f(0, 21)))
    a = dict(k=draw(f(0, 1)), fm=model.maintenance_feed(b["wi"], b["wo"], draw(f(11, 15))))
    return b, a


costs = st.fixed_dictionaries({"costPerPig": f(0, 20), "oneOff": f(0, 100000), "years": st.integers(1, 10),
                               "dVet": f(-10, 30)})


def tol(x):
    return 1e-9 * max(1.0, abs(x))


@given(herds(), costs)
def test_zero_change_gives_zero(ha, c):
    b, a = ha
    r = model.run(b, a, {"dVet": 0})
    assert abs(r["net"]) <= tol(r["A"]["annual"])
    del c


@given(herds(), costs, f(-0.3, 0.3), f(0, 0.3))
def test_monotone_fcr(ha, c, x, step):
    b, a = ha
    n1 = model.run(b, a, dict(c, dFcr=x))["net"]
    n2 = model.run(b, a, dict(c, dFcr=x + step))["net"]
    assert n2 >= n1 - tol(n1)


@given(herds(), costs, f(-10, 30), f(0, 10))
def test_monotone_medicines(ha, c, x, step):
    b, a = ha
    c = dict(c)
    c.pop("dVet")
    n1 = model.run(b, a, dict(c, dVet=x))["net"]
    n2 = model.run(b, a, dict(c, dVet=x + step))["net"]
    assert n2 >= n1 - tol(n1)


def saved_pig_value(b, a, ch):
    r = model.run(b, a, ch)
    return b["wo"] * b["price"] - (1 - a["k"]) * (r["B"]["feed"] * b["feedPrice"] / 1000 + r["B"]["days"] * b["dayCost"])


@given(herds(), costs, f(-3, 5), f(0, 3))
def test_monotone_mortality_when_saved_pig_has_value(ha, c, x, step):
    b, a = ha
    assume(saved_pig_value(b, a, dict(c, dMort=x)) >= 0)
    n1 = model.run(b, a, dict(c, dMort=x))["net"]
    n2 = model.run(b, a, dict(c, dMort=x + step))["net"]
    assert n2 >= n1 - tol(n1)


@given(herds(refill=False), costs, f(-100, 100), f(0, 50))
def test_monotone_adg_without_refill(ha, c, x, step):
    b, a = ha
    n1 = model.run(b, a, dict(c, dAdg=x))["net"]
    n2 = model.run(b, a, dict(c, dAdg=x + step))["net"]
    assert n2 >= n1 - tol(n1)


def adg_refill_condition(b, a, c):
    """alpha - costPerPig + beta * E >= 0 where margin_B(D) = alpha - beta * D (unclamped feed)."""
    k, m = a["k"], max(0.0, b["mort"] - (c.get("dMort") or 0)) / 100
    s = 1 - m
    load = s + k * m
    gain = b["wo"] - b["wi"]
    feedA = gain * b["fcr"] * (1 - b["mort"] / 100) / ((1 - b["mort"] / 100) + k * b["mort"] / 100)
    daysA = gain / (b["adg"] / 1000)
    c0 = feedA - daysA * a["fm"] - (c.get("dFcr") or 0) * gain
    beta = load * (a["fm"] * b["feedPrice"] / 1000 + b["dayCost"])
    alpha = s * b["wo"] * b["price"] - b["weaner"] - load * c0 * b["feedPrice"] / 1000 - max(0.0, b["vet"] - (c.get("dVet") or 0))
    return alpha - (c.get("costPerPig") or 0) + beta * b["emptyDays"] >= 0, c0


@given(herds(refill=True), costs, f(-100, 100), f(0, 50))
def test_monotone_adg_with_refill_under_condition(ha, c, x, step):
    b, a = ha
    ok, c0 = adg_refill_condition(b, a, c)
    gain = b["wo"] - b["wi"]
    assume(ok and c0 + gain / ((b["adg"] + x + step) / 1000) * a["fm"] > 0)
    n1 = model.run(b, a, dict(c, dAdg=x))["net"]
    n2 = model.run(b, a, dict(c, dAdg=x + step))["net"]
    assert n2 >= n1 - tol(n1)


@given(herds(), st.sampled_from(["dAdg", "dFcr", "dMort", "dVet"]), costs)
def test_break_even_root(ha, lever, c):
    b, a = ha
    assume(not b["refill"] and lever != "dMort")  # the root property needs monotonicity
    hi = {"dAdg": 400, "dFcr": 1.4, "dMort": b["mort"], "dVet": b["vet"]}[lever]
    c = dict(c)
    c.pop("dVet")
    fn = lambda t: model.run(b, a, dict(c, **{lever: t}))["net"]  # noqa: E731
    x = model.break_even(fn, hi)
    assume(x is not None and fn(0) < 0)
    assert abs(fn(x)) < 0.01


@given(herds(refill=False), costs, f(0.01, 100))
def test_linear_in_n_without_refill(ha, c, factor):
    b, a = ha
    ch = dict(c, dAdg=5.9, dMort=1.1, dFcr=0.02, oneOff=0)
    n1 = model.run(b, a, ch)["net"]
    n2 = model.run(dict(b, n=b["n"] * factor), a, ch)["net"]
    assert math.isclose(n2, factor * n1, rel_tol=1e-9, abs_tol=1e-6)


@given(herds(), costs, st.lists(f(0, 1), min_size=3, max_size=3))
def test_bounds_contain_interior_points(ha, c, u):
    """Corner extremes bound NB at random points of every rung box (exactness of the corner rule)."""
    b, a = ha
    for rid, box in ladder.rung_boxes().items():
        bd = ladder.bounds(b, a, c, box)
        th = {o: box[o][0] + ui * (box[o][1] - box[o][0]) for o, ui in zip(ladder.OUTCOMES, u)}
        v = ladder.net(b, a, c, th)
        assert bd["L"] - tol(bd["L"]) <= v <= bd["U"] + tol(bd["U"]), rid
        # Independent check at an interior point using the herd FCR definition.
        r = model.run(b, a, dict(c, dAdg=th["dAdg"], dMort=th["dMort"]))
        B = r["B"]
        feed = (1 - B["mort"] / 100) * (b["wo"] - b["wi"]) * (b["fcr"] - th["dFcr"]) * b["feedPrice"] / 1000
        independent = r["net"] + B["pigs"] * (B["parts"]["feed"] - feed)
        # As in the shared vectors, allow 1e-6 PLN for different arithmetic order.
        assert math.isclose(v, independent, rel_tol=1e-9, abs_tol=1e-6), rid
