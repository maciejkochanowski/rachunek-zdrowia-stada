"""Herd antimicrobial use: treatment incidence per 100 animal-days.

Treatment days of a row are either counted (animals x days) or derived from the amount of
active substance: DDD count = mg / (DDDvet mg/kg/day x standard weight kg). DDDvet comes from the
EMA pig table in the spec (substance and route) unless the row gives its own value. The AMEG
category comes from the substance (spec 'amu.ameg') unless the row gives it.
"""
from .spec import load, value


def dddvet(substance, route, spec=None):
    """EMA DDDvet for pigs (mg/kg); premix falls back to 'Oral except premix' (EMA rule). None if not assigned."""
    d = (spec or load())["amu"]["dddvet"]
    name = d["aliases"].get(substance, substance)
    table = {(r[0], r[1]): r[2] for r in d["rows"]}
    if (name, route) in table:
        return table[(name, route)]
    if route == "Premix" and (name, "Oral except premix") in table:
        return table[(name, "Oral except premix")]
    raise KeyError(f"no EMA DDDvet for {substance} ({route})")


def ameg_category(substance, spec=None):
    subs = (spec or load())["amu"]["ameg"]["substances"]
    return subs.get(substance, subs.get(substance.split("_")[0], ""))


def resolve(row, spec=None):
    """Fill dddvet and ameg from the substance when the row does not give them."""
    r = dict(row)
    if r.get("substance"):
        if r.get("mg") is not None and not r.get("dddvet"):
            r["dddvet"] = dddvet(r["substance"], r.get("route", "Oral except premix"), spec)
        if not r.get("ameg"):
            r["ameg"] = ameg_category(r["substance"], spec)
    return r


def treatment_days(row, weights):
    if row.get("mg") is not None:
        ddd = row.get("dddvet")
        if not ddd or ddd <= 0:
            raise ValueError("dddvet must be > 0 when mg is given")
        return row["mg"] / (ddd * weights[row["category"]])
    return max(0.0, row.get("animals", 0) or 0) * max(0.0, row.get("days", 0) or 0)


def herd_amu(categories, rows, spec=None):
    """categories: {cat: {'animal_days': AD, 'stage_days': d or None}}; rows: treatment rows.

    Returns TI per category, totals, group share, AMEG category B share and the time-weighted
    lifetime TI over categories that have stage_days. With unclassified use only the bounds
    of the B share are identified. With no use the share is undefined.
    """
    s = spec or load()
    per = value(s["amu"]["ti_per"])
    weights = value(s["amu"]["weights_kg"])
    td = {c: 0.0 for c in categories}
    group = b_days = unknown = 0.0
    for r in rows:
        r = resolve(r, s)
        if r["category"] not in categories:
            raise KeyError("unknown category " + str(r["category"]))
        t = treatment_days(r, weights)
        td[r["category"]] += t
        group += t if r.get("mode") == "group" else 0.0
        if r.get("ameg") == "B":
            b_days += t
        elif r.get("ameg") not in ("A", "C", "D"):
            unknown += t
    ti = {c: per * td[c] / v["animal_days"] if v["animal_days"] > 0 else float("nan") for c, v in categories.items()}
    total = sum(td.values())
    staged = [(ti[c], v["stage_days"]) for c, v in categories.items() if v.get("stage_days")]
    lifetime = sum(t * d for t, d in staged) / sum(d for _, d in staged) if staged else float("nan")
    return {"treatment_days": td, "ti": ti, "total_treatment_days": total,
            "group_share": group / total if total > 0 else float("nan"),
            "ameg_b_share": b_days / total if total > 0 and not unknown else float("nan"),
            "ameg_b_bounds": (b_days / total, min(1.0, (b_days + unknown) / total)) if total > 0 else None,
            "lifetime_ti": lifetime}
