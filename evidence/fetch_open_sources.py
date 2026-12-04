"""Download the open sources that verify_extraction.py checks against.

Usage:
    python evidence/fetch_open_sources.py SOURCES_DIR [--pdfs]

Writes PubMed abstracts (P17, C17, B22, PR24, W24) and the PMC text of Raasch et al. 2020 (R20)
as plain text, and the two Eurostat responses as JSON. With --pdfs it also downloads the four
PDFs listed in sources.csv (CT16, RG16, S19, RD20) and checks their SHA-256.
Downloaded files are data: they are read, never executed.
"""
import csv
import hashlib
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
EU = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
PUBMED = {"P17": "27362766", "C17": "28716198", "B22": "10.3390/ani12101224",
          "PR24": "10.3389/fvets.2024.1422756", "W24": "10.1038/s41598-024-81155-x"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "rachunek-zdrowia-stada evidence check"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def pmid_for(key):
    if key.isdigit():
        return key
    q = urllib.parse.urlencode({"db": "pubmed", "term": key + "[doi]", "retmode": "json"})
    import json
    ids = json.loads(get(EU + "esearch.fcgi?" + q))["esearchresult"]["idlist"]
    return ids[0]


def main(out, pdfs):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for sid, key in PUBMED.items():
        pmid = pmid_for(key)
        q = urllib.parse.urlencode({"db": "pubmed", "id": pmid, "rettype": "abstract", "retmode": "text"})
        (out / f"{sid}.txt").write_bytes(get(EU + "efetch.fcgi?" + q))
        time.sleep(0.4)
    xml = get(EU + "efetch.fcgi?" + urllib.parse.urlencode({"db": "pmc", "id": "7050127", "rettype": "xml"}))
    root = ET.fromstring(xml)
    parts = [re.sub(r"\s+", " ", "".join(el.itertext())).strip()
             for el in root.iter() if el.tag in ("title", "p", "td", "th", "label", "caption")]
    (out / "R20.txt").write_text("\n".join(p for p in parts if p), encoding="utf-8")
    sources = {r["source_id"]: r for r in csv.DictReader(open(HERE / "sources.csv", encoding="utf-8"))}
    for sid, name in (("EUSTAT_INA", "apri_ap_ina"), ("EUSTAT_ANO", "apri_ap_anouta"),
                      ("EUSTAT_PI_OUT", "apri_pi_outa"), ("EUSTAT_PI_IN", "apri_pi_ina")):
        (out / f"{name}.json").write_bytes(get(sources[sid]["retrieval"]))
    if pdfs:
        for sid in ("CT16", "RG16", "S19", "RD20"):
            data = get(sources[sid]["retrieval"])
            h = hashlib.sha256(data).hexdigest()
            print(sid, "SHA-256 OK" if h == sources[sid]["sha256"] else f"SHA-256 differs: {h}")
            (out / f"{sid}.pdf").write_bytes(data)
    print("written to", out)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], "--pdfs" in sys.argv[2:])
