# Changelog

## 2.4.0 (18 December 2026)

- R0 accepts a final whole-herd FCR in place of the extra feed saving. Older files keep their estimated
  R0 results. The app shows break-even FCR, net benefit per pig placed after the change and the result
  at unchanged FCR. Two completed batches can be compared using their own weights, totals and counts.
- R1–R4 now apply total changes in herd FCR once. The Flemish study did not report FCR, so R1 assumes
  constant herd FCR. This affects the decision table, sensitivity, price draws and net cost per avoided
  treatment day. Historical ranges and the treatment-use calculation are unchanged.
- Rechecked public Polish and EU data. See [validation](VALIDATION.md#version-240).

### Included development changes from 2.3.0.dev0

- Show herd FCR before and after the change, clarify the additional feed saving, and optionally check
  FCR against batch feed records. Show the annual cost of no improvement and explain zero avoided days.
- The decision table shows remaining spending after the annual investment charge. The gross cost per
  avoided treatment day uses the selected row's throughput range with refill.
- Added stage-specific MINAPIG results alongside the reduction assumptions. Reference values and labels
  use the same denominator of 100 animal-days.
- Incomplete treatments are flagged. The app separates recorded days from DDDvet equivalents and reports
  bounds for category B when classification is incomplete. Automatic transfer follows edits until overridden.
- No change to the v1.1.1 app, production model or default effect ranges.

## 2.2.0 (5 December 2026)

- EMA pig DDDvet table (EMA/224954/2016, 115 rows) and AMEG categories (EMA/CVMP/CHMP/682198/2017-Rev1,
  9 September 2025) included: choosing a substance and route fills the DDDvet and the AMEG category; values entered
  by the user still take precedence. `evidence/build_ema_tables.py` rebuilds `evidence/ema_dddvet_pigs.csv` from
  the PDF and checks `evidence/ameg_categories.csv` against Annex 2, Table A2.
- Example antimicrobial-use data use named substances.
- Specification 2.2.0; 49 checked evidence items; vectors and tests updated.

## 2.1.0 (4 December 2026)

Stronger evidence for two assumptions of 2.0.0.

- Price risk from data: bootstrap of 30 observed year-on-year changes (1996 to 2025) of the Polish live-pig and
  pig-feed price indices (Eurostat `apri_pi_outa`, `apri_pi_ina`), centred on their geometric means. Replaces the
  assumed independent ±15 % triangular factors, which understated the live-pig price spread by a factor of 2.6 and
  ignored the correlation of 0.63 between the two prices. `evidence/build_price_changes.py`,
  `evidence/price_changes_pl.csv`.
- Sensitivity of rung R4 to its support assumption: decision at the quartile hull, the widening at which it changes,
  and the decisions at the Tukey fences; shown in the app.
- Evidence sheet: the price series, and two thesis statements on the MINAPIG economic subset (missing growth data
  assumed unchanged; growth changes possibly independent of the measures). 47 checked items.
- Specification 2.1.0; vectors, tests and documents updated.

## 2.0.0 (4 December 2026)

Research version, published at `v2/` next to v1.1.1; the root address keeps v1.1.1.

- Versioned model specification `spec/model-spec.json`, read by the app and by the Python reference.
- Evidence library: `evidence/sources.csv`, `evidence/extraction.csv` (every number with source, location and a
  short quote), `evidence/searches.md`, and `evidence/verify_extraction.py`, which checks each quote against a local
  copy of the source.
- Robustness ladder R0 to R4 for the finishing stage, bounds on net benefit, minimax-regret decision and cost
  thresholds; seeded price risk (mulberry32, identical in JavaScript and Python).
- Antimicrobial-use indicator: treatment incidence per 100 animal-days by group, from treatment days or from mg and
  DDDvet, group share, AMEG category B share, time-weighted lifetime TI, reference values from EFFORT and MINAPIG.
- Programme-level cost per avoided treatment day, as bounds.
- Bilingual interface (Polish and English).
- Python reference package `python/rzs`, shared test vectors, property tests, CI.
- `docs/METHODS.md`, `VALIDATION.md`, `CITATION.cff`, `.zenodo.json`.

## 1.1.1 (4 December 2026)

Text and source corrections; the model is unchanged (all v1.1 tests pass).

- Lung-lesion coefficient attributed to Thacker et al. (2002), which gives no primary citation, instead of
  Straw et al. (1989).
- Source of the maintenance-energy formula named (Lee et al. 2016, after NRC 2012).
- Evidence texts: Flemish DID estimates (Rojo-Gimeno et al. 2016) for finisher ADG and mortality, with standard
  errors; MINAPIG per-herd economics (15 of 33 farms lost); weaner results with the zinc oxide caveat.
- The evidence button for finishing now fills a mortality reduction of 1.1 percentage points (difference in
  differences against control herds) instead of 0.6 (before and after, unit not stated in the abstract). This is
  the only change in what the app computes from a click; the model is unchanged.
- Biocheck.UGent world averages updated to the values on the website on 4 December 2026 (74 % external,
  69 % internal) with the date and number of checklists.
- Treatment-days comparator: EFFORT median added with its definition.
- Notes that the example data are illustrative, with public price sources (ZSRIR, Eurostat), and that several
  defaults are assumptions.
- README: sources completed, assumptions documented.
- Footer: version 1.1.1 and a link to the research version.

## 1.1 (3 December 2026)

Sows, nursery and finishing; conference version.
