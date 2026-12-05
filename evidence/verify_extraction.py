"""Check every extracted number against a local copy of its source.

Usage:
    python evidence/verify_extraction.py SOURCES_DIR

SOURCES_DIR holds the source files you downloaded yourself (the repository does not
redistribute them). Expected names:
    CT16.pdf  RG16.pdf  S19.pdf  RD20.pdf      (PDFs listed in sources.csv; SHA-256 is checked)
    P17.txt C17.txt B22.txt PR24.txt W24.txt    (PubMed abstracts, plain text)
    R20.txt                                     (PMC7050127 article text)
    apri_ap_ina.json apri_ap_anouta.json        (Eurostat API responses, URLs in sources.csv)
    apri_pi_outa.json apri_pi_ina.json          (Eurostat price indices)
    EMA_DDD.pdf EMA_AMEG.pdf                    (EMA documents, URLs in sources.csv)
Use fetch_open_sources.py to create the .txt and .json files.

A quote counts as found if it occurs in the source text after all whitespace is removed
(PDF text is extracted with `pdftotext -layout` and, as a second try, without -layout,
because two-column pages interleave). The PDF page number is reported.
Rows whose check is "manual" have no local copy and are listed, not checked.
Exit code 1 if any checked item is not found.
"""
import csv
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def squash(s):
    return re.sub(r"\s+", "", s)


def pdf_texts(path):
    out = []
    for args in (["-layout"], []):
        r = subprocess.run(["pdftotext", *args, str(path), "-"], capture_output=True, text=True, errors="ignore")
        out.append(r.stdout)
    return out


def find(quote, texts):
    q = squash(quote)
    for t in texts:
        pages = t.split("\f")
        if len(pages) > 1:
            for i, p in enumerate(pages):
                if q in squash(p):
                    return i + 1
        if q in squash(t):
            return 0
    return None


def eurostat_value(path, code, year):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    dims, sizes = d["id"], d["size"]
    idx = {k: d["dimension"][k]["category"]["index"] for k in dims}
    strides = [1] * len(dims)
    for i in range(len(dims) - 2, -1, -1):
        strides[i] = strides[i + 1] * sizes[i + 1]
    pos = 0
    for i, k in enumerate(dims):
        cat = idx[k]
        key = code if k.startswith("prod") else (year if k == "time" else next(iter(cat)))
        pos += cat[key] * strides[i]
    return d["value"].get(str(pos))


def main(src_dir):
    src_dir = Path(src_dir)
    if not shutil.which("pdftotext"):
        sys.exit("pdftotext (poppler-utils) is required")
    sources = {r["source_id"]: r for r in csv.DictReader(open(HERE / "sources.csv", encoding="utf-8"))}
    texts, failures, checked = {}, 0, 0

    def load(sid):
        if sid in texts:
            return texts[sid]
        pdf, txt = src_dir / f"{sid}.pdf", src_dir / f"{sid}.txt"
        if pdf.exists():
            h = hashlib.sha256(pdf.read_bytes()).hexdigest()
            want = sources[sid]["sha256"]
            if want and h != want:
                print(f"  WARNING {sid}.pdf SHA-256 {h} differs from sources.csv {want}")
            texts[sid] = pdf_texts(pdf)
        elif txt.exists():
            texts[sid] = [txt.read_text(encoding="utf-8", errors="ignore")]
        else:
            texts[sid] = None
        return texts[sid]

    for row in csv.DictReader(open(HERE / "extraction.csv", encoding="utf-8")):
        rid, sid, check = row["id"], row["source_id"], row["check"]
        if check == "manual":
            print(f"MANUAL   {rid}: {row['status']}")
            continue
        if check.startswith("json:"):
            _, ds, code, year = check.split(":")
            f = src_dir / f"{ds}.json"
            if not f.exists():
                print(f"MISSING  {rid}: {f.name} not in {src_dir}")
                continue
            v = eurostat_value(f, code, year)
            ok = v is not None and abs(v - float(row["value"])) < 1e-9
            checked += 1
            failures += not ok
            print(f"{'OK      ' if ok else 'MISMATCH'} {rid}: source {v}, sheet {row['value']}")
            continue
        if check == "pricecsv":
            import importlib.util
            spec_ = importlib.util.spec_from_file_location("bpc", HERE / "build_price_changes.py")
            bpc = importlib.util.module_from_spec(spec_)
            spec_.loader.exec_module(bpc)
            files = [src_dir / "apri_pi_outa.json", src_dir / "apri_pi_ina.json"]
            if not all(f.exists() for f in files):
                print(f"MISSING  {rid}: apri_pi_outa.json or apri_pi_ina.json not in {src_dir}")
                continue
            out_d, in_d = (json.loads(f.read_text(encoding="utf-8")) for f in files)
            pig, feed = bpc.ratios(out_d, "AM112000"), bpc.ratios(in_d, "AM206230")
            stored = list(csv.DictReader(open(HERE / "price_changes_pl.csv", encoding="utf-8")))
            ok = len(stored) == len(set(pig) & set(feed)) and all(
                abs(pig[int(r["year"])][0] - float(r["live_pig_ratio"])) < 1e-9 and
                abs(feed[int(r["year"])][0] - float(r["pig_feed_ratio"])) < 1e-9 for r in stored)
            checked += 1
            failures += not ok
            print(f"{'OK      ' if ok else 'MISMATCH'} {rid}: {len(stored)} years recomputed from the Eurostat responses")
            continue
        if check == "dddcsv":
            import importlib.util
            spec_ = importlib.util.spec_from_file_location("bet", HERE / "build_ema_tables.py")
            bet = importlib.util.module_from_spec(spec_)
            spec_.loader.exec_module(bet)
            if not (src_dir / "EMA_DDD.pdf").exists() or not (src_dir / "EMA_AMEG.pdf").exists():
                print(f"MISSING  {rid}: EMA_DDD.pdf or EMA_AMEG.pdf not in {src_dir}")
                continue
            parsed = bet.pig_rows(src_dir / "EMA_DDD.pdf")
            stored = list(csv.DictReader(open(HERE / "ema_dddvet_pigs.csv", encoding="utf-8")))
            n, missing = bet.check_ameg(src_dir / "EMA_AMEG.pdf")
            ok = parsed == stored and not missing
            checked += 1
            failures += not ok
            print(f"{'OK      ' if ok else 'MISMATCH'} {rid}: {len(stored)} DDDvet rows re-parsed; {n} AMEG substances in Table A2" + (f", missing {missing}" if missing else ""))
            continue
        t = load(sid)
        if t is None:
            print(f"MISSING  {rid}: no local copy of {sid}")
            continue
        if check == "rows":
            rows = list(csv.DictReader(open(HERE / "collineau_s9.csv", encoding="utf-8")))
            miss = [r["farm_id"] for r in rows if find(" ".join([r["farm_id"], r["dMOFC_det"], r["dMOFC_sto"], r["dAM"],
                                                                     r["direct_cost"], r["dNFP_det"], r["dNFP_sto"]]), t) is None]
            checked += 1
            failures += bool(miss)
            print(f"{'OK      ' if not miss else 'MISMATCH'} {rid}: {len(rows) - len(miss)}/{len(rows)} rows found" + (f", missing {miss}" if miss else ""))
            continue
        page = find(row["quote"], t)
        checked += 1
        if page is None:
            failures += 1
            print(f"NOTFOUND {rid}: {row['quote']!r}")
        else:
            print(f"OK       {rid}" + (f" (PDF page {page})" if page else ""))
    print(f"\nchecked {checked}, not found or mismatched {failures}")
    return 1 if failures else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
