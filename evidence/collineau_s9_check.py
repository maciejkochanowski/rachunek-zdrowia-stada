"""Internal consistency of Collineau (2016) PhD thesis, Appendix S9 (Table 23), and the D1a-1 targets.

Source: L. Collineau, "Quantify, explain and reduce antimicrobial usage in pig production in Europe",
PhD thesis, 2016, Appendix S9, Table 23. PDF:
https://bioepar.angers-nantes.hub.inrae.fr/content/download/6054/87142?version=1
SHA-256 4e0671766f871aacaae931d27ffb7f04f50ee6ab5e2dcab35c41eba3a664bb14.
The 33 rows were transcribed by hand into collineau_s9.csv (EUR per sow per year).

Checks:
1. identity dNFP = dMOFC - dAM - direct_cost for every farm (deterministic and stochastic columns);
2. medians and quartiles against the thesis summary row, for several quantile definitions;
3. number of farms with a negative change in net farm profit;
4. D1a-1 targets: mean deterministic dMOFC per country.

Run: python evidence/collineau_s9_check.py
This checks the source table only; it does not run any model of this repository.
"""
import csv
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
THESIS_SUMMARY = {
    "dMOFC_det": (23.20, -22.66, 80.42),
    "dMOFC_sto": (18.61, -23.00, 82.94),
    "dAM": (-5.64, -19.73, 1.42),
    "direct_cost": (13.90, 2.56, 24.51),
    "dNFP_det": (4.46, -32.54, 80.50),
    "dNFP_sto": (1.23, -31.12, 74.45),
}


def load():
    with open(HERE / "collineau_s9.csv", newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    cols = ["dMOFC_det", "dMOFC_sto", "dAM", "direct_cost", "dNFP_det", "dNFP_sto"]
    X = np.array([[float(r[c]) for c in cols] for r in rows])
    return rows, cols, X


def main():
    rows, cols, X = load()
    ids = [r["farm_id"] for r in rows]
    country = np.array([r["country"] for r in rows])
    print("farms:", len(ids), "(BE", int((country == "BE").sum()), ", FR", int((country == "FR").sum()), ")")
    res_det = X[:, 0] - X[:, 2] - X[:, 3] - X[:, 4]
    res_sto = X[:, 1] - X[:, 2] - X[:, 3] - X[:, 5]
    print("max |identity residual| det %.3f, sto %.3f" % (np.abs(res_det).max(), np.abs(res_sto).max()))
    ok = True
    for j, c in enumerate(cols):
        med = np.median(X[:, j])
        matches = [m for m in ("linear", "lower", "higher", "nearest", "median_unbiased", "weibull", "hazen")
                   if np.allclose(np.percentile(X[:, j], [50, 25, 75], method=m).round(2), THESIS_SUMMARY[c], atol=0.005)]
        print("%-12s median %8.2f  thesis %s  quantile methods reproducing the thesis: %s"
              % (c, med, THESIS_SUMMARY[c], ", ".join(matches) or "NONE"))
        ok = ok and bool(matches)
    for c in ("dNFP_det", "dNFP_sto"):
        v = X[:, cols.index(c)]
        print("%s: negative %d/33, below -25 EUR %d/33, mean %.2f, SD %.2f, min %.2f, max %.2f"
              % (c, (v < 0).sum(), (v < -25).sum(), v.mean(), v.std(ddof=1), v.min(), v.max()))
    for cc in ("BE", "FR"):
        v = X[country == cc, 0]
        print("D1a-1 target, mean deterministic dMOFC %s: %.2f EUR/sow/yr (n=%d)" % (cc, v.mean(), len(v)))
    print("abstract of Collineau et al. 2017 prints stochastic Q25 -32.55; farm F5 stochastic dNFP is",
          X[ids.index("F5"), 5])
    # entries are rounded to 0.01, so the identity is checked to 0.01 after removing float noise
    tol_ok = round(float(np.abs(res_det).max()), 6) <= 0.01 and round(float(np.abs(res_sto).max()), 6) <= 0.01
    print("ALL CONSISTENT" if ok and tol_ok else "INCONSISTENT")


if __name__ == "__main__":
    main()
