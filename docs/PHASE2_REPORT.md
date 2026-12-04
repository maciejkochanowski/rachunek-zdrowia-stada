# Phase 2 report

Date 4 December 2026. Written before the commit; merged to `main` and released as v2.0.0 on 4 December 2026 after approval.

## 1. Verified (by running, or by opening the source)

- v1.1.1. Only texts, links and the finishing evidence-button value changed; `src/model.js` is unchanged; `node tests/test.js`
  passes; `index.html` rebuilds from `src/` byte for byte (SHA-256 904ba191…b3fb).
- Evidence. `evidence/verify_extraction.py` finds all 44 checked items of `evidence/extraction.csv` in local copies of
  the sources (3 PDFs with SHA-256 recorded, 6 PubMed or PMC texts, 2 Eurostat responses), including all 33
  transcribed rows of the MINAPIG per-herd table. A test checks that every number in `spec/model-spec.json` equals the
  extraction sheet.
- Python reference. All v1.1 hand checks and printed values reproduced; 15 383 shared vector values agree with the
  JavaScript engine, largest difference 4.6e-13 absolute and 3.2e-16 relative; mulberry32 sequences identical.
- Ladder. Rung boxes recomputed by hand in both test suites; R1 to R4 nested; the corner rule follows from
  coordinate-wise monotonicity (docs/METHODS.md, section 3) and a property test with 10 000 random herds finds no
  interior point outside the corner bounds.
- Validation plan D1 to D4 run as frozen; results in `VALIDATION.md`.
- Inconvenient results, reported and analysed:
  1. In R3 the width of the net-benefit range for the example herd comes mostly from FCR (about 20 500 PLN per year,
     against 8 100 for mortality and 2 200 for ADG). FCR is not reported by the Flemish programme and MINAPIG reports it
     to one decimal (2.7 before and after). The economically most important outcome is the least identified one.
  2. Valued with this model, the Flemish finishing effects explain about a quarter of the published Flemish profit
     change (29 against 108 EUR per sow per year, Spearman 0.40 over the 11 virtual farms). The rest rests on farrowing
     effects that were not significant (p 0.37 and 0.40) and whose unit is unresolved, or on model differences.
  3. The Belgian MINAPIG fitted mean change in daily gain (0.0059052 kg/day) equals the Flemish DID estimate of
     5.9 g/day; whether it was reused is not stated, which bears on the independence of the two datasets.
  4. The frozen D4 monotonicity properties fail for ADG (2233 of 10 000 herds, all with refill) and mortality (784 of
     10 000), each time under a stated economic condition (a pig that loses money). The frozen wording omitted these
     conditions; with them the properties pass.
  5. D2: the frozen REML step cannot run (no within-study variances); in the range-based secondary analysis the Dutch
     high-user programme falls outside the range of the others.
- Interface. The v2 page renders in Chromium without console errors in Polish and English, at 1200 px and at 390 px in
  dark mode; the v1.1.1 page links to `v2/`.
- `CITATION.cff` validates against schema 1.2.0; `.zenodo.json` and the CI workflow parse; the action tags used
  (`actions/checkout`, `setup-node`, `setup-python` at v7) exist.

## 2. Proposed but not verified

- The CI workflow has not run on GitHub; its steps were run locally.
- GitHub Pages serving `v2/` (Pages settings could not be read from this workspace).
- Zenodo archiving: needs the GitHub integration switched on and a release.
- The novelty claim (Scopus and CAB Abstracts not searched).
- That the ladder and the minimax-regret rule help users decide better (no user study).
- R4 rests on two stated approximations: additive transport of the MINAPIG change to the user's herd, and sample
  quartiles treated as exact quarters.
- English interface wording has not been read by a native speaker.

## 3. NIEZWERYFIKOWANE

- Assumptions without a study source: share of feed and days used by a dead pig (0.5); feed energy 13 MJ ME/kg;
  plausibility ranges (also the R4 support); empty days 7; amortisation 5 years; robustness scenarios; price
  half-width 15 % and independence of live and feed prices.
- NRC 2012 not opened (coefficient via Lee et al. 2016). Lee 2016, Thacker 2002 and the Biocheck page were opened in
  Phase 1 but no local copy was kept for the automatic check.
- Primary source of the lung coefficient (Thacker et al. 2002 give none).
- Postma et al. 2017: production stage of +5.9 g/day and unit of −0.6 (the tool now uses the Rojo-Gimeno DID).
- Rojo-Gimeno et al. 2016: unit of the farrowing-index and litter-size DIDs.
- Collineau 2016 Appendix S8: units of Table 22, the duplicated formula, the SD mismatch in Table 21, and whether the
  Belgian economics reused the Flemish estimate.
- Overlap of Belgian MINAPIG herds with the Flemish programme.
- AMEG categories other than B; DDDvet values (EMA/224954/2016 and EMA/CVMP/CHMP/682198/2017 not obtained).
- EFFORT TI200 computation (not reproduced; the tool uses a labelled time-weighted lifetime TI).
- ESUAvet values for Polish pigs (D3c not run).
- Annual live-pig price for Poland (GUS BDL request limit reached; ZSRIR weekly value only).
- Example data in both apps (illustrative, not price quotations).

## 4. Decisions waiting for Maciej

1. Commit and push of branch `v2-and-v1.1.1` with your identity and no other trailers, then merge to `main`. Merging
   changes the root page to v1.1.1 at the same address (texts, sources, one evidence-button value) and adds `v2/`.
2. The two EMA PDFs (DDDvet/DCDvet EMA/224954/2016 and the AMEG categorisation EMA/CVMP/CHMP/682198/2017), to complete
   the AMU module; until then DDDvet and categories other than B are entered by the user.
3. Zenodo: switch on the GitHub integration and publish release v2.0.0 (and tag v1.1.1).
4. Target journal. BMC Veterinary Research has 140 points on the official list of 5 January 2024; its aims and scope
   (Springer page, read 4 December 2026) cover the epidemiology and prevention of conditions in farm animals and list
   an "Epidemiology and modelling" section, but do not mention economics or decision tools. The 2027 list may change
   the points.
5. Whether to keep the plausibility ranges as the R4 support and ±15 % independent price variation, or to replace them
   (for example with volatility from public price series).
6. Whether to record the corrected D4 property wording (with conditions) as a documented deviation from the frozen plan.
