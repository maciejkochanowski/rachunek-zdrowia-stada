"""Partial budget of v1.1, ported line by line from src/model.js.

Inputs are dicts with the same keys as the JavaScript objects, so that shared test vectors
can be fed to both implementations. JavaScript defaults are reproduced: a missing or
non-finite change component counts as 0, years <= 0 counts as 1, a negative or missing
empty period counts as 0.
"""
import math


def _num(x):
    """JavaScript `(x || 0)`: undefined, null, NaN and 0 give 0."""
    if x is None:
        return 0.0
    try:
        x = float(x)
    except (TypeError, ValueError):
        return 0.0
    return 0.0 if math.isnan(x) else x


def avg_pow(wi, wo):
    """Mean of BW^0.60 for linear growth from wi to wo."""
    return (wo ** 1.6 - wi ** 1.6) / (1.6 * (wo - wi))


def maintenance_feed(wi, wo, mj_per_kg, coef=197.0, mj_per_kcal=0.004184):
    """Maintenance feed, kg/day: coef kcal ME x mean BW^0.60, divided by feed energy in kcal/kg."""
    return coef * avg_pow(wi, wo) / (mj_per_kg / mj_per_kcal)


def _parts(b, k, s, m, feed, days, vet):
    load = s + k * m
    p = {
        "revenue": s * b["wo"] * b["price"],
        "weaner": b["weaner"],
        "feed": load * feed * b["feedPrice"] / 1000,
        "day": load * days * b["dayCost"],
        "vet": vet,
    }
    p["cost"] = p["weaner"] + p["feed"] + p["day"] + p["vet"]
    p["margin"] = p["revenue"] - p["cost"]
    return p


def run(b, a, ch=None):
    """Growing stage (finishing or nursery). b: herd, a: {'k', 'fm'}, ch: change."""
    ch = ch or {}
    gain = b["wo"] - b["wi"]
    k = a["k"]
    mA = b["mort"] / 100
    sA = 1 - mA
    daysA = gain / (b["adg"] / 1000)
    feedA = gain * b["fcr"] * sA / (sA + k * mA)
    pA = _parts(b, k, sA, mA, feedA, daysA, b["vet"])

    adgB = b["adg"] + _num(ch.get("dAdg"))
    mortB = max(0.0, b["mort"] - _num(ch.get("dMort")))
    mB = mortB / 100
    sB = 1 - mB
    daysB = gain / (adgB / 1000)
    feedB = max(0.0, feedA - (daysA - daysB) * a["fm"] - _num(ch.get("dFcr")) * gain)
    vetB = max(0.0, b["vet"] - _num(ch.get("dVet")))
    pB = _parts(b, k, sB, mB, feedB, daysB, vetB)

    e = b.get("emptyDays")
    E = e if (e is not None and not (isinstance(e, float) and math.isnan(e)) and e >= 0) else 0
    nB = b["n"] * (daysA + E) / (daysB + E) if b.get("refill") else b["n"]
    y = ch.get("years")
    years = y if (y is not None and y > 0) else 1
    cost_pig = nB * _num(ch.get("costPerPig"))
    cost_one = _num(ch.get("oneOff")) / years
    A = {"days": daysA, "feed": feedA, "fcr": b["fcr"], "mort": b["mort"], "adg": b["adg"], "parts": pA,
         "pigs": b["n"], "annual": b["n"] * pA["margin"]}
    B = {"days": daysB, "feed": feedB, "fcr": (sB + k * mB) * feedB / (sB * gain), "mort": mortB, "adg": adgB,
         "parts": pB, "pigs": nB, "gross": nB * pB["margin"], "cost": cost_pig + cost_one,
         "costVar": cost_pig, "costOne": cost_one}
    B["annual"] = B["gross"] - B["cost"]
    return {"A": A, "B": B, "gross": B["gross"] - A["annual"], "net": B["annual"] - A["annual"]}


def explain_grow(b, a):
    """Itemised value of +10 g ADG, -0.05 FCR, -1 pp mortality and -1 zl medicines (no refill)."""
    gain = b["wo"] - b["wi"]
    k = a["k"]
    mo = b["mort"] / 100
    s = 1 - mo
    load = s + k * mo
    days = gain / (b["adg"] / 1000)
    feed = gain * b["fcr"] * s / load
    d_days = days - gain / ((b["adg"] + 10) / 1000)
    per_day = a["fm"] * b["feedPrice"] / 1000 + b["dayCost"]
    dm = min(1, b["mort"]) / 100
    dv = min(1, b["vet"])
    saved = b["wo"] * b["price"] - (1 - k) * feed * b["feedPrice"] / 1000 - (1 - k) * days * b["dayCost"]
    return {"gain": gain, "load": load, "dDays": d_days, "perDay": per_day, "adg": b["n"] * load * d_days * per_day,
            "fcr": b["n"] * load * 0.05 * gain * b["feedPrice"] / 1000, "dm": dm, "saved": saved,
            "mort": b["n"] * dm * saved, "dv": dv, "vet": b["n"] * dv}


def run_sow(b, ch=None):
    """Sows. b: {n, lb, lsy, mort, value, cPig, feedKg, feedPrice, vet, other}."""
    ch = ch or {}

    def sp(lb, lsy, mort, vet):
        w = lb * lsy * (1 - mort / 100)
        p = {"w": w, "revenue": w * b["value"], "piglet": w * b["cPig"], "feed": b["feedKg"] * b["feedPrice"] / 1000,
             "vet": vet, "other": b["other"]}
        p["cost"] = p["piglet"] + p["feed"] + p["vet"] + p["other"]
        p["margin"] = p["revenue"] - p["cost"]
        return p

    pA = sp(b["lb"], b["lsy"], b["mort"], b["vet"])
    lbB = b["lb"] + _num(ch.get("dLb"))
    lsyB = b["lsy"] + _num(ch.get("dLsy"))
    mortB = max(0.0, b["mort"] - _num(ch.get("dMort")))
    pB = sp(lbB, lsyB, mortB, max(0.0, b["vet"] - _num(ch.get("dVet"))))
    y = ch.get("years")
    years = y if (y is not None and y > 0) else 1
    cost_var = b["n"] * _num(ch.get("costPerUnit"))
    cost_one = _num(ch.get("oneOff")) / years
    A = {"lb": b["lb"], "lsy": b["lsy"], "mort": b["mort"], "parts": pA, "annual": b["n"] * pA["margin"]}
    B = {"lb": lbB, "lsy": lsyB, "mort": mortB, "parts": pB, "gross": b["n"] * pB["margin"],
         "cost": cost_var + cost_one, "costVar": cost_var, "costOne": cost_one}
    B["annual"] = B["gross"] - B["cost"]
    return {"A": A, "B": B, "gross": B["gross"] - A["annual"], "net": B["annual"] - A["annual"]}


def break_even(f, hi, steps=60):
    """Smallest x in (0, hi] with f(x) >= 0 by bisection; None if f(hi) < 0."""
    lo = 0.0
    if not (hi is not None and hi > 0) or f(hi) < 0:
        return None
    for _ in range(steps):
        mid = (lo + hi) / 2
        if f(mid) >= 0:
            hi = mid
        else:
            lo = mid
    return hi


def signal(n, days, rows):
    """Share of animal-days under treatment, group share, by reason and by week of start."""
    treated = group = timed = 0.0
    by, weeks = {}, {}
    for r in rows:
        animals = r.get("animals") or 0
        d = r.get("days") or 0
        ad = (animals if animals > 0 else 0) * (d if d > 0 else 0)
        treated += ad
        if r.get("mode") == "group":
            group += ad
        by[r.get("reason")] = by.get(r.get("reason"), 0) + ad
        wk = r.get("week")
        if wk is not None and wk >= 1 and ad > 0:
            w = math.floor(wk)
            weeks[w] = weeks.get(w, 0) + ad
            timed += ad
    at_risk = n * days
    return {"treated": treated, "atRisk": at_risk, "pct": 100 * treated / at_risk if at_risk > 0 else math.nan,
            "groupShare": 100 * group / treated if treated > 0 else math.nan, "by": by, "weeks": weeks, "timed": timed}
