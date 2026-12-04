# DESIGN: research version of Rachunek zdrowia stada (Phase 0 state and Phase 1 audit)

Status: approved on 4 December 2026 with decisions recorded in section 10.4 (C2-centred claim, C3 at programme level;
public data only; no author contact; single reviewer; v2 at a separate address; v1.1 texts corrected).
Phase 2 is implemented on branch `v2-and-v1.1.1`; results are in `VALIDATION.md`. The text below is the
design as approved and is kept unchanged except for file paths. Two later refinements: the ladder order
(docs/METHODS.md, section 2) and the reporting-precision widening of R3 and R4.
Date of all Phase 1 searches and look-ups: 4 December 2026.

Conventions. "Verified" means opened in a primary source or recomputed here. Anything not traced to an
opened source is marked NIEZWERYFIKOWANE. Polish points are from the official list of 5 January 2024
(see Section 6).

---

## 0. Novelty claim (three sentences)

The research version couples a standardised herd-level antimicrobial-use indicator (treatment incidence
per 100 animal-days with the EMA DDDvet and DCDvet units, by age category and AMEG category) with a partial
budget in which the effect of a stewardship programme is not typed in by the user but bounded by the
published multi-herd evidence. Because that evidence reduces to two independent intervention datasets
reported mostly as medians and quartiles, the tool reports partial-identification bounds and a
minimax-regret recommendation next to Monte Carlo price risk, instead of a single pooled effect. In
PubMed, Zenodo, GitHub and web searches on 4 December 2026 (Scopus and CAB Abstracts not searched) no
tool or study was found that applies partial identification or minimax regret to antimicrobial
stewardship investments in livestock; robust decision methods have so far been applied in animal health
to disease detection in herds (Troffaes and Gosling).

---

## 1. Phase 0: state of v1.1

### 1.1 Verified by running

| Check | Result |
|---|---|
| Commit on `main` | `e3c6524` by Maciej Kochanowski <maciej.kochanowski@piwet.pulawy.pl>, 3 Dec 2026, "Rachunek zdrowia stada 1.1: lochy, odchów warchlaków, tucz" |
| Files | `src/model.js` (108 lines), `src/app.js` (940), `src/index.src.html` (386), `tests/test.js` (102), `build.py` (10), `index.html` (1434), README, LICENSE (MIT) |
| `node tests/test.js` (Node 22.23.5) | exit 0, "wszystkie testy OK"; 14 hand-computed test groups |
| Printed example values | +10 g ADG = 1646 zł/yr; −0.05 FCR = 5097; −1 pp mortality = 4121; −1 zł medicines = 1000; sow margin 156 zł/sow; nursery margin 12.27 zł/piglet; example change net 1452 zł/yr, break-even fraction of effect 77 %, half effect −1773 zł |
| `python build.py` (Python 3.13.18) | `index.html` 90 548 characters |
| Reproducibility of `index.html` | SHA-256 before and after rebuild identical: `047d1214a5c2deccd6ddad87c6a50127990e0e1c48a5e99d04434fed43517c59`; `cmp` reports no difference |

### 1.2 Model equations as implemented (`src/model.js`)

Growing stages (finishing and nursery use the same function; for nursery `price = exitValue / wo`):

```
G      = wo − wi                       weight gained, kg
m      = mort/100,  s = 1 − m
k      = share of feed and days used by a pig that dies (default 0.5)
D      = G / (ADG/1000)                days in stage
F_A    = G × FCR × s / (s + k m)       feed per "load unit"; total feed per pig placed = (s + k m) F_A = G × FCR × s
fm     = 197 × avg(BW^0.60) / (E / 0.004184),  avg(BW^0.60) = (wo^1.6 − wi^1.6) / (1.6 (wo − wi)),  E = 13 MJ ME/kg
Per pig placed:
  revenue = s × wo × price
  cost    = weaner + (s + k m) F × feedPrice/1000 + (s + k m) D × dayCost + vet
  margin  = revenue − cost;   annual = n × margin
Scenario B:
  ADG_B = ADG + ΔADG;  mort_B = max(0, mort − Δmort);  D_B = G / (ADG_B/1000)
  F_B   = max(0, F_A − (D_A − D_B) × fm − ΔFCR × G)
  vet_B = max(0, vet − Δvet)
  n_B   = n (D_A + E_days)/(D_B + E_days) if "refill" is ticked, else n
  change cost = n_B × costPerPig + oneOff/years
  net   = n_B × margin_B − change cost − n × margin_A
  reported FCR_B = (s_B + k m_B) F_B / (s_B G)
```

Sows (`runSow`): weaned per sow per year `w = lb × lsy × (1 − mort/100)`; revenue `w × value`; cost
`w × cPig + feedKg × feedPrice/1000 + vet + other`; change cost `n × costPerUnit + oneOff/years`; net as above.

Break-even (`breakEven`): 60 bisection steps on (0, hi] for the smallest x with net(x) ≥ 0; `null` if net(hi) < 0.
App adds: break-even fraction of the entered effect, 50 % effect, live price −10 %, feed price +10 %.

Lung lesions (app): ΔADG = 3.7 g/day × (lesion % today − lesion % target).

Signal (`signal`): treated = Σ animals × days; at risk = n × days; % = 100 × treated / at risk;
group share; animal-days by reason and by week of start. This is not a dose-based indicator: it counts days
under treatment, has no product, dose or AMEG level, and equals a DDD-based TI only if every treated day is
exactly one defined daily dose.

### 1.3 Default parameters and their sources

| Parameter | v1.1 value | Source given | Status |
|---|---|---|---|
| Feed and days used by a pig that dies | 50 % | none | NIEZWERYFIKOWANE (modelling assumption) |
| Maintenance ME | 197 kcal ME per kg BW^0.60 per day | NRC 2012, link to Lee et al. 2016 | coefficient and exponent confirmed in Lee et al. 2016 (Asian-Australas J Anim Sci 29:1756–1760), which attributes them to NRC 2012; NRC 2012 itself not opened |
| Feed energy | 13 MJ ME/kg | none | NIEZWERYFIKOWANE |
| Lung lesions | 3.7 g/day per 1 % lung (37 g per 10 %) | README: Straw et al. 1989; app links MSU bulletin | number confirmed in MSU Extension Bulletin E-1125 (Thacker, Thacker and Clark, 2002) which gives no citation; the Straw et al. 1989 abstract (JAVMA 195:1702–1706) contains no number: attribution NIEZWERYFIKOWANE |
| Empty days between batches | 7 (blank form), 5 (nursery example) | none | assumption |
| Amortisation of one-off cost | 5 years | none | assumption |
| Robustness scenarios | 50 % effect; price −10 %; feed +10 % | none | design choice |
| Plausibility warnings | e.g. finishing ADG 500–1200 g/day | none | heuristic, NIEZWERYFIKOWANE |
| Biocheck.UGent reference | external 72 %, internal 59 % ("2020") | none | NIEZWERYFIKOWANE; the Biocheck worldwide page today shows pigs indoor external 74 %, internal 69 %, total 71 %, 3379 checklists, no date, "recalculated averages from the previous version" |
| Evidence button, finishing | ADG +5.9 g/day, mortality −0.6 | Postma et al. 2017 | values confirmed in the abstract; production stage of the ADG and whether −0.6 is percentage points NIEZWERYFIKOWANE (full text paywalled) |
| Evidence text, sows | +1.1 weaned per sow per year; AMU −52 % (birth to slaughter), −32 % (breeding) | Postma et al. 2017 | confirmed (abstract) |
| Evidence text, nursery | weaner TI −54 % in 68 farms | Raasch et al. 2020 | confirmed (full text) |
| Signal comparator | 25 % of lifespan treated before, 16 % after | Raasch et al. 2020 | confirmed: TI200d 247.3 → 160.2 per 1000 pig-days |
| Collineau text | 70 farms, ADG, FCR, mortality not significantly changed | Collineau et al. 2017 | confirmed (abstract) |
| Example herd data | e.g. 4.80 zł/kg live, feed 1150 zł/t, weaner 200 zł | labelled "not market quotes" | unsourced. Feed 1150 zł/t is 35 % below Eurostat 2024 Poland complete feed for fattening pigs in bulk (175.97 PLN per 100 kg). Eurostat 2024 Poland piglets: 1145.59 PLN per 100 kg live weight |

### 1.4 Discrepancies between README, code and app text

1. No contradiction found between the README equations and the code (feed definition, half feed and days for
   dead pigs, NRC maintenance, 13 MJ, sow equation).
2. README attributes the lung coefficient to Straw et al. 1989; the linked source does not cite Straw (see 1.3).
3. README does not document the "refill" throughput mode, the default empty period, the 5-year amortisation,
   the exact robustness scenarios or the plausibility ranges.
4. README source list lacks Lee et al. 2016 and Thacker et al. 2002, and gives Collineau et al. 2017 without volume or DOI.
5. App text (not README): the Biocheck averages are unsourced and differ from the current website (1.3).
6. App text: Raasch et al. 2020 is paraphrased as "bez pogorszenia zdrowia zwierząt". This matches the authors'
   conclusion, but the paper reports increased treatment frequency scores for central nervous disorders in
   suckling pigs and gastrointestinal disorders in fattening and breeding pigs; 18 of the 68 herds used
   therapeutic zinc oxide, which is no longer permitted in the EU (Section 3.6).

These are proposals for v1.1 text corrections only after approval; v1.1 is not changed.

---

## 2. Phase 1A: competitor table

| Name | Year | Species | AMU metric | Economics | Uncertainty | Validation data | Open source | Link |
|---|---|---|---|---|---|---|---|---|
| Rachunek zdrowia stada v1.1 | 2026 | pigs | animal-days treated / animal-days at risk | partial budget, effects typed by user | 50 % effect, ±10 % prices | none | yes (MIT) | github.com/maciejkochanowski/rachunek-zdrowia-stada |
| ABcheck (Ghent University) | 2011 | pigs, poultry | quantification and benchmarking of farm AMU; used to quantify the 227 MINAPIG farms | no | no | not applicable | no public source found | sciencedaily.com/releases/2011/05/110531121203.htm |
| Biocheck.UGent | in studies since 2013 | pigs and other species | none (biosecurity score) | no | no | association studies with AMU (Laanen 2013; Postma 2016) | no public source found | biocheckgent.com |
| ILRI FarmUSE, pigs | 2025 (poultry 2024) | pigs; poultry | structured documentation of farm AMU, indicator NIEZWERYFIKOWANE | not stated | not stated | NIEZWERYFIKOWANE | open-access tools (poultry version CC BY 4.0) | ilri.org/knowledge/publications/farmuse-assessment-antimicrobial-use-pig-farms |
| VetStat (DK) | one of the two oldest farm-level systems | all food species | dose-based, prescription records | no | no | national prescriptions | no | Sanders et al. 2020 |
| SDa and sector quality systems (NL) | nationwide data from 2011 (Bos et al. 2013) | pigs, veal, broilers, dairy | defined-daily-dose benchmarking of farms and veterinarians | no | no | full coverage | no | Sanders et al. 2020; doi:10.1371/journal.pone.0077525 |
| VetCAb(-S) (DE) | sample survey, pilot for the national HIT module | pigs, dairy and beef cattle, calves, broilers | indicator not extracted: NIEZWERYFIKOWANE | no | no | survey farms (farmer and veterinarian data) | no | Sanders et al. 2020 |
| Other farm-level systems | 38 active systems in 16 countries, March 2020; none in Poland | various | mostly dose-based | no | no | various | no | doi:10.3389/fvets.2020.00540 |
| EFFORT AMU study (Sarrazin et al.) | 2019 | pigs, 180 farms, 9 countries incl. Poland (countries anonymised) | TI200 with DDDvet, UDDvet, DCDvet, UCDvet | no | distributions (median, P10–P90) | group-treatment vs purchase data | not software | doi:10.1093/jac/dky503 |
| Rojo-Gimeno et al. (Pigs2win model) | 2016 | farrow-to-finish pigs, Flanders | antimicrobial costs; TI from the same programme | input–output model, enterprise profit | price volatility, 1000 iterations | none external | no (Excel) | doi:10.1016/j.prevetmed.2016.05.001 |
| Collineau et al. + PhD thesis | 2017 / 2016 | farrow-to-finish, BE FR DE SE | TI birth to slaughter; antimicrobial expenditure | margin over feed cost, net farm profit (Pigs2win) | @Risk, Latin hypercube, 1000 iterations on prices | none external; per-herd results in thesis | no | doi:10.1016/j.prevetmed.2017.05.023 |
| Shrestha et al. (FEPM) | 2024 | farrow-to-finish, UK | scenario % reduction of in-feed AMU | farm gross margin, static | ±5/10/15 % price sensitivity | none; e-MB data restricted | no | doi:10.3389/fvets.2024.1381499 |
| Boeters et al. | 2026 | finishing pigs, M. hyopneumoniae | AMU from simulated treatments | margin over feed and intervention cost, labour, environment | stochastic individual-based, sensitivity | NIEZWERYFIKOWANE | NIEZWERYFIKOWANE | doi:10.1016/j.prevetmed.2026.107017 |
| Ferchiou et al. (DairyHealthSim, MACC) | 2023 | dairy cows, mastitis | ALEA | marginal abatement cost curve, mean–variance optimisation | stochastic simulation | NIEZWERYFIKOWANE | no (DHS©) | doi:10.3390/vetsci10020092 |
| Mallioris et al. | 2022 | broilers, 181 farms, 9 countries incl. Poland | EFFORT AMU data (indicator NIEZWERYFIKOWANE) | cost-effectiveness of recommended biosecurity measures | mixed-effects random forest (no decision-theoretic treatment) | EFFORT data | no (data on request) | doi:10.1017/S0950268822001960 |
| AHHME (Emes et al.) | 2023 | generic food-animal Markov model | not a standardised farm AMU metric | One Health cost-effectiveness | willingness to pay, discounting | none | yes (R, github.com/Trescovia/AHHME) | doi:10.1016/j.onehlt.2023.100629 |
| Troffaes and Gosling | 2011 | herd testing for exotic disease | none | testing vs termination cost | info-gap, Γ-minimax, maximality | none | not applicable | arxiv.org/abs/1112.1868 |
| Sucena Afonso et al. (scoping review) | 2024 | livestock, aquaculture | heterogeneous | inputs for cost-effectiveness | none | 203 articles | not applicable | doi:10.1093/jac/dkad350 |
| Suprani et al. (BIOSECURE systematic review) and BIOSECURE project | 2026; project 2023– | pigs; livestock | not applicable | economics of biosecurity, 586 publications 1995–2023; project to assess farm-level socio-economic impact | not applicable | not applicable | not applicable | doi:10.5281/zenodo.19480496; cordis.europa.eu/project/id/101083923 |

What no competitor combines: a standardised farm AMU indicator, a pig partial budget, and a decision rule that
uses only what the published evidence identifies. The closest economic analyses (Rojo-Gimeno 2016, Collineau 2017)
treat the observed technical change as known and model price risk only.

---

## 3. Phase 1B: evidence base (feasibility, not the full review)

### 3.1 Searches done (4 December 2026)

PubMed (E-utilities), main query, 147 records:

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

Supplementary PubMed queries: systematic and scoping reviews of AMU interventions (42 records), "marginal abatement"
with antimicrobial or livestock terms (13), value of information in animal health (14), Poland and pig AMU (2),
coaching and intervention studies (17). GitHub and Zenodo APIs for tools. Europe PMC was not reachable from the
workspace; Scopus and CAB Abstracts were not available. Full-text screening was done only for open-access papers.

### 3.2 The 27 studies of the 2023 scoping review (Dhaka et al., doi:10.3390/antibiotics12050893)

Opened in full. 14 studies are on pigs and 2 on pigs and poultry; 19 are cross-sectional, 7 longitudinal
(4 with intervention), 1 case-control; search ended 2 January 2023. Of the 16 pig studies, about 8 to 10 report AMU
together with some production or economic variable (the count depends on whether production variables used only as
covariates are counted), and only 2 report a herd-level intervention with production
outcomes (Postma 2017, Rojo-Gimeno 2016, both from the same Flemish programme). Collineau 2017 (the largest
multi-country intervention with economics) is not among the 27.

### 3.3 Feasibility table: pig herd-level studies with AMU and at least one production or economic outcome

RoB is provisional (ROBINS-I to be applied in Phase 2). "Opened" says what was read.

| Study | Design | Herds | Country | Intervention | AMU metric | Outcomes (AMU, ADG, FCR, mortality, weaned/sow/yr, costs) | Dispersion | RoB | Per-herd data, DAS | Opened |
|---|---|---|---|---|---|---|---|---|---|---|
| Postma 2017 ZPH 64:63 | uncontrolled before–after, about 8 months | 61 | BE | herd-specific plan | TI | AMU −52 % / −32 %; ADG +5.9 g/d; finisher mortality −0.6; weaned/sow/yr +1.1; FCR, costs not seen | not seen | serious | paywalled; ask Postma, Dewulf | abstract |
| Rojo-Gimeno 2016 PVM 129:74 | propensity-matched difference in differences | 48 treated, 69 FADN controls | BE | same programme as Postma 2017 | antimicrobial cost | ADWG DID +5.9 (SE 3.4) g/d; finisher mortality DID −1.1 (SE 0.5) pp; farrowing index, litter size; costs +3.96 (biosecurity), 0.00 (vaccines), −7.68 (antimicrobials) €/sow/yr; enterprise profit +2.67 €/finisher/yr | mean (SD), SE, simulation CI | moderate | 11 virtual farms in Table 3; raw data not public; ask Wauters, Rojo-Gimeno | accepted manuscript |
| Collineau 2017 PVM 144:167, thesis 2016 | uncontrolled before–after, 12 vs 12 months | 70 (68); economics 33 (BE 14, FR 19) | BE FR DE SE | herd-specific | TI birth to slaughter; expenditure | AMU −47.0 % (TI), −30.5 % (expenditure); ADG 761.9 → 767.0, FCR 2.7 → 2.7, mortality n.s.; weaned/sow/yr 27.2 → 27.4 (p = 0.008); net farm profit per herd | median (Q25–Q75); per-herd economics (thesis Appendix S9) | serious | thesis public; article paywalled; ask Collineau, Belloc | abstract, thesis |
| Raasch 2020 PHM 6:6 | same herds as Collineau | 68 (67 for AMU) | BE FR DE SE | same | TI by age, class, route | AMU only (TI200d −35 %, weaners −54 %); disease scores | median (Q25; Q75) | serious | on request; 2 additional files | full text |
| Bernaerdt 2022 Animals 12:1224 | before–after with coaching | 28 | BE | raised-without-antibiotics coaching | TI with Belgian DDDA (DDDAbel) | AMU −61 / −38 / −23 % (non-RWA suckling, fattening, sows); sow performance only cross-sectional (RWA vs non-RWA) | mean ± SD | serious | on request | full text |
| Prinsen 2024 FVS 11:1422756 | 2-year intervention, no control | 45 high users | NL | coaching plus management | DDDA/Y | AMU only (−13 % weaners, −17 % fatteners) | CI | serious | repository doi:10.24416/UU01-RF2V6X (access terms NIEZWERYFIKOWANE) | full text |
| Wayop 2024 Sci Rep 14:29694 | stepped-wedge cluster (veterinarians) | 125 farms, 33 veterinarians | NL | guideline adherence programme | farm-level AMU | AMU only (−25 %, −49 %) | CI | moderate | partly in supplements | abstract |
| Musse 2023 PVM 217:105973 | before–after, single measure | 28 weaner, 41 finisher sites | DK | Lawsonia vaccination | kg active/kg produced; WADD/100/day | AMU −38.8 % / −33.3 %; ADG +45.6 g/d (finishers); FCR −0.12 / −0.08 FU/kg; weaner mortality RR 0.912 | p-values; dispersion NIEZWERYFIKOWANE | serious; industry co-authors | not checked | abstract |
| Vangroenweghe 2025 Antibiotics 14:547 | before–after, one farm | 1 | BE | coaching plus E. coli F4F18 vaccine | TI100 | TI100 32.8 → 20.6 (n.s.); mortality 5.7 → 2.0 %; ADG 366 → 392 g/d; ROI 2.72 per piglet | mean ± SD | critical (n = 1, sponsor) | unavailable (privacy) | full text |
| Arsenakis 2018 Vet Rec 182:744 | batch comparison in one herd | 1 | BE | autogenous S. hyicus vaccine | mg, UDD/ADD | AMU, morbidity, mortality | not seen | critical | not checked | abstract |
| Do 2026 Microb Drug Resist 32:488 | before–after | 5 | KR | stewardship model | prescription counts | AMU, resistance | mean ± SD | serious | not checked | abstract |
| Echtermann 2020 Vet Rec Open 7:e000389 | programme cohort | 291 | CH | Suissano | nDCDch | AMU only (−23 %) | ranges | serious | on request | abstract |
| Teixeira Costa 2023 Animals 13:2270 | before–after | 19 | FR | PRRSV-1 stabilisation | mg/PCU, ALEA | AMU only | SD | serious | "did not report any data" | abstract |
| McKenzie 2019 Aust Vet J 97:233 | case series, questionnaire | 4 | AU | change management | not quantified | qualitative | none | critical | none | abstract |

Observational studies (associations only, usable for priors and benchmarks, not for intervention effects):
Laanen 2013 (95 herds, BE), Postma 2016 (227, BE FR DE SE), Collineau 2017 Vet Rec (227; 44 "top farms"),
Raasch 2018 (60, DE), Lopes 2019 (157 Danish sow herds, additive Bayesian network), Kruse 2019 (Danish finisher
register 2011–2014), Kruse 2020 (160 Danish sow herds), van der Fels-Klerx 2011 (over 300 farm-years, NL 2004–2007),
Stygar 2020 (FI), Isomura 2018 (38, JP), Trevisi 2022 (IT, data owned by a company), Romeo 2023 (IT),
van Asseldonk 2026 (Norwegian FADN, confidential). Within-farm trials (pen or batch as unit: Diana 2019, Faccin 2020,
Nielsen 2022, Jensen 2022) are excluded from herd-level synthesis.

### 3.4 Can the studies be pooled? (verdict per outcome)

Independent datasets of multi-measure herd programmes: Flemish programme (Postma 2017 and Rojo-Gimeno 2016 are
treated as one dataset; same programme, same group, and the same ADG figure of 5.9 g/day; independence
NIEZWERYFIKOWANE), MINAPIG (Collineau 2017 and Raasch 2020), Belgian RWA (Bernaerdt 2022), Dutch high users
(Prinsen 2024); Wayop 2024 targets veterinarians and is a sensitivity case. Possible overlap of Belgian MINAPIG
farms with the Flemish programme: NIEZWERYFIKOWANE.

| Outcome | Independent datasets | k | Verdict |
|---|---|---|---|
| Relative change in AMU | Flemish, MINAPIG, RWA, Dutch high users (+ Wayop) | 4 (5) | random-effects meta-analysis permitted by the k ≥ 3 rule, but metrics differ (national DDDA vs harmonised DDDA vs DDDA/Y) and dispersion is mostly median and quartiles; synthesis on the log ratio with bounds and a prediction interval, heterogeneity reported, no pooled mean alone |
| ADG | Flemish, MINAPIG | 2 | fewer than 3: no meta-analysis |
| FCR | MINAPIG (Flemish not seen) | 1–2 | no meta-analysis |
| Finisher mortality | Flemish, MINAPIG | 2 | no meta-analysis |
| Weaned per sow per year | Flemish, MINAPIG | 2 | no meta-analysis |
| Net economic effect | Flemish (11 virtual farms), MINAPIG (33 farms, per herd) | 2 | no meta-analysis; MINAPIG per-herd distribution plus bounds |
| Single-measure vaccinations | Lawsonia, E. coli, autogenous, PRRSV each once | 1 each | no meta-analysis |

### 3.5 Data availability and authors who could be asked

- Collineau, Belloc, Krebs (MINAPIG economics): per-herd technical changes behind thesis Appendix S9 and S8.
- Postma, Dewulf (Ghent): Flemish programme per herd (AMU and production); Bernaerdt (RWA).
- Rojo-Gimeno, Wauters (ILVO): Pigs2win inputs and outputs per virtual farm.
- Raasch, grosse Beilage (Hannover): MINAPIG AMU per herd and age category.
- Prinsen, Dohmen (Utrecht): Yoda dataset doi:10.24416/UU01-RF2V6X.
- Musse, Houe (Copenhagen): Lawsonia before–after per site.
- EFFORT consortium (Sarrazin, Dewulf): country-level TI, in particular the anonymised Polish farms. Wasyl D.,
  Krasucka D., Biernacki B. and Szumiło J. are listed as EFFORT collaborators (Mallioris 2022); their PIWet
  affiliation and access to the Polish farm data are NIEZWERYFIKOWANE.

### 3.6 Inconvenient findings that shape the design

1. MINAPIG per-herd economics (thesis Appendix S9, recomputed with `evidence/collineau_s9_check.py`): median change in
   net farm profit +4.46 €/sow/yr (deterministic), but 15 of 33 farms were negative and 10 lost more than
   25 €/sow/yr; mean 24.75, SD 77.9, range −116.83 to +192.87. The published conclusion that costs "should not be
   perceived as a barrier" is a statement about the median; for a single herd the decision is close to indifference
   with large heterogeneity. This is the reason for C2.
2. The per-herd table reproduces the thesis summary exactly (identity residual ≤ 0.01 €; quartiles −32.54 and 80.50
   deterministic, −31.12 and 74.45 stochastic). The stochastic Q25 printed in the PubMed abstract of Collineau 2017,
   −32.55, does not match the per-herd table; −32.55 is the stochastic value of farm F5. The article body was not
   opened. The thesis table is the reproduction target.
3. Measure-specific effects are not identified by this evidence: Collineau 2017 found no association between AMU
   reduction and type or number of measures, and Raasch 2020 states the reduction cannot be extrapolated to
   individual measures. 17 of 67 MINAPIG herds increased AMU.
4. 18 of 68 MINAPIG herds used therapeutic zinc oxide (11 Belgian herds at 2500 ppm, 7 German at 150 ppm); Raasch 2020
   notes that EMA decided to end the therapeutic use of zinc oxide in feed by 2022 at the latest. Transport of these effects to Polish herds in 2026 is
   not established.
5. AMU indicators are not comparable across studies: MINAPIG median TI200d 247.3 per 1000 (24.7 % of lifespan, all
   treatments), EFFORT median TI200 DDDvet 9.2 per 100 (group treatments only; P10–P90 0.0–46.6). The v1.1 comparison
   with 25 % and 16 % is therefore only indicative, as the app already says.
6. No Polish farm-level AMU system was among the 38 systems listed in 2020; Polish EFFORT farms exist but are
   anonymised. Poland collects use data for ESUAvet through software developed at PIWet-PIB (Section 4, C1).

---

## 4. Phase 1C: candidate contributions tested

| Candidate | Verdict | Evidence |
|---|---|---|
| C1 Standardised AMU module (TI per 100 animal-days with DDDvet and DCDvet, by age category, AMEG B share, group vs individual) | survives as infrastructure, not as the novelty | ABcheck quantifies farm AMU since 2011; 38 national systems; AACTING recommends treatment days per 100 days; EFFORT already uses DDDvet and DCDvet. Value here: open implementation, Polish product dictionary, link to economics |
| C2 Economics under uncertainty: Monte Carlo on prices and effects, partial-identification bounds, minimax regret | survives; core contribution | Monte Carlo on prices exists (Rojo-Gimeno 2016, Collineau 2017), so it is not new by itself. No application of partial identification or minimax regret to AMU stewardship economics found. The evidence form (2 datasets, medians and quartiles) is exactly the setting in which point-identified pooling is not justified |
| C3 Net cost per avoided treatment day; herd-level MAC curve | survives only at programme level | the only MAC curve for antimicrobials found is Ferchiou 2023 (dairy, simulation). Measure-level marginal effects are not identified (3.6.3), so an evidence-based measure-level MAC curve cannot be built; a user-entered curve would carry no scientific claim. Per-herd TI change is not public for the MINAPIG economic subset, so the cost per avoided TI day is available as bounds, not per herd |
| C4 Effect library with provenance; random-effects MA only with k ≥ 3 | survives in reduced form | k ≥ 3 only for relative AMU change; production and economic outcomes have k = 2 |

Product dictionary for veterinary medicines registered in Poland (C1):

1. PIWet-PIB, Dział Kontroli Produktów Leczniczych Weterynaryjnych: electronic database of veterinary medicinal
   products built for the national ESUAvet use-data collection (development from January 2023, deployment and
   agreement with GIW in August 2023, data collection October to December 2023), sourced from the official list of
   authorised products and the Rejestr Produktów Leczniczych, administered at PIWet-PIB (presentation of
   dr Ilona Materek, 27 March 2026). Best source; access requires an internal agreement. Whether it holds ATCvet
   codes, strengths and pack sizes: NIEZWERYFIKOWANE.
2. Rejestr Produktów Leczniczych, public search at rejestrymedyczne.ezdrowie.gov.pl (URPL); the register holds
   ATCvet code, withdrawal periods and target species (Dz.U. 2019 poz. 744). Dosing per species is in the SPC text,
   not in structured fields (NIEZWERYFIKOWANE for bulk export).
3. Union Product Database: public interface is the Veterinary Medicines information website; the API is restricted to
   the Commission, national authorities and marketing authorisation holders.
4. EMA DDDvet and DCDvet for pigs, EMA/224954/2016 (28 April 2016), at substance and route level.
5. AMEG categories, EMA/CVMP/CHMP/682198/2017; Category B = quinolones, 3rd and 4th generation cephalosporins,
   polymyxins (EMA press release EMA/688114/2020).

Surviving package: C2 as the claim, with C1 and reduced C4 as the evidence and indicator layer, and C3 at programme
level as an output of C2.

---

## 5. Phase 1D: frozen validation plan (criteria fixed before any run)

Rules. Criteria below are frozen by approval of this document. A test with an unresolved input ambiguity is reported
as INCONCLUSIVE, not tuned. Failures are reported as failures. No test uses farm data of our own.

**D1 Reproduction of published economics**

- D1a-0 Data integrity (already run as a feasibility check, not a model test): thesis Appendix S9 identity
  ΔNFP = ΔMOFC − ΔAM − direct cost holds within 0.01 € for all 33 farms; quartiles recomputed from per-herd values
  equal the thesis summary. Result: PASS for the thesis; mismatch with the abstract recorded (3.6.2).
- D1a-1 Collineau, model reproduction (not run). Inputs: reference farms (thesis Appendix S6), mean Δ of fitted
  distributions (Appendix S8, Tables 21 and 22), deterministic prices (Table 10). Target: mean of per-herd ΔMOFC
  (deterministic) from Appendix S9: Belgium 35.08 €/sow/yr (n = 14), France 22.24 €/sow/yr (n = 19).
  PASS if, for both countries, |model − target| ≤ max(10 €/sow/yr, 25 % of |target|).
  INCONCLUSIVE if the units of Table 22 (France appears to use %, Belgium absolute units) cannot be resolved from the
  thesis, or if a reference-farm parameter needed by our model is absent.
- D1b Rojo-Gimeno, model reproduction (not run). Inputs: Table 3 (11 virtual farms), Table 7 DIDs, cost medians
  (+3.96, 0.00, −7.68 €/sow/yr), deterministic prices. Target: Table 9 "no volatility" change in enterprise profit
  per farm (€/sow/yr; mean 107.74). PASS if Spearman ρ ≥ 0.80 across the 11 farms and the median absolute relative
  error ≤ 25 %. INCONCLUSIVE if fixed-cost or labour components required by Pigs2win are not reported.
- Both D1 tests require a farrow-to-finish linkage of the three stages, which v1.1 does not have.

**D2 Leave-one-dataset-out calibration**

- Unit: independent dataset (3.4). Effect: log ratio of AMU after over before.
- For each held-out dataset j: if the remaining k − 1 ≥ 3, REML random effects with Hartung–Knapp adjustment and an
  80 % prediction interval; if k − 1 < 3, the identified set (range of the remaining effects widened by their reported
  uncertainty).
- PASS if the observed held-out effect lies inside its interval for all datasets, allowing at most one miss when k ≤ 5.
  PIT values reported.
- Production and economic outcomes (k = 2): declared NOT ESTIMABLE in advance; this is not a failure and no
  calibration claim will be made for them.

**D3 TI benchmark**

- D3a Implementation: TI per 100 animal-days and TI200 as defined by Sarrazin 2019 and Raasch 2020 (harmonised
  weights 2, 7, 35, 60 and 220 kg for suckling, weaned, fattening pigs, gilts, sows). Hand-computed vectors must agree
  to 1e−9. If EFFORT supplementary Tables S2 and S3 (not yet opened) give worked examples with inputs, they are added
  as vectors with tolerance 0.1 TI units.
- D3b Reference distributions shown to users must equal the published values and carry their definitions:
  EFFORT TI200 DDDvet group treatment median 9.2 (P10 0.0, P90 46.6, maximum 113.6), purchase data 7.1 (0.2–35.6);
  MINAPIG TI200d 247.3 and 160.2 per 1000. PASS = exact transcription plus metric label (DDDvet or national DDDA,
  group or all routes, per 100 or per 1000). This is a consistency test, not a validation on farm data.
- D3c National: ESUAvet use data for pigs in Poland (EMA lists 2024 as the first reporting year for pigs; the PIWet
  presentation gives 30 September 2024 as the deadline for the first report with 2023 data) will be compared as order
  of magnitude only and reported without a pass/fail claim. Values NIEZWERYFIKOWANE.

**D4 Independent Python reference implementation**

- One versioned model specification read by both implementations; shared JSON test vectors.
- PASS: all shared vectors agree within 1e−9 relative or 1e−6 zł absolute; all v1.1 test values reproduced within
  1e−9; property-based tests (at least 10 000 random herds per property) pass: zero change gives net 0; net is
  non-decreasing in ΔADG, ΔFCR reduction, Δmortality reduction and Δmedicine saving; at the break-even root
  |net| < 0.01 zł; annual values scale linearly with n when refill is off.

**Polish public inputs (retrieved 4 December 2026)**

| Quantity | Source | Value seen | Link |
|---|---|---|---|
| Live slaughter-pig purchase price, weekly | ZSRIR (MRiRW), republished in KOWR "Rynek mięsa" bulletins | 4.65 zł/kg, 2–8 Nov 2026; 4.53 to 5.93 zł/kg in the 2026 bulletins seen | gov.pl/attachment/05df6ab7-0e07-4f39-b273-25a71dc83f03 |
| Monthly purchase prices | GUS "Ceny produktów rolnych" | series value NIEZWERYFIKOWANE | stat.gov.pl (monthly releases) |
| Compound feed prices, annual | Eurostat apri_ap_ina (updated 2025-05-15) | PL 2024: complete feed fattening pigs 175.97 (bulk), 237.77 (sacks); rearing pigs 287.49 (bulk); sows 187.45 (bulk) PLN per 100 kg | ec.europa.eu/eurostat, dataset apri_ap_ina |
| Piglet price, annual | Eurostat apri_ap_anouta (updated 2025-05-15) | PL 2024: 1145.59 PLN per 100 kg live weight | dataset apri_ap_anouta |
| Pig population | Eurostat apro_mt_lspig (updated 2026-11-16) | PL May–June 2026: 9206.24 thousand pigs; breeding sows ≥ 50 kg 614.39; fattening pigs ≥ 50 kg 4071.02 thousand | dataset apro_mt_lspig |
| Herd-size structure | Eurostat farm structure, GUS | not retrieved (asynchronous request): NIEZWERYFIKOWANE | |

---

## 6. Phase 1E: journal shortlist

Points from the official list (Komunikat Ministra Nauki, 5 January 2024, XLSX downloaded from gov.pl, SHA-256
`37208bb68e4c860f269bd064bbcef4e70f08a5ac7267ce1b93202c60b8cce331`). A regulation of 30 April 2026 (Dz.U. 2026 poz. 630) changes the method; the ministry announced
the new list by the end of 2026, signed in early 2027, with bibliometric points from 40 to 200. Points below may
therefore change before submission.

| Journal | Points | Scope fit | Article type | Most likely rejection reason |
|---|---|---|---|---|
| Preventive Veterinary Medicine | 140 | aims list "Animal Health Economics" and "latest methods and approaches in veterinary epidemiology" (opened) | research article (method plus application) | no new primary data; seen as incremental to Rojo-Gimeno 2016 and Collineau 2017; recommendations depend on assumed bounds |
| Porcine Health Management | 100 | aims list management and economics (opened) | research article, open access | judged too methodological for practitioners, or "no field validation" |
| Animal (Cambridge) | 200 | scope not opened: NIEZWERYFIKOWANE | research article | veterinary decision economics outside the animal-science core |
| Agricultural Systems | 140 | scope page failed to load: NIEZWERYFIKOWANE | research article | single-enterprise herd-health tool not seen as a systems contribution |

Also checked: Veterinary Research 200, Transboundary and Emerging Diseases 200 (scope unlikely, not opened),
Epidemiology and Infection 100, One Health 100, Zoonoses and Public Health 100, Frontiers in Veterinary Science 70,
Veterinary Record 70. JAC-Antimicrobial Resistance 20 (excluded). Fallback SoftwareX 200, which scores higher than
Preventive Veterinary Medicine on the current list.

---

## 7. Phase 1F: limits and kill criteria

This design cannot support: any claim of validation in Polish herds; any claim that users make better decisions;
causal effect estimates for single measures; transport of 2010–2015 Belgian, French, German and Swedish effects
(partly with zinc oxide) to Polish herds in 2026; audited AMU from user records; dosing advice (DDDvet is a technical
unit); a prediction of what a herd will gain (minimax regret is a normative rule, not a forecast).

Kill criteria (any one ends the journal paper and leads to the fallback):

- K1 After the full search update, fewer than 2 independent multi-herd intervention datasets report both AMU and an
  economic outcome.
- K2 A prior study applying partial identification or minimax regret to AMU or herd-health investment economics is
  found in Scopus or CAB Abstracts.
- K3 D1a-1 and D1b both FAIL (not INCONCLUSIVE) and the failure cannot be attributed to documented structural
  differences.
- K4 For every plausible intervention cost (0 to the 90th percentile of reported direct costs), the identified set of
  net benefit contains zero and minimax regret gives no rule that differs from the trivial one; the paper would then
  only say "the evidence is insufficient", which is a short communication at most.

Fallback: SoftwareX paper on the open tool (model specification, Python reference, JS app, Polish dictionary, AMU
module), plus a short communication on the evidence gap if K4 applies.

---

## 8. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Evidence base too thin | C4 small; C2 bounds wide | report bounds honestly; K4 |
| Non-independence of papers from the same programmes | double counting | dataset-level unit (3.4), author queries |
| Pigs2win structure not published | D1 inconclusive | pre-registered INCONCLUSIVE, decomposition reported |
| Zinc oxide and period effects | biased transport to Poland | flag in tool and paper, sensitivity without ZnO herds if per-herd data obtained |
| Product dictionary access | C1 limited to user-entered dose | PIWet internal agreement; RPL fallback |
| DDDvet values from 2016; missing substances | TI gaps | log missing values; EFFORT fallback values (Postma et al.) |
| Single reviewer for screening | weak PRISMA credibility | second reviewer needed |
| Journal points change in 2027 | target choice | decide after the new list |
| QR code on conference slide | v1.1 URL must not change | v2 at a separate path; root `index.html` untouched until approval |

---

## 9. Effort per work package (person-weeks, estimate)

| WP | Content | Effort |
|---|---|---|
| WP1 | protocol, search update (PubMed, Europe PMC, CAB, Scopus if access), dual screening, extraction sheet, ROBINS-I | 6–8 |
| WP2 | versioned model specification, Python reference package, test vectors, property tests | 3–4 |
| WP3 | AMU module, Polish dictionary, DDDvet and AMEG tables | 3–5 (depends on dictionary access) |
| WP4 | uncertainty layer: Monte Carlo, bounds from median and quartiles, minimax regret | 3–4 |
| WP5 | programme-level cost per avoided treatment day | 1–2 |
| WP6 | validation D1–D4 and report | 2–3 |
| WP7 | JS app on the shared specification, PL/EN UI, CI, CITATION.cff, changelog, archived release | 3–4 |
| Total | | 21–30 |

---

## 10. Final report

### 10.1 Verified by running or by opening the source

- Tests pass; `index.html` is byte-identical after rebuild (1.1).
- Model equations (1.2) read from the code.
- Numbers from Postma 2017 (abstract), Collineau 2017 (abstract), Raasch 2020 (full text), Rojo-Gimeno 2016 (accepted
  manuscript), Collineau thesis 2016 (Appendices S6, S8, S9), Sarrazin 2019 (accepted manuscript), Dhaka 2023
  (full text), Sanders 2020 (full text), and the competitor abstracts listed in Section 2.
- Collineau thesis per-herd economics recomputed (3.6.1, 3.6.2) with `evidence/collineau_s9_check.py`.
- Polish points for all journals in Section 6 from the official XLSX of 5 January 2024.
- Eurostat values (Section 5) from the Eurostat API; ZSRIR prices from KOWR bulletins.
- PIWet-PIB ESUAvet software and product database (presentation of 27 March 2026).

### 10.2 Proposed but not verified

- The novelty claim (Scopus and CAB Abstracts not searched).
- That D1 targets can be reached by a farrow-to-finish extension of the v1.1 model.
- That the PIWet product database can be used and holds the needed fields.
- Effort estimates.

### 10.3 NIEZWERYFIKOWANE items

- v1.1 defaults: 50 % feed and days for dead pigs; 13 MJ ME/kg; Straw 1989 attribution of the lung coefficient;
  Biocheck 72 % / 59 %; plausibility ranges; example herd values.
- Postma 2017: production stage of ADG +5.9 g/day, units of −0.6 mortality, dispersion, independence from
  Rojo-Gimeno 2016.
- Overlap of Belgian MINAPIG farms with the Flemish programme.
- Indicator used by ILRI FarmUSE; validation and code availability of Boeters 2026 and Ferchiou 2023.
- Access terms of the Prinsen 2024 repository; dispersion in Musse 2023.
- PIWet affiliation of EFFORT collaborators and access to Polish EFFORT farm data.
- Fields of the PIWet product database; bulk export of RPL.
- ESUAvet values for Polish pigs; GUS monthly price series; herd-size structure.
- Scope statements for Animal and Agricultural Systems.

### 10.4 Decisions waiting for Maciej

1. Accept the C2-centred claim, with C3 limited to programme level and no pooled meta-analysis for production outcomes.
2. Target journal: Preventive Veterinary Medicine (140), Porcine Health Management (100), or wait for the 2027 list;
   SoftwareX (200) as fallback.
3. Approach the PIWet Dział Kontroli PLW team for the product dictionary.
4. Contact authors for per-herd data (Section 3.5), including EFFORT colleagues for Polish farms.
5. Second reviewer for dual screening.
6. Deployment of v2 at a separate path while the root URL stays v1.1.
7. Whether to correct the v1.1 texts listed in 1.4 (Biocheck averages, Straw attribution) after the conference.

---

## 11. Sources opened

- Postma M et al. 2017. Zoonoses Public Health 64:63–74. doi:10.1111/zph.12283 (abstract)
- Rojo-Gimeno C et al. 2016. Prev Vet Med 129:74–87. doi:10.1016/j.prevetmed.2016.05.001 (accepted manuscript, repository.uantwerpen.be)
- Collineau L et al. 2017. Prev Vet Med 144:167–178. doi:10.1016/j.prevetmed.2017.05.023 (abstract)
- Collineau L. 2016. Quantify, explain and reduce antimicrobial usage in pig production in Europe. PhD thesis. bioepar.angers-nantes.hub.inrae.fr/content/download/6054/87142
- Raasch S et al. 2020. Porcine Health Manag 6:6. doi:10.1186/s40813-020-0145-6
- Sarrazin S et al. 2019. J Antimicrob Chemother 74:807–816. doi:10.1093/jac/dky503 (accepted manuscript, dspace.library.uu.nl)
- Dhaka P et al. 2023. Antibiotics 12:893. doi:10.3390/antibiotics12050893
- Sanders P et al. 2020. Front Vet Sci 7:540. doi:10.3389/fvets.2020.00540
- Shrestha S et al. 2024. Front Vet Sci 11:1381499. doi:10.3389/fvets.2024.1381499
- Ferchiou A et al. 2023. Vet Sci 10:92. doi:10.3390/vetsci10020092
- Emes ET et al. 2023. One Health 17:100629. doi:10.1016/j.onehlt.2023.100629
- Mallioris P et al. 2022. Epidemiol Infect 151:e13. doi:10.1017/S0950268822001960
- Boeters M et al. 2026. Prev Vet Med 256:107017. doi:10.1016/j.prevetmed.2026.107017 (abstract)
- Sucena Afonso J et al. 2024. J Antimicrob Chemother 79:11–26. doi:10.1093/jac/dkad350 (abstract)
- Guenin MJ et al. 2023. Prev Vet Med 220:106025. doi:10.1016/j.prevetmed.2023.106025 (abstract)
- Emdin F et al. 2026. Bull World Health Organ 104:407–416. doi:10.2471/BLT.25.294408 (abstract)
- Suprani V et al. 2026. doi:10.5281/zenodo.19480496 (record)
- Bernaerdt E et al. 2022. Animals 12:1224. doi:10.3390/ani12101224
- Prinsen H et al. 2024. Front Vet Sci 11:1422756. doi:10.3389/fvets.2024.1422756
- Wayop IYA et al. 2024. Sci Rep 14:29694. doi:10.1038/s41598-024-81155-x
- Musse SL et al. 2023. Prev Vet Med 217:105973. doi:10.1016/j.prevetmed.2023.105973 (abstract)
- Vangroenweghe F et al. 2025. Antibiotics 14:547. doi:10.3390/antibiotics14060547
- Lee SA et al. 2016. Asian-Australas J Anim Sci 29:1756–1760 (koreascience.kr/article/JAKO201634347320409.pdf)
- Thacker EL, Thacker BJ, Clark LK. 2002. Mycoplasmal pneumonia of swine. MSU Extension Bulletin E-1125
- Straw BE, Tuovinen VK, Bigras-Poulin M. 1989. J Am Vet Med Assoc 195:1702–1706 (abstract)
- Troffaes MCM, Gosling JP. 2011. arxiv.org/abs/1112.1868
- EMA/224954/2016 (DDDvet, DCDvet); EMA/CVMP/CHMP/682198/2017 and EMA/688114/2020 (AMEG); EMA ESUAvet and UPD pages
- Materek I. 2026. Oprogramowanie informatyczne umożliwiające gromadzenie danych na temat stosowania PWPL u zwierząt w Polsce. piwet.pulawy.pl (PDF, 27 March 2026)
- Komunikat Ministra Nauki z 5 stycznia 2024 r. w sprawie wykazu czasopism naukowych (gov.pl); MNiSW announcements of 13 May and 2 June 2026
- Biocheck.UGent worldwide statistics page; ILRI FarmUSE pages; CORDIS BIOSECURE 101083923; Eurostat API; KOWR "Rynek mięsa" bulletins (gov.pl)
