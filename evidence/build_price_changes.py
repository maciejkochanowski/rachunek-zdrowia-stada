"""Year-on-year changes of Polish live-pig and pig-feed prices from Eurostat price indices.

Sources (nominal annual indices, geo=PL):
  apri_pi_outa, item AM112000 "Live pigs"                       (selling prices, output)
  apri_pi_ina,  item AM206230 "Compound feedingstuffs for pigs" (purchase prices, input)
API: https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/<dataset>?geo=PL&lang=en

For each year the ratio index(t)/index(t-1) is taken from the newest index base that has both
years (2020, then 2015, 2010, 2005, 2000 = 100), so each ratio comes from one consistent series.

Usage:
    python evidence/build_price_changes.py DIR      # DIR holds apri_pi_outa.json and apri_pi_ina.json
    python evidence/build_price_changes.py --fetch DIR
Writes evidence/price_changes_pl.csv.
"""
import csv
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{}?geo=PL&lang=en"
BASES = ["I20", "I15", "I10", "I05", "I00"]


def series(d, item, unit):
    dims, sizes = d["id"], d["size"]
    idx = {k: d["dimension"][k]["category"]["index"] for k in dims}
    if unit not in idx["unit"] or item not in idx["am_item"]:
        return {}
    st = [1] * len(dims)
    for i in range(len(dims) - 2, -1, -1):
        st[i] = st[i + 1] * sizes[i + 1]
    out = {}
    for t in idx["time"]:
        sel = {"freq": "A", "am_item": item, "p_adj": "NI", "unit": unit, "geo": "PL", "time": t}
        v = d["value"].get(str(sum(idx[k][sel[k]] * st[i] for i, k in enumerate(dims))))
        if v is not None:
            out[int(t)] = v
    return out


def ratios(d, item):
    out = {}
    for u in BASES:
        s = series(d, item, u)
        for y in s:
            if y - 1 in s and y not in out:
                out[y] = (s[y] / s[y - 1], u)
    return out


def main(src, fetch=False):
    src = Path(src)
    if fetch:
        src.mkdir(parents=True, exist_ok=True)
        for ds in ("apri_pi_outa", "apri_pi_ina"):
            with urllib.request.urlopen(API.format(ds), timeout=120) as r:
                (src / f"{ds}.json").write_bytes(r.read())
    out_d = json.loads((src / "apri_pi_outa.json").read_text(encoding="utf-8"))
    in_d = json.loads((src / "apri_pi_ina.json").read_text(encoding="utf-8"))
    pig, feed = ratios(out_d, "AM112000"), ratios(in_d, "AM206230")
    years = sorted(set(pig) & set(feed))
    with open(HERE / "price_changes_pl.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["year", "live_pig_ratio", "pig_feed_ratio", "pig_index_base", "feed_index_base"])
        for y in years:
            w.writerow([y, f"{pig[y][0]:.10f}", f"{feed[y][0]:.10f}", pig[y][1], feed[y][1]])
    for ds in ("apri_pi_outa", "apri_pi_ina"):
        print(ds, "SHA-256", hashlib.sha256((src / f"{ds}.json").read_bytes()).hexdigest(),
              "updated", json.loads((src / f"{ds}.json").read_text(encoding="utf-8")).get("updated"))
    print("years", years[0], "to", years[-1], "n =", len(years))


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--fetch"]
    if len(args) != 1:
        sys.exit(__doc__)
    main(args[0], fetch="--fetch" in sys.argv)
