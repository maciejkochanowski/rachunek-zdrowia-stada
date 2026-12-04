# Search log

All searches by one reviewer (Maciej Kochanowski's project; screening was not duplicated, see Limitations in
`docs/METHODS.md`). Date of every search: 4 December 2026.

## Bibliographic databases

| Database | Query (abridged; full PubMed string below) | Records | Screened in full text |
|---|---|---|---|
| PubMed (E-utilities) | pig terms AND antimicrobial use terms AND farm/herd AND production or economic outcome terms, 2000–2026 | 147 | open-access records only |
| PubMed | systematic and scoping reviews of AMU interventions | 42 | the 2023 scoping review (Dhaka et al.) and its 27 studies |
| PubMed | "marginal abatement" with antimicrobial or livestock terms | 13 | abstracts |
| PubMed | value of information in animal health | 14 | abstracts |
| PubMed | Poland and pig antimicrobial use | 2 | abstracts |
| PubMed | coaching and intervention studies in pig herds | 17 | abstracts, open full texts |
| OpenAlex, Crossref | metadata, open-access locations, theses | as needed | |
| GitHub, Zenodo APIs | software for farm AMU quantification or herd-health economics | as needed | |
| Deutsche Nationalbibliothek | Raasch dissertation (urn:nbn:de:gbv:95-115307) | 1 | full text |
| Institutional repositories | Collineau thesis (INRAE BIOEPAR), Rojo-Gimeno accepted manuscript (Antwerp), Sarrazin repository copy (Utrecht) | 3 | full text |

Main PubMed string:

```
(pig[tiab] OR pigs[tiab] OR swine[tiab] OR porcine[tiab] OR sows[tiab] OR piglets[tiab])
AND ("antimicrobial use"[tiab] OR "antimicrobial usage"[tiab] OR "antibiotic use"[tiab] OR "antibiotic usage"[tiab]
     OR "antimicrobial consumption"[tiab] OR "treatment incidence"[tiab] OR "antimicrobial reduction"[tiab])
AND (farm[tiab] OR farms[tiab] OR herd[tiab] OR herds[tiab])
AND ("daily weight gain"[tiab] OR "average daily gain"[tiab] OR "daily gain"[tiab] OR "feed conversion"[tiab]
     OR mortality[tiab] OR "weaned piglets"[tiab] OR "technical performance"[tiab] OR "production parameters"[tiab]
     OR productivity[tiab] OR profit*[tiab] OR economic*[tiab] OR "gross margin"[tiab] OR cost*[tiab])
AND 2000:2026[dp]
```

## Not searched

Scopus, Web of Science, CAB Abstracts (no access). Europe PMC was not reachable from the workspace. These gaps
matter for the novelty claim (kill criterion K2 in `DESIGN.md`) and are reported as a limitation.

## Theses and grey literature searched for per-herd data (public data only)

- Collineau 2016 PhD thesis: per-herd economics (Appendix S9), fitted distributions (Appendix S8), reference
  farms (Appendix S6). Used.
- Raasch 2020 dissertation: country-level before/after TI medians. Used for context only.
- A doctoral thesis by M. Postma covering the Flemish programme per herd was not found in the searched sources.
- Authors were not contacted (decision of 4 December 2026: public data only).

## Result

Two independent multi-herd intervention datasets report production outcomes: the Flemish programme
(Postma 2017 and Rojo-Gimeno 2016, treated as one dataset) and MINAPIG (Collineau 2017, the 2016 thesis, and
Raasch 2020). Four or five datasets report a relative change in AMU (Flemish, MINAPIG, Belgian RWA, Dutch high
users, and the Dutch veterinarian-targeted programme as a sensitivity case). Extracted values are in
`extraction.csv`; `verify_extraction.py` checks them against the sources.
