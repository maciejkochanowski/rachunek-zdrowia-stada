# Rachunek zdrowia stada (herd health account)

A calculator for pig farmers, veterinarians and advisers: what a change in herd health and prevention is worth on
one farm, and what the published evidence does and does not allow one to conclude about it.

Two versions are served from this repository:

- **v1.1.1** at the root address, https://maciejkochanowski.github.io/rachunek-zdrowia-stada/ (Polish; sows,
  nursery and finishing; the model of v1.1 with corrected texts and sources).
- **v2.4, research version** at https://maciejkochanowski.github.io/rachunek-zdrowia-stada/v2/ (Polish and English;
  nursery and finishing). It uses the same partial budget and adds:
  - optional final herd FCR, a break-even FCR for the change and net benefit per pig placed after the change,
  - a separate comparison of two completed batches using total feed, revenue and costs,
  - a ladder of effect ranges derived from the two published multi-herd programmes with production outcomes
    (Flemish programme; MINAPIG), from a point estimate to bounds that use only the reported quartiles;
  - bounds on the annual net benefit, a minimax-regret decision and cost thresholds for each rung;
  - price risk from the year-on-year price changes observed in Poland in 1996 to 2025 (Eurostat);
  - treatment incidence per 100 animal-days by animal group, with AMEG category B share and reference values;
  - the cost per avoided treatment day at programme level, as bounds.

Each app is a single HTML file. Data entered stay in the browser and are not sent anywhere.

## Repository

| Path | Content |
|---|---|
| `src/`, `build.py`, `index.html`, `tests/test.js` | v1.1.1 app and its tests |
| `v2/` | research app: `src/engine.js`, `src/app.js`, `src/i18n.js`, `build.py`, `tests/test.js`, built `index.html` |
| `spec/model-spec.json` | versioned model specification read by both implementations |
| `python/` | Python reference implementation `rzs`, tests (pytest, hypothesis) |
| `tests/vectors/` | shared test vectors (Python reference values reproduced by the JavaScript engine) |
| `evidence/` | sources, extraction sheet, search log, source checks, MINAPIG per-herd table |
| `validation/` | scripts for the validation plan |
| `docs/METHODS.md`, `VALIDATION.md`, `DESIGN.md` | equations, validation results, design and audit |

## Running the checks

```
python build.py && python v2/build.py        # rebuild both pages
node tests/test.js                           # v1.1 tests
node v2/tests/test.js                        # v2 engine: shared vectors and hand checks
cd python && pip install -e ".[test]" && pytest
```

`VALIDATION.md` lists every test of the frozen validation plan with its result, including the inconclusive and
failed ones.

## Limits

The evidence is two multi-herd programmes from Belgium, France, Germany and Sweden (2010 to 2015), partly with
therapeutic zinc oxide, which is no longer permitted. A [check in 12 Polish finishing groups](VALIDATION.md#polish-batch-check)
covered sales, pig purchases and feed costs. Predictive accuracy for annual programme returns remains untested.
The tool does not estimate the effect of single measures or forecast a herd's result. One reviewer assessed
the literature. See `docs/METHODS.md`, section 8.

## Citation, licence, author

Cite with `CITATION.cff`. MIT licence (`LICENSE`).
Maciej Kochanowski, Department of Bacteriology and Bacterial Animal Diseases, National Veterinary Research
Institute (PIWet-PIB), Puławy, Poland.

---

## Po polsku

Kalkulator dla hodowców świń, lekarzy weterynarii i doradców. Liczy na danych jednego gospodarstwa, ile jest warta
poprawa zdrowia stada i kiedy zwraca się wydatek na profilaktykę. Pod adresem głównym działa wersja 1.1.1 (lochy,
odchów warchlaków, tucz). [Wersja badawcza 2.4](https://maciejkochanowski.github.io/rachunek-zdrowia-stada/v2/)
pozwala wpisać końcowy FCR, sprawdzić próg opłacalności zmiany i porównać dwie zakończone partie.
Uwzględnia zakresy efektów z badań, ryzyko cen, zużycie antybiotyków i koszt jednego unikniętego dnia leczenia.
Wpisanie końcowego FCR zastępuje dodatkową oszczędność paszy. [Wyniki walidacji](VALIDATION.md#version-240)
obejmują rozliczenia historyczne. Trafność prognoz rocznego wyniku wymaga dalszych badań.

### Uruchomienie

Bez instalacji, w przeglądarce: https://maciejkochanowski.github.io/rachunek-zdrowia-stada/

Aplikacja to jeden plik `index.html`. Wpisane dane zostają w przeglądarce
użytkownika i nie są nigdzie wysyłane. Można je zapisać do pliku i wczytać
ponownie, także na innym urządzeniu.

### Co liczy

1. **Stado.** Nadwyżka na sztukę i na rok, struktura kosztu oraz roczna wartość
   niewielkiej poprawy każdego wskaźnika, z rozpisanym działaniem.
2. **Zmiana.** Wynik netto planowanej zmiany, próg opłacalności, wynik przy
   połowie spodziewanego efektu i przy gorszych cenach. Obok podane są efekty
   obserwowane w opublikowanych badaniach.
3. **Sygnał.** Odsetek dni pod leczeniem w partii, udział leczenia grupowego,
   powody leczenia i tydzień cyklu, w którym leczenie się skupia.
4. **Plan.** Wynik ankiety Biocheck.UGent, lista punktów profilaktyki poza
   bioasekuracją, wybór zmian na najbliższy cykl i tekst podsumowania.

### Założenia

- Nadwyżka to sprzedaż minus zwierzę na wejściu, pasza, leki i koszty dzienne.
  Koszty stałe nie są ujęte.
- Tucz i odchów: zużycie paszy liczone jak w gospodarstwie (cała pasza przez
  przyrost sprzedanych sztuk). Padła sztuka zużywa połowę paszy i dni; wartość
  można zmienić.
- Krótszy okres oszczędza paszę bytową według NRC (2012): 197 kcal energii
  metabolicznej na kg masy ciała do potęgi 0,60, pasza 13 MJ EM/kg.
- Lochy: prosięta odsadzone od lochy rocznie = żywo urodzone w miocie × mioty
  w roku × przeżywalność do odsadzenia.
- Płuca: 37 g niższego przyrostu dziennego na każde 10% tkanki zmienionej
  zapalnie. Liczba pochodzi z biuletynu Thacker i in. (2002), który nie podaje
  pierwotnego źródła. Wynik orientacyjny.
- Założenia bez źródła w badaniach, do zmiany przez użytkownika: udział paszy
  i dni zużytych przez padłą sztukę (50%), energia paszy (13 MJ EM/kg),
  przerwa między cyklami (7 dni), okres rozłożenia inwestycji (5 lat),
  scenariusze odporności wyniku (połowa efektu, cena żywca -10%, cena paszy
  +10%) i zakresy, poza którymi pojawia się ostrzeżenie.
- Dane przykładowe są ilustracją. Cena paszy w przykładzie (1150 zł/t) jest
  niższa od średniej ceny paszy dla tuczników w Polsce w 2024 r. według
  Eurostatu (175,97 zł/100 kg, zbiór apri_ap_ina).

### Ograniczenia

- Rachunek nie przewiduje efektu zmiany. Spodziewany efekt wpisuje użytkownik.
- Nie obejmuje kosztów stałych, pracy własnej, remontu stada loch ani jakości
  tuszy.
- Nie został sprawdzony na danych rzeczywistych gospodarstw.
- Nie zastępuje lekarza weterynarii. Rozpoznanie i decyzja o leczeniu należą
  do niego.

### Źródła

- Postma M. i in. (2017). Reducing antimicrobial usage in pig production
  without jeopardizing production parameters. Zoonoses and Public Health 64,
  63–74. https://doi.org/10.1111/zph.12283
- Rojo-Gimeno C. i in. (2016). Farm-economic analysis of reducing
  antimicrobial use whilst adopting improved management strategies on
  farrow-to-finish pig farms. Preventive Veterinary Medicine 129, 74–87.
  https://doi.org/10.1016/j.prevetmed.2016.05.001
- Collineau L. i in. (2017). Herd-specific interventions to reduce
  antimicrobial usage in pig production without jeopardising technical and
  economic performance. Preventive Veterinary Medicine 144, 167–178.
  https://doi.org/10.1016/j.prevetmed.2017.05.023
- Raasch S. i in. (2020). Effectiveness of alternative measures to reduce
  antimicrobial usage in pig production in four European countries. Porcine
  Health Management 6, 6. https://doi.org/10.1186/s40813-020-0145-6
- National Research Council (2012). Nutrient Requirements of Swine. Wzór na
  energię bytową za: Lee i in. (2016),
  https://koreascience.kr/article/JAKO201634347320409.pdf
- Sarrazin S. i in. (2019). Quantitative and qualitative analysis of
  antimicrobial usage patterns in 180 selected farrow-to-finish pig farms from
  nine European countries based on single batch and purchase data. Journal of
  Antimicrobial Chemotherapy 74, 807–816.
  https://doi.org/10.1093/jac/dky503
- Thacker E.L., Thacker B.J., Clark L.K. (2002). Michigan State University
  Extension Bulletin E-1125.
- Biocheck.UGent: https://biocheckgent.com/en


### Autor i licencja

Maciej Kochanowski, Dział Bakteriologii i Chorób Bakteryjnych Zwierząt, Państwowy Instytut Weterynaryjny –
Państwowy Instytut Badawczy w Puławach. Licencja MIT, zob. `LICENSE`.
