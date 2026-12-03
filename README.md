# Rachunek zdrowia stada

Kalkulator dla hodowców świń, lekarzy weterynarii i doradców. Liczy na danych
jednego gospodarstwa, ile jest warta poprawa zdrowia stada i kiedy zwraca się
wydatek na profilaktykę. Obejmuje lochy, odchów warchlaków i tucz.

*A calculator, in Polish, of what herd health is worth on a pig farm: the
yearly value of small improvements in growth, feed conversion, mortality and
medicine costs, and the break-even point of a preventive measure.*

## Uruchomienie

Bez instalacji, w przeglądarce: https://maciejkochanowski.github.io/rachunek-zdrowia-stada/

Aplikacja to jeden plik `index.html`. Wpisane dane zostają w przeglądarce
użytkownika i nie są nigdzie wysyłane. Można je zapisać do pliku i wczytać
ponownie, także na innym urządzeniu.

## Co liczy

1. **Stado.** Nadwyżka na sztukę i na rok, struktura kosztu oraz roczna wartość
   niewielkiej poprawy każdego wskaźnika, z rozpisanym działaniem.
2. **Zmiana.** Wynik netto planowanej zmiany, próg opłacalności, wynik przy
   połowie spodziewanego efektu i przy gorszych cenach. Obok podane są efekty
   obserwowane w opublikowanych badaniach.
3. **Sygnał.** Odsetek dni pod leczeniem w partii, udział leczenia grupowego,
   powody leczenia i tydzień cyklu, w którym leczenie się skupia.
4. **Plan.** Wynik ankiety Biocheck.UGent, lista punktów profilaktyki poza
   bioasekuracją, wybór zmian na najbliższy cykl i tekst podsumowania.

## Założenia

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
  zapalnie (Straw i in. 1989). Wynik orientacyjny.

## Ograniczenia

- Rachunek nie przewiduje efektu zmiany. Spodziewany efekt wpisuje użytkownik.
- Nie obejmuje kosztów stałych, pracy własnej, remontu stada loch ani jakości
  tuszy.
- Nie został sprawdzony na danych rzeczywistych gospodarstw.
- Nie zastępuje lekarza weterynarii. Rozpoznanie i decyzja o leczeniu należą
  do niego.

## Źródła

- Postma M. i in. (2017). Reducing antimicrobial usage in pig production
  without jeopardizing production parameters. Zoonoses and Public Health 64,
  63–74. https://doi.org/10.1111/zph.12283
- Collineau L. i in. (2017). Herd-specific interventions to reduce
  antimicrobial usage in pig production without jeopardising technical and
  economic performance. Preventive Veterinary Medicine.
- Raasch S. i in. (2020). Effectiveness of alternative measures to reduce
  antimicrobial usage in pig production in four European countries. Porcine
  Health Management 6, 6. https://doi.org/10.1186/s40813-020-0145-6
- National Research Council (2012). Nutrient Requirements of Swine.
- Biocheck.UGent: https://biocheckgent.com/en

## Praca nad kodem

Źródła są w `src/`. Po zmianie:

```
python build.py        # składa index.html
node tests/test.js     # testy modelu na przypadkach policzonych ręcznie
```

## Autor i licencja

Maciej Kochanowski, Dział Bakteriologii i Chorób Bakteryjnych Zwierząt,
Państwowy Instytut Weterynaryjny – Państwowy Instytut Badawczy w Puławach.

Licencja MIT, zob. `LICENSE`.
