"""Programme-level cost per avoided treatment day, as bounds."""
from .spec import load


def reduction_interval(spec=None, include_sensitivity=False):
    """Hull of the relative AMU reductions (fractions) reported by the programmes in the spec."""
    s = spec or load()
    vals = [v for d in s["programme"]["datasets"] if include_sensitivity or not d.get("sensitivity_only")
            for v in d["reduction_pct"]]
    return min(vals) / 100, max(vals) / 100


def _ratio_bounds(x1, x2, y1, y2):
    """Bounds of x / y for x in [x1, x2], y in [y1, y2], y1 > 0."""
    c = [x1 / y1, x1 / y2, x2 / y1, x2 / y2]
    return min(c), max(c)


def cost_per_avoided_day(treatment_days, r_lo, r_hi, L, U, annual_cost):
    """Avoided treatment days = treatment_days x r, r in [r_lo, r_hi].

    Returns bounds of the gross cost (annual_cost / avoided days) and of the net cost
    (-NB / avoided days, NB in [L, U]). None where the lower reduction is not positive,
    because a single herd can increase its use and the ratio is then unbounded.
    """
    y1, y2 = treatment_days * r_lo, treatment_days * r_hi
    out = {"avoided_days": (y1, y2)}
    if y1 <= 0:
        out["gross"] = out["net"] = None
        return out
    out["gross"] = _ratio_bounds(annual_cost, annual_cost, y1, y2)
    out["net"] = _ratio_bounds(-U, -L, y1, y2)
    return out
