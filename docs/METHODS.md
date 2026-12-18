# Methods

Specification 2.4.0 (`spec/model-spec.json`). Both implementations read the same specification:
the JavaScript app (`src/model.js` for the v1.1 partial budget, `v2/src/engine.js` for the new layers) and the
Python reference (`python/rzs`). Every number in the specification has a provenance key into
`evidence/extraction.csv` or a status (assumption, convention, definition).

## 1. Partial budget (unchanged from v1.1)

Growing stage (finishing or nursery; for nursery the price is the value of a weaner divided by its weight):

```
G   = wo - wi                                  weight gained, kg
m   = mort / 100,  s = 1 - m
k   = share of feed and days used by a pig that dies                   (assumption, 0.5)
D   = G / (ADG / 1000)                         days in the stage
F_A = G * FCR * s / (s + k m)                  so that feed per pig placed = G * FCR * s (farm FCR definition)
fm  = 197 * mean(BW^0.60) / (E / 0.004184)     maintenance feed, kg/day; E = 13 MJ ME/kg (assumption)
      mean(BW^0.60) = (wo^1.6 - wi^1.6) / (1.6 (wo - wi))
margin per pig placed = s wo price - weaner - (s + k m)(F pf / 1000 + D dc) - vet
```

After the change: `ADG_B = ADG + dAdg`, `mort_B = max(0, mort - dMort)`, `D_B = G / (ADG_B/1000)`,
`F_B = max(0, F_A - (D_A - D_B) fm - dFcr G)`, `vet_B = max(0, vet - dVet)`. With the refill option the number of
pigs per year is `n_B = n (D_A + E_d) / (D_B + E_d)` (E_d empty days), otherwise `n_B = n`. Annual cost of the
change `C = n_B costPerPig + oneOff / years`. Net benefit `NB = n_B margin_B - C - n margin_A`.

The displayed final herd FCR is `(s_B + k m_B) F_B / (s_B G)`. For estimated R0, `dFcr = 0` still allows
daily gain and mortality to change this ratio. The input is an additional feed saving per kg gain.

### Final FCR and break-even in v2.4

When the user supplies a positive final FCR `t`, it replaces the additional saving. The v2 adapter solves
the preceding equation for the residual saving required by the v1.1 budget. It sets
`F_B = G t s_B / (s_B + k m_B)`. Feed charged per placement is therefore `G t s_B`, including feed
used by pigs that died. Changes in daily gain still affect days, time costs and refill. This calculation
holds weights and prices fixed between scenarios. The displayed R0 reduction is always `FCR_A − FCR_B`.

At the entered prices, let `Q = n_B s_B G pf / 1000`. The net benefit at any alternative final FCR `t'`
is `NB(t) − Q (t' − t)`. Hence the zero is `t + NB(t) / Q`. A nonpositive zero leaves no profitable
positive FCR. The result at unchanged FCR uses `t' = FCR_A` with the other changes retained.
The comparison only covers these two scenarios. The displayed net benefit per placement is `NB / n_B`
including the annual investment charge, even with refill. Values below 1e-6 PLN in absolute value
are treated as zero to suppress floating-point noise. Decisions use unrounded results.

The optional batch check divides total feed (including feed eaten by pigs that died) by `sold × G`.
Use the count sold or transferred in that batch, independently of annual placements. To check for rounding,
vary each weight by ±0.05 kg and FCR by ±0.005, then compare total feed with the range of `sold × G × FCR`.
The check never replaces the entered FCR.

The separate before/after comparison uses batch totals. Each completed batch has its own weights,
sales or transfers, feed use and animal counts. Margin per placement equals
`(sale or transfer value − cost of pigs placed − feed cost − other costs) / placed`.
Blank other costs are zero. The difference is after minus before, with no annualisation or assumed
programme effect. Changing weights, prices or other conditions can also explain the difference.

The no-improvement comparison sets `dAdg`, `dMort`, `dFcr` and `dVet` to zero. Annual net benefit is
`−(n costPerPig + oneOff / years)`. With unchanged antimicrobial use, zero days are avoided and the cost
per avoided day is undefined. This comparison leaves R0–R4 and the study reduction ranges unchanged.

The maintenance coefficient and exponent are as given by Lee et al. (2016), who attribute them to NRC (2012);
NRC (2012) itself was not opened. The lung-lesion coefficient (37 g/day per 10 % of lung) is from Thacker et al.
(2002), who give no primary citation.

## 2. Robustness ladder (finishing stage)

The effect of a herd programme on three outcomes is described by a box
`theta = (dAdg, dMort, dFcr)`: increase in ADG (g/day), reduction in finisher mortality (percentage points),
total reduction in herd FCR (kg/kg). For R1–R4, `t = FCR_A − dFcr`. Applying observed changes as additional
savings would count part of the influence of gain and mortality twice. R0 remains an independent scenario.
R1 to R4 are nested by construction. The summary describes their range at entered prices only.

| Rung | Adds | dAdg | dMort | dFcr | Identifying assumption |
|---|---|---|---|---|---|
| R0 | user point | entered | entered | implied or specified | the user supplies the scenario |
| R1 | Flemish DID point (Rojo-Gimeno et al. 2016, Table 7) | 5.9 | 1.1 | 0 | the DID estimate transfers exactly. FCR was unreported, so we assume unchanged total herd FCR. |
| R2 | MINAPIG change in medians (Collineau 2016 thesis) | 5.1 to 5.9 | 0.9 to 1.1 | 0 | effect between the two programmes |
| R3 | Flemish 95 % CI (est ± 1.96 SE); rounding of MINAPIG medians to 0.1 | −0.76 to 12.56 | 0.12 to 2.08 | −0.1 to 0.1 | sampling error of the controlled study and reporting precision |
| R4 | sharp bounds on the MINAPIG mean change from quartiles | −177.95 to 172.2 | −2.325 to 2.825 | −0.475 to 0.475 | only the marginal quartiles before and after, and the plausible range |

R4. For a variable with quartiles `q1, m, q3`, reporting precision `p` (half-unit `h = p/2`) and support
`[a, b]`, the mean is bounded by

```
lower = (a + (q1 - h) + (m - h) + (q3 - h)) / 4,     upper = ((q1 + h) + (m + h) + (q3 + h) + b) / 4,
```

attained by distributions with a quarter of the mass at the left (right) end of each quartile bin. Because only
the marginal distributions before and after are reported, the mean change is bounded by
`[lower_after - upper_before, upper_after - lower_before]` (for ADG; reversed for reductions). Supports are the
v1.1 plausibility ranges (ADG 500 to 1200 g/day, mortality 0 to 10 %, FCR 2.2 to 3.8), an assumption. Two
approximations are stated rather than corrected: sample quartiles place approximately, not exactly, a quarter of
the herds in each bin (one herd out of about 33 moves a bound by at most (b − a)/33); and the change observed in
the study herds is applied additively to the user's herd.

In the MINAPIG economic subset FCR was missing in five and ADG in four Belgian farms and both in two French farms;
the author assumed no change for them, and states that the observed growth changes might have been independent of
the measures (thesis Chapter 5). This bears on the economics, not on the medians used here.

Only the finishing stage has a ladder. For nursery pigs MINAPIG reports weaner mortality but neither ADG nor FCR,
and the Flemish DID covers finishers; for sows the Flemish farrowing-index and litter-size DIDs have an
unresolved unit (extraction rows RG16_FI_DID, RG16_LS_DID). Those stages show only R0.

## 3. Bounds on net benefit

`NB(theta)` is evaluated at the corners of the box and `L = min`, `U = max` over the corners. This is exact
because NB is monotone in each coordinate when the others are fixed:

1. NB increases linearly in the total FCR reduction with slope `Q`.
2. With other coordinates fixed, the margin is affine in survival. An additional survivor contributes
   `wo price − G t pf/1000 − (1 − k) D_B dc`, which can be negative. Capping survival at one preserves monotonicity.
3. For daily gain, `margin_B = alpha - beta D_B` with `beta = (s_B + k m_B) dc >= 0`. Without
   refill NB is increasing in dAdg. With refill `NB + C_one = n (D_A + E_d)(alpha - costPerPig - beta D_B)/(D_B + E_d)`,
   a ratio of affine functions of `D_B`, which is monotone; NB is non-decreasing in dAdg exactly when
   `alpha - costPerPig + beta E_d >= 0`.

A function monotone in each coordinate attains its extremes over a box at corners. The app withholds
ranges that include nonpositive daily gain or FCR, or mortality of at least 100%. The assumptions
allow all combinations within a box. A combination of marginal summaries need not represent an observed herd.

## 4. Decision rule

Two actions: adopt (payoff NB) or not (payoff 0). Maximum regret of adopting is `max(0, -L)`, of not adopting
`max(0, U)`. Minimax regret adopts if `L + U > 0`; `L >= 0` is reported as dominance, `U <= 0` as dominated,
`L + U = 0` as indifferent. The decision compares the two actions under the specified assumptions (Manski).

Let `F = oneOff / years`. The two cost questions differ by exactly F.

| Annual fixed cost | No loss over the whole range | Equal maximum regrets |
|---|---:|---:|
| Total limit, replacing F | `G_L = L + F` | `(G_L + G_U) / 2` |
| Additional spending after paying F | `L` | `(L + U) / 2` |

An extra fixed outlay x shifts both net bounds by −x. At the first threshold the worst result is zero.
At the second the two actions tie. Negative headroom measures the shortfall. The app displays headroom
rounded to whole PLN and computes decisions before rounding. For compatibility the engine's
`dominant_up_to` and `minimax_regret_up_to` still give total limits. Use `thresholds(L, U)` for headroom.

## 5. Price risk

Price risk is taken from data, not from an assumed distribution. Eurostat publishes annual nominal price indices
for Poland for live pigs (`apri_pi_outa`, item AM112000) and for compound feed for pigs (`apri_pi_ina`, item
AM206230). `evidence/build_price_changes.py` turns them into 30 pairs of year-on-year ratios (1996 to 2025), each
ratio taken within one index base. Each column is divided by its geometric mean over the period (1.0287 for live
pigs, 1.0454 for feed), which removes the average nominal drift and keeps the spread and the joint movement. A draw
takes one year at random and multiplies the live price and the feed price by that year's two factors. The standard
deviation of the annual log change is 0.158 for the live-pig price and 0.097 for feed, with correlation 0.63; the
symmetric ±15 % triangular factors of version 2.0.0 had a standard deviation of 0.061 and no correlation, so they
understated the price risk. Weaner price, daily costs and medicines are not varied (assumption).

There are 10 000 draws from the 32-bit mulberry32 generator seeded with 20261204, index `floor(u x 30)`;
JavaScript and Python produce the same sequence bit for bit. For the user point the tool reports the 5th, 50th and
95th percentiles of NB and the share of draws with NB < 0. For each rung it reports the 5th percentile of L, the
95th percentile of U and the share of draws in which minimax regret adopts. Percentiles use linear interpolation
between order statistics. With 30 distinct years the price distribution is discrete; this is the empirical
distribution, not a smoothed one. For a fixed effect, NB is affine in the two prices, so the mean over draws equals
NB at the mean factors (tested).

## 5a. Sensitivity of R4 to its support

R4 needs a support (the range in which every herd value lies), which the studies do not report. Instead of
treating the v1.1 plausibility ranges as known, the tool reports how the R4 decision depends on the support: the
support is widened from the hull of the reported quartiles by `c` times the larger interquartile range (before or
after), clipped at physical limits (ADG and FCR above 0, mortality 0 to 100 %). It reports the decision at `c = 0`,
the smallest `c` on a 0.01 grid up to 10 at which the decision changes, and the decisions at the Tukey fences
`c = 1.5` and `c = 3`. For the v2.4 example herd the R4 decision changes at `c = 0.02`, so R4 by itself supports neither
adoption nor rejection.

## 6. Antimicrobial use

Treatment days of a row are counted (treated animals times days) or derived from the amount of active substance:
`DDD count = mg / (DDDvet x standard weight)`, with standard weights 2, 7, 35, 60 and 220 kg for suckling
piglets, weaners, finishers, gilts and sows (Raasch et al. 2020). DDDvet values for pigs are the 115 rows of the EMA
table (EMA/224954/2016, 28 April 2016, pages 4 to 12), by substance and route (oral except premix, premix,
parenteral). As the EMA document prescribes, premixes of a substance without a premix value use the oral value, and
combination products use the rows marked with a suffix (for example `Lincomycin_spec`, `Sulfadiazine_TMP`).
Amoxicillin with clavulanic acid uses the amoxicillin rows, which EMA states include that combination. Three
long-acting macrolides have no assigned value and cannot be entered by mass. A DDDvet entered by the user takes
precedence. EMA stresses that DDDvet is a technical unit for reporting and not a recommended or prescribed dose.

Treatment incidence of a group is `TI = 100 x treatment days / (average animals x days in the period)`. The lifetime
indicator is the mean of the group TIs weighted by the days a pig spends in each group, `sum(TI_c d_c) / sum(d_c)`;
it is labelled as such because the EFFORT TI200 computation (Sarrazin et al. 2019) was not reproduced. The tool
reports the share of group treatment and the share of AMEG category B. AMEG categories come from the categorisation
EMA/CVMP/CHMP/682198/2017-Rev1 (9 September 2025): the class of each substance follows Table 1, and every one of the
52 substances offered is listed in Annex 2, Table A2 (`evidence/ameg_categories.csv`, checked by
`evidence/build_ema_tables.py`). Amoxicillin alone is category D, with clavulanic acid C; spectinomycin is D,
the other aminoglycosides including paromomycin C. A category entered by the user takes precedence. Reference values
(EFFORT medians and percentiles; MINAPIG TI200d medians and quartiles) are shown with their definitions; they use
different doses, periods and treatment scope and are only indicative. Each source denominator is stored
in `per`. The display multiplies all location and spread measures by `100 / per`.

The app summarises recorded animal-days and standardised DDDvet equivalents separately. A defined dose
can differ from what an animal actually received (EMA/224954/2016, p. 2). Enter each treatment once.
For mixed records, call the low-level `herd_amu` or `herdAmu` once per method to reproduce the app.
An incomplete treatment row blocks the summary and automatic transfer until it is corrected or removed.

Within one method let T denote total use, B known category B use and M use with no valid AMEG category.
The share of B lies in `[B/T, (B+M)/T]`. The endpoints classify none or all of M as B. These are bounds
from missing labels, without any sampling model. A point is available when M = 0 and T > 0. With no use,
the share and its bounds are undefined.

## 7. Cost per avoided treatment day (programme level)

Avoided treatment days per year = herd treatment days per year times `r`, with `r` in `[r_lo, r_hi]`. The default
is the hull of the relative reductions reported by the herd programmes (Flemish 52 %, MINAPIG 47 %, Belgian RWA
61, 38 and 23 % by group, Dutch high users 13 and 17 %): 13 % to 61 %. The Dutch veterinarian-targeted programme
(25 and 49 %) is a sensitivity case and does not change the hull. This positive range is conditional.
In MINAPIG 17 of 67 herds increased use. The stage-specific medians below come from the paired before/after
analysis in [Raasch et al. (2020), Table 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC7050127/#Tab3).
They illustrate heterogeneity and do not change the defaults or estimate a causal effect.

| Stage | Median TI before and after per 100 animal-days, harmonised DDDA | Wilcoxon signed-rank test, 67 herds |
|---|---|---|
| Finishing | 0.80 → 0.77 | p = 0.89 |
| Nursery | 56.80 → 26.12 | p < 0.001 |

Automatic transfer sums `365 × use / observation days` over recorded groups, assuming each period is
representative of the year. It keeps full precision and updates until the user edits the total. For mg
records the denominator is a DDDvet equivalent. The cost refers to the prevention programme. Check that
the recorded groups match the economic scope and that the assumed reduction applies to this unit.

For the selected rung evaluate `C = n_B × costPerPig + F` at both ADG endpoints. Only ADG affects throughput,
monotonically for positive growth. With no refill these costs coincide. Divide the resulting cost interval
and the net cost interval `[−U, −L]` separately by the avoided-use interval, taking the extrema of all four
endpoint ratios. This allows all combinations of production effects and reductions in use. A negative net
cost is a saving. Reductions must be ordered and cannot exceed 100 %. If the lower avoided use is zero
or negative the app withholds both ratios. No single-measure effects are inferred.

## 8. What the tool does not claim

The [Polish accounting check](../VALIDATION.md#polish-batch-check) leaves predictive accuracy for annual
programme returns untested. The tool does not estimate causal effects of single measures or establish that
the 2010–2015 results from Belgium, France, Germany and Sweden transfer to Polish herds. Some participating
herds used therapeutic zinc oxide, which is no longer permitted. The tool does not audit antimicrobial use,
advise on doses (DDDvet is a technical unit) or predict a herd's gain. One reviewer assessed the literature.

## References

- Collineau L. 2016. Quantify, explain and reduce antimicrobial usage in pig production in Europe. PhD thesis, Oniris, Nantes.
- Collineau L, et al. 2017. Prev Vet Med 144:167–178. doi:10.1016/j.prevetmed.2017.05.023
- Lee SA, Kong C, Adeola O, Kim BG. 2016. Asian-Australas J Anim Sci 29:1756–1760. doi:10.5713/ajas.16.0420
- Manski CF. 2007. Identification for Prediction and Decision. Harvard University Press. doi:10.4159/9780674033665 (metadata checked; the book was not opened, it is cited for the general rule only)
- Postma M, et al. 2017. Zoonoses Public Health 64:63–74. doi:10.1111/zph.12283
- Raasch S, et al. 2020. Porcine Health Manag 6:6. doi:10.1186/s40813-020-0145-6
- Rojo-Gimeno C, et al. 2016. Prev Vet Med 129:74–87. doi:10.1016/j.prevetmed.2016.05.001
- Sarrazin S, et al. 2019. J Antimicrob Chemother 74:807–816. doi:10.1093/jac/dky503
- Thacker EL, Thacker BJ, Clark LK. 2002. Mycoplasmal pneumonia of swine. Michigan State University Extension Bulletin E-1125.
- Other programme sources: Bernaerdt et al. 2022 (doi:10.3390/ani12101224), Prinsen et al. 2024 (doi:10.3389/fvets.2024.1422756), Wayop et al. 2024 (doi:10.1038/s41598-024-81155-x).
