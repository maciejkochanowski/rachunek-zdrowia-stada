"""Robustness ladder: effect boxes from the published evidence, net-benefit bounds, minimax regret.

An effect box gives an interval for each of dAdg (g/day increase), dMort (percentage-point
reduction in finisher mortality) and dFcr (total reduction in herd FCR). Only estimated R0
inputs use the v1.1 additional feed saving. See docs/METHODS.md for the corner proof.
"""
import copy
import itertools
import math

from . import model
from .spec import load, value

OUTCOMES = ("dAdg", "dMort", "dFcr")


def _hull(a, b):
    out = dict(a)
    for o, iv in b.items():
        out[o] = iv if o not in out else (min(out[o][0], iv[0]), max(out[o][1], iv[1]))
    return out


def _qbounds(q, precision, support):
    """Sharp bounds on a mean from quartiles (q1, median, q3), reporting precision and support [a, b]."""
    h = precision / 2
    a, b = support
    q1, m, q3 = q
    lo = (a + max(a, q1 - h) + max(a, m - h) + max(a, q3 - h)) / 4
    hi = (min(b, q1 + h) + min(b, m + h) + min(b, q3 + h) + b) / 4
    return lo, hi


def component_box(name, spec=None):
    s = spec or load()
    lad = s["ladder"]
    c = lad["components"][name]
    t = c["type"]
    z = value(lad["z_975"])
    if t == "fixed":
        return {o: (v, v) for o, v in c["values"].items()}
    ev = s["evidence"][c["from"]]
    if t == "point":
        return {o: (ev[o]["est"], ev[o]["est"]) for o in ("dAdg", "dMort") if o in ev}
    if t == "normal_ci":
        return {o: (ev[o]["est"] - z * ev[o]["se"], ev[o]["est"] + z * ev[o]["se"]) for o in ("dAdg", "dMort") if o in ev}
    if t == "median_diff":
        box = {}
        for var, out, sign in (("adg", "dAdg", 1), ("mort", "dMort", -1), ("fcr", "dFcr", -1)):
            d = sign * (ev[var]["after"][1] - ev[var]["before"][1]) + 0.0  # + 0.0 turns -0.0 into 0.0
            p = ev[var]["precision"] if c["rounding"] else 0.0
            box[out] = (d - p, d + p)
        return box
    if t == "quartile_mean_bounds":
        sup = lad["support"]
        box = {}
        for var, out in (("adg", "dAdg"), ("mort", "dMort"), ("fcr", "dFcr")):
            e = ev[var]
            lb, ub = _qbounds(e["before"], e["precision"], sup[var])
            la, ua = _qbounds(e["after"], e["precision"], sup[var])
            box[out] = (la - ub, ua - lb) if var == "adg" else (lb - ua, ub - la)
        return box
    raise ValueError("unknown component type " + t)


def rung_boxes(spec=None):
    """{'R1': box, ..., 'R4': box}; each rung is the hull of the previous rung and its components."""
    s = spec or load()
    boxes, prev = {}, {}
    for r in s["ladder"]["rungs"]:
        if r.get("kind") == "user":
            continue
        box = dict(prev)
        for comp in r["add"]:
            box = _hull(box, component_box(comp, s))
        missing = [o for o in OUTCOMES if o not in box]
        if missing:
            raise ValueError(f"rung {r['id']} leaves {missing} undefined")
        boxes[r["id"]] = box
        prev = box
    return boxes


def corners(box):
    return [dict(zip(OUTCOMES, c)) for c in itertools.product(*(sorted(set(box[o])) for o in OUTCOMES))]


def _clean_net(x):
    """Use the shared absolute PLN tolerance before deciding the sign."""
    return 0.0 if abs(x) < 1e-6 else x


def scenario(b, a, ch):
    """Invert the feed equation when the final herd FCR is supplied."""
    target = ch.get("finalFcr")
    r = model.run(b, a, ch)
    if target is not None:
        if not math.isfinite(target) or target <= 0:
            raise ValueError("finalFcr must be positive")
        m = r["B"]["mort"] / 100
        before_saving = (r["A"]["feed"] - (r["A"]["days"] - r["B"]["days"]) * a["fm"]) / (b["wo"] - b["wi"])
        residual = before_saving - target * (1 - m) / (1 - m + a["k"] * m)
        r = model.run(b, a, dict(ch, dFcr=residual))
    r["net"] = _clean_net(r["net"])
    return r


def fcr_metrics(b, r):
    B = r["B"]
    exposure = B["pigs"] * (1 - B["mort"] / 100) * (b["wo"] - b["wi"]) * b["feedPrice"] / 1000
    return dict(limit=B["fcr"] + r["net"] / exposure, perPig=r["net"] / B["pigs"],
                flatNet=_clean_net(r["net"] + exposure * (B["fcr"] - b["fcr"])), perPoint=exposure / 100)


def net(b, a, change, theta):
    """Evidence coordinates are expressed in whole-herd FCR units."""
    return scenario(b, a, {**change, **theta, "finalFcr": b["fcr"] - theta["dFcr"]})["net"]


def valid_box(b, box):
    return b["adg"] + box["dAdg"][0] > 0 and b["mort"] - box["dMort"][0] < 100 and b["fcr"] > box["dFcr"][1]


def _limits(change, L, U):
    y = change.get("years")
    lump = (change.get("oneOff") or 0) / (y if (y or 0) > 0 else 1)
    return {"L": L, "U": U, "G_L": L + lump, "G_U": U + lump, "clamp": False}


def bounds(b, a, change, box):
    """L, U of net benefit over the box; gross bounds G_L, G_U exclude the annual one-off cost."""
    if not valid_box(b, box):
        raise ValueError("invalid herd or effect range")
    vals = [net(b, a, change, th) for th in corners(box)]
    return _limits(change, min(vals), max(vals))


def decide(L, U):
    """Minimax regret between adopting (payoff NB) and not adopting (payoff 0)."""
    mra, mrr = max(0.0, -L), max(0.0, U)
    if L >= 0 and U > 0:
        d = "adopt_dominant"
    elif U <= 0 and L < 0:
        d = "reject_dominated"
    elif L + U > 0:
        d = "adopt_minimax_regret"
    elif L + U < 0:
        d = "reject_minimax_regret"
    else:
        d = "indifferent"
    return {"decision": d, "max_regret_adopt": mra, "max_regret_reject": mrr}


def thresholds(G_L, G_U):
    """Total annual fixed-cost limits with G_L, G_U. Pass net L, U for the remaining budget."""
    return {"dominant_up_to": G_L, "minimax_regret_up_to": (G_L + G_U) / 2}


def ladder(b, a, change, user_theta=None, spec=None):
    """Rows R0..R4 with box, bounds, decision and thresholds."""
    s = spec or load()
    rows = []
    if user_theta is not None:
        user = scenario(b, a, {**change, **user_theta})
        d = b["fcr"] - user["B"]["fcr"]
        box = {o: (user_theta.get(o, 0.0), user_theta.get(o, 0.0)) for o in OUTCOMES}
        box["dFcr"] = (d, d)
        rows.append(("R0", box))
    rows += list(rung_boxes(s).items())
    out = []
    for rid, box in rows:
        bd = _limits(change, user["net"], user["net"]) if rid == "R0" else bounds(b, a, change, box)
        out.append({"id": rid, "box": box, **bd, **decide(bd["L"], bd["U"]), **thresholds(bd["G_L"], bd["G_U"])})
    return out


def support_at(c, spec=None):
    """Supports widened from the quartile hull by c times the larger interquartile range, clipped at physical limits."""
    s = spec or load()
    ev, lim = s["evidence"]["minapig_finishing"], s["ladder"]["support_breakdown"]["physical_limits"]
    out = {}
    for v in ("adg", "mort", "fcr"):
        e = ev[v]
        iqr = max(e["before"][2] - e["before"][0], e["after"][2] - e["after"][0])
        lo = min(e["before"][0], e["after"][0]) - c * iqr
        hi = max(e["before"][2], e["after"][2]) + c * iqr
        if lim[v][0] is not None:
            lo = max(lim[v][0], lo)
        if lim[v][1] is not None:
            hi = min(lim[v][1], hi)
        out[v] = [lo, hi]
    return out


def r4_box_with_support(support, spec=None):
    s = copy.deepcopy(spec or load())
    s["ladder"]["support"] = dict(s["ladder"]["support"], **support)
    boxes = rung_boxes(s)
    return boxes[list(boxes)[-1]]


def r4_breakdown(b, a, change, spec=None):
    """Decision of R4 at the quartile hull, the first c at which it changes, and at the conventional fences."""
    s = spec or load()
    g0, g1, gs = value(s["ladder"]["support_breakdown"]["c_grid"])
    if not valid_box(b, r4_box_with_support(support_at(g1, s), s)):
        return None

    def at(c):
        sup = support_at(c, s)
        bd = bounds(b, a, change, r4_box_with_support(sup, s))
        return {"c": c, "L": bd["L"], "U": bd["U"], "decision": decide(bd["L"], bd["U"])["decision"], "support": sup}

    base, flip = at(g0), None
    for i in range(1, round((g1 - g0) / gs) + 1):
        r = at(round((g0 + i * gs) * 1e6) / 1e6)
        if r["decision"] != base["decision"]:
            flip = r
            break
    return {"at_hull": base, "first_change": flip,
            "conventions": [at(c) for c in value(s["ladder"]["support_breakdown"]["conventions"])]}
