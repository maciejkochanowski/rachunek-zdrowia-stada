"""Pig DDDvet table and AMEG categories from the two EMA documents.

Inputs (downloaded by the user from www.ema.europa.eu; SHA-256 in sources.csv):
  EMA_DDD.pdf   Defined daily doses for animals (DDDvet) and defined course doses for animals (DCDvet),
                EMA/224954/2016, 28 April 2016; pig table on pages 4 to 12.
  EMA_AMEG.pdf  Categorisation of antibiotics in the European Union, EMA/CVMP/CHMP/682198/2017-Rev1,
                9 September 2025; Table 1 (pages 6 and 7) and Annex 2, Table A2 (pages 58 and 59).

Usage:
    python evidence/build_ema_tables.py DIR      # DIR holds EMA_DDD.pdf and EMA_AMEG.pdf
Writes evidence/ema_dddvet_pigs.csv; checks evidence/ameg_categories.csv against Table A2.
Needs pdftotext (poppler-utils).
"""
import csv
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROW = re.compile(r"^(\S.*?)\s{2,}(\S.*?)\s{2,}(Oral except premix|Premix|Parenteral)\s+(\*|[\d.]+)\s+(\*|[\d.]+)\s+mg/kg\s*(.*)$")
CLASS_END = {"Penicillins with extended": "Penicillins with extended spectrum",
             "Beta-lactamase sensitive": "Beta-lactamase sensitive penicillins",
             "First-generation": "First-generation cephalosporins",
             "Third-generation": "Third-generation cephalosporins",
             "Fourth-generation": "Fourth-generation cephalosporins",
             "Trimethoprim and": "Trimethoprim and derivatives"}


def text(pdf, first=None, last=None, layout=True):
    args = ["pdftotext"] + (["-layout"] if layout else [])
    if first:
        args += ["-f", str(first), "-l", str(last)]
    return subprocess.run(args + [str(pdf), "-"], capture_output=True, text=True, check=True).stdout


def pig_rows(pdf):
    lines = text(pdf, 4, 13).split("\n")
    end = next(i for i, l in enumerate(lines) if "Cattle" in l and "DDDvet" in l)
    out = []
    for l in lines[:end]:
        m = ROW.match(l)
        if m:
            sub, cls, route, ddd, dcd, comment = m.groups()
            out.append({"substance": sub.strip(), "class": CLASS_END.get(cls.strip(), cls.strip()), "route": route,
                        "dddvet_mg_per_kg": "" if ddd == "*" else ddd, "dcdvet_mg_per_kg": "" if dcd == "*" else dcd,
                        "exception": "yes" if "_" in sub else ""})
    n_unit = sum(1 for l in lines[:end] if "mg/kg" in l and "milligram" not in l)
    if len(out) != n_unit:
        raise SystemExit(f"parsed {len(out)} rows but the pig section has {n_unit} rows")
    return out


def check_ameg(pdf):
    """Every substance in ameg_categories.csv must be listed in Table A2 of the categorisation."""
    t = re.sub(r"\s+", " ", text(pdf, 58, 59))
    rows = list(csv.DictReader(open(HERE / "ameg_categories.csv", encoding="utf-8")))
    missing = [r["substance"] for r in rows if r["table_a2_name"].lower() not in t.lower()]
    return len(rows), missing


def main(src):
    src = Path(src)
    rows = pig_rows(src / "EMA_DDD.pdf")
    with open(HERE / "ema_dddvet_pigs.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print("pig DDDvet rows:", len(rows))
    n, missing = check_ameg(src / "EMA_AMEG.pdf")
    print(f"AMEG substances checked against Table A2: {n}, missing: {missing or 'none'}")
    return 1 if missing else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
