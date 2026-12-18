# Validation report

Plan frozen in `DESIGN.md` section 5 (approved 4 December 2026). Results of 4 December 2026, specification 2.2.0
(the D1 and D2 results are unchanged from 2.0.0; D3 and D4 were rerun on 2.2.0).
A test with an unresolved input ambiguity is reported as INCONCLUSIVE, not tuned. No herd data of our own were used.

The [2.4.0 checks](#version-240) below supersede the earlier example decisions and FCR interpretation.
Older results remain here for comparison.

| Test | Result | One-line reason |
|---|---|---|
| D1a-0 data integrity of the MINAPIG per-herd economics | PASS | 33/33 rows found in the thesis; identity holds to 0.01 EUR; thesis quartiles reproduced |
| D1a-1 reproduction of MINAPIG margin over feed cost | INCONCLUSIVE | units of thesis Table 22 (France) cannot be resolved; no farrow-to-finish linkage |
| D1b reproduction of the Flemish enterprise profit | INCONCLUSIVE | units of the farrowing-index and litter-size DIDs unresolved; sow and piglet feed use and piglet price not reported |
| D2 leave-one-dataset-out, AMU | INCONCLUSIVE (frozen method); secondary analysis within the allowed misses | no within-study variances are published |
| D2 production and economic outcomes | NOT ESTIMABLE (declared in advance) | k = 2 |
| D3a TI implementation | PASS | hand-computed vectors agree to 1e-9 in both implementations |
| D3b reference values shown to users | PASS | all values and definitions match the sources |
| D3c national ESUAvet comparison | NOT RUN | Polish ESUAvet pig values not obtained |
| D4 cross-implementation agreement and v1.1 regression | PASS | 15 646 values, largest difference 2.3e-13 absolute, 1.5e-16 relative |
| D4 properties as frozen | FAIL for two of seven properties | monotonicity in ADG and in mortality does not hold unconditionally; every violation is explained by a stated economic condition |

## D1a-0: data integrity (PASS)

`python evidence/collineau_s9_check.py`. The 33 per-herd rows of thesis Appendix S9 (Table 23) satisfy
dNFP = dMOFC − dAM − direct cost within 0.01 EUR (rounding of the printed values). Medians and quartiles of every
column equal the thesis summary for the linear, lower, higher and nearest quantile definitions.
`python evidence/verify_extraction.py SOURCES_DIR` finds all 33 transcribed rows in the thesis PDF (SHA-256 in
`evidence/sources.csv`). Deterministic dNFP: 15 of 33 farms negative, 10 below −25 EUR per sow per year, mean
24.75, SD 77.90, range −116.83 to 192.87. The stochastic Q25 printed in the PubMed abstract of Collineau et al.
(2017), −32.55, is the value of farm F5, not the quartile (−31.12); the thesis is the reproduction target.

## D1a-1: MINAPIG model reproduction (INCONCLUSIVE)

Targets from S9: mean deterministic dMOFC 35.08 EUR/sow/year (Belgium, n = 14), 22.24 (France, n = 19). The
inputs needed are not usable as printed (thesis Appendix S8, verified against the PDF):

- Table 22 (France) gives the mean change in FCR as −1.07 and in daily gain as 1.17, while Table 21 (Belgium) gives
  −0.0227 and 0.0059; the French values look like percentages and the Belgian ones like absolute changes, but the
  thesis does not say.
- Table 22 prints the same @Risk formula, RiskExtvalue(−0.3781; 3087), for the change in finishing weight and for
  the change in finisher mortality.
- Table 21 prints SD 0.0978 for the change in daily gain while its formula has 0.0097763.
- The model reproduction needs a farrow-to-finish linkage of the three stages, which v1.1 and v2 do not have.

Observation recorded as NIEZWERYFIKOWANE: the Belgian mean change in daily gain, 0.0059052 kg/day, equals the
Flemish DID estimate of 5.9 g/day. The thesis does not say whether the Belgian MINAPIG economics reused the
Flemish estimate; if so, the two datasets are not independent for this outcome.

## D1b: Flemish model reproduction (INCONCLUSIVE)

Frozen criterion (Spearman ρ ≥ 0.80 and median absolute relative error ≤ 25 % across the 11 virtual farms
against Table 9, "no volatility") cannot be applied: the farrowing-index and litter-size DIDs carry a table header
"(%)" that conflicts with their row labels, and sow feed, piglet feed and the piglet price are not reported.

Exploratory analysis, not the frozen test (`python validation/d1_d2_analyses.py`): the finishing-stage effects
(ADG +5.9 g/day, finisher mortality −1.1 pp) valued with the v1.1 model for each virtual farm (Table 3 inputs, no
refill, 13 MJ ME/kg, k = 0.5) plus the median direct costs (+7.68 − 3.96 − 0.00 EUR/sow/year) give a mean of
29.4 EUR/sow/year against the published 107.7; Spearman ρ = 0.40, median absolute relative error 67 %. The
finishing effects therefore account for about a quarter of the published Flemish profit change; the rest comes from
the farrowing effects (not significant in the source: p = 0.37 and 0.40, unit unresolved) and from structural
differences between the models, which public data cannot separate. This matters for any reading of the Flemish
economics as evidence that stewardship pays: most of the published gain rests on effects that were not
statistically distinguishable from zero.

## D2: leave-one-dataset-out (INCONCLUSIVE; secondary analysis reported)

Frozen method: REML random effects with Hartung–Knapp adjustment and an 80 % prediction interval when k − 1 ≥ 3.
None of the four AMU datasets (Flemish, MINAPIG, Belgian RWA, Dutch high users) publishes a within-study variance
of the relative change, so the frozen method cannot be run.

Secondary analysis (range of the other datasets' reported reductions, `validation/d1_d2_analyses.py`):

| Held out | Reported reduction | Range of the others | Inside |
|---|---|---|---|
| Flemish | 52 % | 13 to 61 % | yes |
| MINAPIG | 47 % | 13 to 61 % | yes |
| Belgian RWA | 61, 38, 23 % (by group) | 13 to 52 % | midpoint yes; 61 % (suckling) no |
| Dutch high users | 13, 17 % | 23 to 61 % | no |

With the midpoint of each dataset one miss (Dutch high users), which the frozen rule allows for k ≤ 5; with every
reported value two misses. The Dutch farms were selected as high users after a national reduction of more than
70 %, which is a plausible reason for their smaller relative change. PIT values cannot be computed without
predictive distributions. Production and economic outcomes: NOT ESTIMABLE, as declared before any analysis.

## D3: treatment incidence

- D3a (PASS). Hand-computed vectors (counted treatment days and DDDvet-derived days, EMA look-ups including the
  premix fallback and combination rows, group and AMEG B shares, time-weighted lifetime TI) agree to 1e-9 in `python/tests/test_reference.py` and `v2/tests/test.js`. EFFORT
  supplementary tables S2 and S3 were not opened, so no worked examples from them were added.
- D3b (PASS). Reference values shown to users equal the sources and carry their definitions: EFFORT TI200 DDDvet,
  group treatments, median 9.2 (P10 0.0, P90 46.6, maximum 113.6); purchase data 7.1 (0.2 to 35.6, maximum 96.4);
  MINAPIG TI200d 247.3 (92.7; 451.8) before and 160.2 (59.7; 303.6) after, per 1000 pig-days. Checked by
  `evidence/verify_extraction.py` (49 of 49 checked items found in the sources, including the 115 EMA pig DDDvet
  rows re-parsed from the PDF and the 52 AMEG substances found in Table A2) and by
  `test_numbers_in_spec_evidence_match_extraction_sheet`.
- D3c (NOT RUN). ESUAvet use data for Polish pigs were not obtained; no comparison is claimed.

## D4: two implementations

- Shared vectors (PASS). `tests/vectors/cross_impl.json` (309 growing-stage runs, 56 sow runs, break-even, signal,
  42 ladders, mulberry32 sequences, bootstrap draws, percentiles, a 400-draw price simulation, two R4 sensitivity
  analyses, AMU cases with EMA look-ups, programme cases): 15 646 numbers, largest difference 2.3e-13 absolute and 1.5e-16 relative, against the frozen
  tolerance of 1e-9 relative or 1e-6 PLN absolute. The price generator produces identical sequences.
- v1.1 regression (PASS). Every hand check of `tests/test.js` runs in `python/tests/test_v11_regression.py`, and
  the values printed by v1.1 are reproduced exactly (net 1452 PLN, break-even fraction 77 %, half effect −1773,
  +10 g = 1646, −0.05 FCR = 5097, −1 pp mortality = 4121, sow margin 156, nursery margin 12.27).
  `index.html` (root, v1.1.1) is rebuilt from `src/` and the v1.1 tests pass unchanged.
- Properties as frozen, 10 000 random herds each (`validation/d4_frozen_properties.py`):

| Property | Violations | Explanation |
|---|---|---|
| zero change gives net 0 | 0 | |
| non-decreasing in FCR reduction | 0 | |
| non-decreasing in medicine saving | 0 | |
| non-decreasing in ADG increase | 2233 | all with refill, and all where `alpha - costPerPig + beta E_d < 0` (docs/METHODS.md, 3) |
| non-decreasing in mortality reduction | 784 | all where a saved pig is worth less than the feed and days it still uses |
| break-even root abs(net) < 0.01 | 0 | refill off; mortality excluded because it is not monotone in general |
| linear in n without refill | 0 | |

  The frozen wording omitted the conditions. When a pig loses money, keeping more pigs alive or putting more
  pigs through the places loses more money, so these violations are correct model behaviour, not implementation
  errors. With the conditions stated, all properties pass with 10 000 hypothesis examples each
  (`HYPOTHESIS_PROFILE=frozen pytest python/tests/test_properties.py`). The same theorem is used for the corner
  rule of the bounds, and a separate property checks that NB at random interior points of every rung box lies
  between the corner extremes.
- Limitation: both implementations were written by the same author from the same specification. They detect
  language-specific numerical behaviour and transcription errors, not errors in the specification.

## Kill criteria (DESIGN.md section 7)

- K1 not triggered: two independent multi-herd intervention datasets report AMU and an economic outcome.
- K2 not assessed: Scopus and CAB Abstracts were not searched.
- K3 not triggered: D1a-1 and D1b are INCONCLUSIVE, not FAIL.
- K4 not triggered for the example herd (1000 finishers per year, cost 3 PLN per pig plus 10 000 PLN over 5 years):
  R1 and R2 give total annual fixed-cost limits of 5515 and 4557 PLN for dominance. R3 contains zero and its
  minimax-regret threshold is 5562 PLN in total. After the 2000 PLN annual investment charge, the corresponding
  amounts still available are 3515, 2557 and 3562 PLN (rounded). R4 rejects with the plausibility ranges as support, but adopts with the quartile hull and
  changes its decision once the support is widened by 0.22 interquartile ranges (specification 2.1.0, METHODS 5a),
  so R4 carries no decision of its own. The rule is therefore not trivial, but the width of R3 is driven mostly by
  the reporting precision of MINAPIG FCR (±0.1 kg/kg is worth about 20 500 PLN per year in this herd, against 8 100
  for mortality and 2 200 for ADG). Whether K4 holds for other herds depends on their inputs.

## Changes checked in 2.1.0

- Price series: the 30 pairs in `evidence/price_changes_pl.csv` are recomputed from the two Eurostat responses by
  `verify_extraction.py`, and the spec pairs equal the CSV ratios divided by their geometric means
  (`test_price_pairs_come_from_the_eurostat_series`). The bootstrap uses every year about equally (30 000 draws:
  each year between 800 and 1200 times).
- Example herd, price risk at the user point: 5th to 95th percentile 890 to 2415 PLN per year with observed price
  changes, against 1100 to 1808 PLN with the ±15 % triangular factors of 2.0.0.
- R4 sensitivity: the first decision change is checked to be a real change (the decision one grid step earlier
  equals the decision at the quartile hull), and R4 recomputed with the plausibility ranges as support equals the
  default R4.

## Additional checks for 2.3.0.dev0

The original validation outcomes above are retained. The following checks concern implementation and
interpretation. Prospective validation of annual programme returns in Polish herds remains outstanding.

- Both implementations agree on 15 669 numeric values, with maximum absolute difference 2.3e-13.
  At R3, adding the remaining budget to the existing annual charge brings `L + U` to zero within 1e-6 PLN.
- With 1000 placements, no empty days and refill, moving from 800 to 720–960 g/day gives 900–1200 placements.
  At 3 PLN/pig and 2000 PLN/year fixed, costs are 4700–5600 PLN. For 200–500 days avoided, the gross interval
  is 9.40–28.00 PLN/day. Without refill the annual cost stays at 5000 PLN.
- For 20 category B, 50 category D and 30 unclassified animal-days the B share spans 20–50 %. Classifying
  the last 30 as D gives 20 %. No use gives no share.
- The source check matched the two stage medians and p-values to MINAPIG Table 3. It also reproduced the
  115 EMA pig rows and found all 52 AMEG substances. The re-downloaded EFFORT PDF had a different SHA-256
  from the archived one. The DOI and all four extracted passages matched. The original hash is retained.
- Browser checks in Polish and English covered the example herd, both stages, automatic transfer and
  incomplete or mixed records. In the example, enable refill and transfer the 3410 recorded days. For R4
  with 13–61 % reduction the gross cost spans 2.12–12.55 PLN/day. A lower limit of 0 % suppresses both ratios.

## Polish batch check

We compared sales less pig purchases and feed costs per pig placed for 12 finishing groups (2,128 pigs)
from [Dróżdż et al. 2018, Table 5](https://bibliotekanauki.pl/articles/2922.pdf),
[Sońta et al. 2020, Tables 2–4](https://rnz.iz.edu.pl/files/RNZ_2020_47_1_art10.pdf) and
[Sońta et al. 2020, Tables 2–5](https://bibliotekanauki.pl/articles/2119704.pdf).
Using each group's published FCR and feed prices weighted by quantities used, the mean absolute difference
from the accounts was 0.58 PLN per pig placed (equal group weights). This retrospective check reuses
observed inputs and cannot validate annual returns from a health programme.

Total feed agreed with the stated FCR within the [rounding limits](docs/METHODS.md#1-partial-budget-unchanged-from-v11)
in 11 of 12 groups. In the last study, group E3, 10 pigs gained 126.6 − 33.7 = 92.9 kg each on average.
The reported 2,322.2 kg of feed implies FCR 2.500. FCR 2.53 implies 2,350.37 kg (at least 2,343.20 kg
allowing for rounding). The calculator flags this discrepancy and retains the user's FCR.

## Version 2.4.0

The same public data were reused without fitting parameters. Accounting, model sensitivity and predictive
performance are separate questions. The 12 Polish groups above are clustered in three publications, with
10 groups of 10 animals each and two large groups. The feeding comparisons do not establish the causal
effect of a health programme.

- Comparative accounting. The new batch form reproduced margins from sales, purchases and feed totals
  for all 12 groups and nine differences relative to each study's first group. For example, the two
  Dróżdż groups give 66.36 and 56.00 PLN per placement, a change of −10.36 PLN. No annualisation was used.
- Conditional check. For the same nine comparisons, keep the target group's weights, mortality, purchase
  costs and feed prices, using the reference group's live price and feed mix. Reprice the estimated FCR
  at those weights. Mean absolute margin errors were 0.81 PLN/placement with published target FCR, 9.80
  with FCR estimated from observed changes in daily gain and mortality, and 10.70 with reference FCR.
  Weighted by placements these became 0.65, 7.45 and 5.84. There is no consistent advantage of estimating
  FCR over keeping it constant. Known FCR reuses the outcome. The 0.58 PLN figure above uses different inputs.
- EU check. With fixed starting-group weights and observed changes in growth and mortality, estimated
  and reported FCR were 1.765 and 1.610 in [Belgian nursery pigs](https://doi.org/10.3390/ani12172231),
  2.771 and 2.750 in [French finishers](https://doi.org/10.1186/s40813-017-0077-y) and 2.802 and 2.830
  in [German finishers](https://doi.org/10.1016/j.heliyon.2021.e06714). The Belgian direction was wrong.
  The French subset included healthy pairs. The German starting-group final weight was approximated from
  days and growth. Across seven year-to-year changes in [Irish Teagasc reports](https://teagasc.ie/wp-content/uploads/uploads/media/website/publications/2026/National-Pig-Herd-Performance-Report-2025.pdf)
  (2018–2025), FCR mean absolute error was 0.030 versus 0.049 at constant FCR. These are aggregate figures.
  In a [separate French dataset](https://doi.org/10.5281/zenodo.7788872), the median mortality reduction
  in nine paired farms was zero. Treating R1 as a farm prediction gave a mean absolute error of 1.80
  percentage points versus 1.08 assuming no change.
- Implementation. Across the 19 Polish and EU comparisons above, the direct input reproduced the specified
  FCR. For nine Polish pairs, at reference weights and prices with no programme charge, the break-even
  FCR set incremental net benefit to zero within 1e-6 PLN. For 12 Polish baselines, independent direct
  feed accounting reproduced 48 R1–R4 intervals (252 corners, no assumed programme or daily costs).
  These are arithmetic checks. The JavaScript and Python tests also compare 15,911 numeric reference values.

For the in-app example, R0 gives +1,451.65 PLN/year, +1.45 PLN per placement and a break-even FCR of
2.7988. Holding FCR at 2.800 with the other changes retained gives −121.41 PLN/year. With no benefits
the programme costs 5,000 PLN/year. At the example prices the new ranges in PLN/year are R1 +1,204,
R2 +635 to +1,204, R3 −11,771 to +14,381 and R4 −65,622 to +61,692. The R1 assumption of unchanged
herd FCR is explicit. Direct input does not improve the estimate when the final FCR is unknown.
Prospective, independent annual net benefit and causal programme effects remain unvalidated.

## How to rerun

```
node tests/test.js                                   # v1.1 tests (root app)
node v2/tests/test.js                                # v2 engine: shared vectors and hand checks
cd python && pytest                                  # Python reference (400 examples per property)
HYPOTHESIS_PROFILE=frozen pytest tests/test_properties.py
python -m rzs.vectors --check
cd .. && python validation/d4_frozen_properties.py
python validation/d1_d2_analyses.py
python evidence/collineau_s9_check.py
python evidence/fetch_open_sources.py SRC --pdfs && python evidence/verify_extraction.py SRC
```
