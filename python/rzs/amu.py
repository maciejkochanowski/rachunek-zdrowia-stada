"""Herd antimicrobial use: treatment incidence per 100 animal-days.

Treatment days of a row are either counted (animals x days) or derived from the amount of
active substance: DDD count = mg / (DDDvet mg/kg/day x standard weight kg). DDDvet values are
entered by the user; the EMA tables are not part of this package (see spec 'amu.dddvet').
"""
from .spec import load, value


def treatment_days(row, weights):
    if row.get("mg") is not None:
        ddd = row["dddvet"]
        if not ddd or ddd <= 0:
            raise ValueError("dddvet must be > 0 when mg is given")
        return row["mg"] / (ddd * weights[row["category"]])
    return max(0.0, row.get("animals", 0) or 0) * max(0.0, row.get("days", 0) or 0)


def herd_amu(categories, rows, spec=None):
    """categories: {cat: {'animal_days': AD, 'stage_days': d or None}}; rows: treatment rows.

    Returns TI per category, totals, group share, AMEG category B share and the time-weighted
    lifetime TI over categories that have stage_days.
    """
    s = spec or load()
    per = value(s["amu"]["ti_per"])
    weights = value(s["amu"]["weights_kg"])
    td = {c: 0.0 for c in categories}
    group = b_days = 0.0
    for r in rows:
        if r["category"] not in categories:
            raise KeyError("unknown category " + str(r["category"]))
        t = treatment_days(r, weights)
        td[r["category"]] += t
        group += t if r.get("mode") == "group" else 0.0
        b_days += t if r.get("ameg") == "B" else 0.0
    ti = {c: per * td[c] / v["animal_days"] if v["animal_days"] > 0 else float("nan") for c, v in categories.items()}
    total = sum(td.values())
    staged = [(ti[c], v["stage_days"]) for c, v in categories.items() if v.get("stage_days")]
    lifetime = sum(t * d for t, d in staged) / sum(d for _, d in staged) if staged else float("nan")
    return {"treatment_days": td, "ti": ti, "total_treatment_days": total,
            "group_share": group / total if total > 0 else float("nan"),
            "ameg_b_share": b_days / total if total > 0 else float("nan"),
            "lifetime_ti": lifetime}
