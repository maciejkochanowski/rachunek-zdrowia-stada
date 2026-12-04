"""Seeded price risk. mulberry32 and the triangular inverse CDF match v2/src/engine.js exactly."""
import math

from . import ladder as lad
from . import model

M32 = 0xFFFFFFFF


def _imul(a, b):
    return ((a & M32) * (b & M32)) & M32


def mulberry32(seed):
    """Generator of floats in [0, 1); identical sequence to the JavaScript mulberry32."""
    state = seed & M32

    def nxt():
        nonlocal state
        state = (state + 0x6D2B79F5) & M32
        t = _imul(state ^ (state >> 15), 1 | state)
        t = ((t + _imul(t ^ (t >> 7), 61 | t)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296

    return nxt


def tri_sym(u, half):
    """Inverse CDF of the symmetric triangular distribution on [1 - half, 1 + half]."""
    a, b, c = 1 - half, 1 + half, 1.0
    if u < 0.5:
        return a + math.sqrt(u * (b - a) * (c - a))
    return b - math.sqrt((1 - u) * (b - a) * (b - c))


def percentile(sorted_vals, q):
    """Linear interpolation between order statistics (numpy 'linear')."""
    n = len(sorted_vals)
    pos = q * (n - 1)
    lo = int(math.floor(pos))
    if lo >= n - 1:
        return sorted_vals[-1]
    return sorted_vals[lo] + (pos - lo) * (sorted_vals[lo + 1] - sorted_vals[lo])


def draws(n, seed, half):
    rng = mulberry32(seed)
    out = []
    for _ in range(n):
        fp = tri_sym(rng(), half)
        ff = tri_sym(rng(), half)
        out.append((fp, ff))
    return out


def simulate(b, a, change, user_theta, boxes, n, seed, half):
    """Price risk for the user point and for each rung box.

    For every draw the live price and the feed price are multiplied by independent symmetric
    triangular factors; the effect box and costs stay fixed.
    """
    nb0, per = [], {rid: {"L": [], "U": [], "adopt": 0, "dominant": 0, "dominated": 0} for rid in boxes}
    for fp, ff in draws(n, seed, half):
        bb = dict(b, price=b["price"] * fp, feedPrice=b["feedPrice"] * ff)
        if user_theta is not None:
            nb0.append(model.run(bb, a, dict(change, **user_theta))["net"])
        for rid, box in boxes.items():
            bd = lad.bounds(bb, a, change, box)
            d = lad.decide(bd["L"], bd["U"])["decision"]
            st = per[rid]
            st["L"].append(bd["L"])
            st["U"].append(bd["U"])
            st["adopt"] += d.startswith("adopt")
            st["dominant"] += d == "adopt_dominant"
            st["dominated"] += d == "reject_dominated"
    res = {}
    if nb0:
        s = sorted(nb0)
        res["R0"] = {"mean": sum(nb0) / n, "p05": percentile(s, 0.05), "p50": percentile(s, 0.5),
                     "p95": percentile(s, 0.95), "p_negative": sum(v < 0 for v in nb0) / n}
    for rid, st in per.items():
        res[rid] = {"L_p05": percentile(sorted(st["L"]), 0.05), "U_p95": percentile(sorted(st["U"]), 0.95),
                    "share_adopt": st["adopt"] / n, "share_dominant": st["dominant"] / n,
                    "share_dominated": st["dominated"] / n}
    return res
