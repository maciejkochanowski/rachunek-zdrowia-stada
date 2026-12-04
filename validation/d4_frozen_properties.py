"""D4 property criteria exactly as frozen in DESIGN.md, on 10 000 random herds per property.

Frozen wording: zero change gives net 0; net is non-decreasing in dADG, dFCR reduction,
dMortality reduction and dMedicine saving; at the break-even root |net| < 0.01 zl; annual
values scale linearly with n when refill is off.

The frozen wording does not state conditions. This script counts violations on the unrestricted
domain and, for each violation, records whether it falls under the economic condition that
explains it (refill with a margin below the time-dependent costs; a saved pig worth less than
the feed and days it still uses). Run from the repository root:

    python validation/d4_frozen_properties.py
"""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from rzs import model  # noqa: E402

N = 10000
rng = random.Random(4)


def herd():
    b = dict(n=rng.randint(1, 100000), wi=rng.uniform(15, 50), wo=rng.uniform(90, 150), adg=rng.uniform(500, 1200),
             fcr=rng.uniform(2.2, 3.8), mort=rng.uniform(0, 10), price=rng.uniform(2, 9), feedPrice=rng.uniform(600, 2500),
             weaner=rng.uniform(50, 600), vet=rng.uniform(0, 60), dayCost=rng.uniform(0, 2), refill=rng.random() < 0.5,
             emptyDays=rng.uniform(0, 21))
    a = dict(k=rng.uniform(0, 1), fm=model.maintenance_feed(b["wi"], b["wo"], rng.uniform(11, 15)))
    c = dict(costPerPig=rng.uniform(0, 20), oneOff=rng.uniform(0, 100000), years=rng.randint(1, 10))
    return b, a, c


def tol(x):
    return 1e-9 * max(1.0, abs(x))


def saved_value(b, a, ch):
    r = model.run(b, a, ch)
    return b["wo"] * b["price"] - (1 - a["k"]) * (r["B"]["feed"] * b["feedPrice"] / 1000 + r["B"]["days"] * b["dayCost"])


def refill_margin_condition(b, a, c):
    """True if alpha - costPerPig + beta * E >= 0, margin_B(D) = alpha - beta * D (docs/METHODS.md, 3.2)."""
    k, m = a["k"], max(0.0, b["mort"] - (c.get("dMort") or 0)) / 100
    s, load, gain = 1 - m, (1 - m) + k * m, b["wo"] - b["wi"]
    mA = b["mort"] / 100
    feedA = gain * b["fcr"] * (1 - mA) / ((1 - mA) + k * mA)
    c0 = feedA - gain / (b["adg"] / 1000) * a["fm"] - (c.get("dFcr") or 0) * gain
    beta = load * (a["fm"] * b["feedPrice"] / 1000 + b["dayCost"])
    alpha = s * b["wo"] * b["price"] - b["weaner"] - load * c0 * b["feedPrice"] / 1000 - max(0.0, b["vet"] - (c.get("dVet") or 0))
    return alpha - (c.get("costPerPig") or 0) + beta * b["emptyDays"] >= 0


res = {}
zero = sum(abs(model.run(b, a, {})["net"]) > tol(model.run(b, a, {})["A"]["annual"]) for b, a, _ in (herd() for _ in range(N)))
res["zero_change"] = {"violations": zero}

for lever, lo, hi, step in (("dAdg", -100, 100, 25), ("dFcr", -0.3, 0.3, 0.1), ("dMort", -3, 5, 1), ("dVet", -10, 30, 5)):
    viol, explained, refill_viol = 0, 0, 0
    for _ in range(N):
        b, a, c = herd()
        x = rng.uniform(lo, hi)
        n1 = model.run(b, a, dict(c, **{lever: x}))["net"]
        n2 = model.run(b, a, dict(c, **{lever: x + step * rng.random()}))["net"]
        if n2 < n1 - tol(n1):
            viol += 1
            if lever == "dMort" and saved_value(b, a, dict(c, **{lever: x})) < 0:
                explained += 1
            if lever == "dAdg" and b["refill"]:
                refill_viol += 1
                explained += not refill_margin_condition(b, a, c)
    res["monotone_" + lever] = {"violations": viol, "of": N, "explained_by_stated_condition": explained,
                                "with_refill": refill_viol}

viol = 0
for _ in range(N):
    b, a, c = herd()
    b["refill"] = False
    lever = rng.choice(["dAdg", "dFcr", "dVet"])
    hi = {"dAdg": 400, "dFcr": 1.4, "dVet": b["vet"]}[lever]
    fn = lambda t: model.run(b, a, dict(c, **{lever: t}))["net"]  # noqa: E731
    x = model.break_even(fn, hi)
    if x is not None and fn(0) < 0 and abs(fn(x)) >= 0.01:
        viol += 1
res["break_even_root"] = {"violations": viol, "of": N, "note": "refill off; dMort excluded (monotone only when a saved pig has value)"}

viol = 0
for _ in range(N):
    b, a, c = herd()
    b["refill"] = False
    ch = dict(c, dAdg=5.9, dMort=1.1, dFcr=0.02, oneOff=0)
    k = rng.uniform(0.01, 100)
    n1 = model.run(b, a, ch)["net"]
    n2 = model.run(dict(b, n=b["n"] * k), a, ch)["net"]
    viol += abs(n2 - k * n1) > max(1e-6, 1e-9 * abs(k * n1))
res["linear_in_n"] = {"violations": viol, "of": N}

print(json.dumps(res, indent=1))
