(function () {
  'use strict';
  var KEY = 'rzs-v2';
  var TABS = ['stado', 'zmiana', 'sygnal', 'plan'];
  var STAGES = ['tucz', 'odchow', 'lochy'];
  var $ = function (id) { return document.getElementById(id); };
  var framed = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  var AREAS = [
    { name: 'Bioasekuracja zewnętrzna', items: [
      [1, 'Zwierzęta kupowane z jednego źródła o znanym statusie zdrowotnym, z wynikami badań i programem szczepień.'],
      [2, 'Kwarantanna i adaptacja nowych zwierząt w osobnym budynku przez 4–6 tygodni.'],
      [3, 'Rampa załadunkowa na granicy strefy czystej. Zwierzę, które weszło na rampę, nie wraca do budynku.'],
      [4, 'Kontener na padłe zwierzęta na skraju gospodarstwa, bez wjazdu pojazdu odbierającego.'],
      [5, 'Śluza z podziałem na strefę brudną i czystą, odzież i obuwie gospodarstwa dla każdej osoby, mycie rąk.'],
      [6, 'Zwalczanie gryzoni. Ptaki, koty i psy bez dostępu do budynków.'],
      [7, 'Pasza w zamkniętych silosach, woda z badanego źródła.']
    ] },
    { name: 'Bioasekuracja wewnętrzna', items: [
      [8, 'Całe pomieszczenie pełne, całe puste. Bez dokładania młodszych zwierząt i bez zostawiania słabszych sztuk na kolejny cykl.'],
      [9, 'Między cyklami mycie z detergentem, suszenie, dezynfekcja i ponowne suszenie.'],
      [10, 'Praca w kolejności od zwierząt najmłodszych i zdrowych do starszych i chorych, osobne narzędzia dla sekcji.'],
      [11, 'Zmiana igieł co najmniej między kojcami lub miotami.'],
      [12, 'Kojec szpitalny. Wyleczone zwierzęta nie wracają do młodszych grup.'],
      [13, 'Wyrównywanie miotów tylko w pierwszej dobie i w niezbędnym zakresie.']
    ] },
    { name: 'Poród i siara', items: [
      [14, 'Nadzór nad porodem. Każde prosię pobiera siarę w pierwszej dobie, co najmniej około 200 g.'],
      [15, 'Dzielone karmienie w licznych miotach.'],
      [16, 'Ciepłe i suche legowisko dla prosiąt, bez przeciągów.'],
      [17, 'Lochy szczepione przeciw głównym przyczynom biegunek prosiąt, według zaleceń lekarza weterynarii.']
    ] },
    { name: 'Odsadzenie', items: [
      [18, 'Odsadzane prosięta starsze i cięższe, nie wcześniej niż w 28. dniu życia.'],
      [19, 'Pasza stała podawana jeszcze przy losze.'],
      [20, 'Stopniowa zmiana paszy i ograniczony poziom białka w pierwszych tygodniach po odsadzeniu.'],
      [21, 'Poidła o właściwej wysokości i przepływie, dostępne od pierwszej godziny.'],
      [22, 'Wyższa temperatura w pierwszych dniach po odsadzeniu.']
    ] },
    { name: 'Powietrze, woda, pasza', items: [
      [23, 'Wentylacja oceniana na wysokości zwierząt: bez przeciągów, amoniaku i nadmiaru pyłu, z małymi dobowymi wahaniami temperatury.'],
      [24, 'Obsada zgodna z normą lub niższa.'],
      [25, 'Woda badana także na końcu linii, przepływ poideł sprawdzany, instalacja czyszczona z biofilmu.'],
      [26, 'Kontrola mykotoksyn, właściwa struktura paszy, higiena koryt i linii paszowych.']
    ] },
    { name: 'Szczepienia', items: [
      [27, 'Program szczepień ustalony przez lekarza weterynarii na podstawie diagnostyki stada.'],
      [28, 'Szczepionki przechowywane w 2–8 °C, lodówka z termometrem.'],
      [29, 'Szczepione zwierzęta zdrowe, w terminie, pełną dawką, igłą o właściwej długości.']
    ] },
    { name: 'Diagnostyka', items: [
      [30, 'Sekcje padłych zwierząt na początku problemu, przed leczeniem stada.'],
      [31, 'Materiał do badań i antybiogram od zwierząt jeszcze nieleczonych.'],
      [32, 'Wyniki oceny płuc i opłucnej z rzeźni analizowane po każdej partii.'],
      [33, 'Monitoring serologiczny do ustalenia terminu szczepień.']
    ] },
    { name: 'Leczenie', items: [
      [34, 'Stały lekarz weterynarii, regularne wizyty także bez problemów, plan zdrowia stada.'],
      [35, 'Pojedyncze chore sztuki leczone indywidualnie i izolowane. Leczenie grupowe tylko decyzją lekarza weterynarii.'],
      [36, 'Leczenie przez wodę: dawka liczona z rzeczywistego zużycia wody i masy zwierząt, skalibrowany dozownik, płukanie instalacji po leczeniu.'],
      [37, 'Pełna dawka i pełny czas leczenia, przestrzegana karencja.'],
      [38, 'Dokumentacja leczenia prowadzona na bieżąco i analizowana raz w roku.']
    ] }
  ];
  var ITEM = {};
  AREAS.forEach(function (a) { a.items.forEach(function (it) { ITEM[it[0]] = it[1]; }); });

  var REASONS = [
    { id: 'suck', name: 'Biegunka prosiąt ssących', items: [14, 15, 16, 17, 9, 13, 31] },
    { id: 'wean', name: 'Biegunka po odsadzeniu', items: [18, 19, 20, 21, 22, 25, 8, 31] },
    { id: 'resp', name: 'Układ oddechowy', items: [23, 24, 8, 2, 27, 28, 32, 31] },
    { id: 'other', name: 'Inny powód', items: [30, 31, 34, 35] }
  ];
  var REASON = {};
  REASONS.forEach(function (r) { REASON[r.id] = r; });

  /* ---------- liczby ---------- */
  function P(s) {
    if (s == null) return NaN;
    s = String(s).replace(/[\s  ]/g, '').replace(',', '.');
    if (s === '') return NaN;
    var x = Number(s);
    return isFinite(x) ? x : NaN;
  }
  function Z(s) { var x = P(s); return isFinite(x) ? x : 0; }
  var nf = {};
  function fmt(x, d) {
    d = d || 0;
    if (!nf[d]) nf[d] = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
    var r = nf[d].format(Math.abs(x));
    return (x < 0 && Number(x.toFixed(d)) !== 0 ? '−' : '') + r;
  }
  function year(x) { return Math.abs(x) >= 1000 ? Math.round(x / 10) * 10 : Math.round(x); }
  function zlY(x) { return fmt(year(x)) + ' zł'; }
  function zlYs(x) { var y = year(x); return (y > 0 ? '+' : '') + fmt(y) + ' zł'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ceilTo(x, step) { return Math.ceil(x / step - 1e-9) * step; }
  function today() { var d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }

  /* ---------- etapy produkcji ---------- */
  function growStage(id) {
    var T = id === 'tucz';
    return {
      id: id, grow: true, name: T ? 'Tucz' : 'Odchów warchlaków',
      baseKeys: ['n', 'wi', 'wo', 'adg', 'fcr', 'mort', T ? 'price' : 'exitValue', 'feedPrice', 'weaner', 'vet', 'dayCost', 'emptyDays'],
      groups: [
        { title: 'Produkcja', fields: [
          ['n', T ? 'Tuczniki wstawiane rocznie' : 'Prosięta wstawiane rocznie', 'szt.', 'numeric'],
          ['mort', T ? 'Upadki w tuczu' : 'Upadki w odchowie', '%'],
          ['wi', 'Masa przy wstawieniu', 'kg'],
          ['wo', T ? 'Masa przy sprzedaży' : 'Masa na koniec odchowu', 'kg'],
          ['adg', 'Przyrost dzienny', 'g'],
          ['fcr', 'Zużycie paszy na kg przyrostu', 'kg']
        ] },
        { title: 'Ceny i koszty', fields: [
          T ? ['price', 'Cena żywca netto', 'zł/kg'] : ['exitValue', 'Wartość warchlaka na koniec odchowu', 'zł/szt.'],
          ['feedPrice', 'Cena paszy, średnio', 'zł/t'],
          ['weaner', T ? 'Koszt warchlaka' : 'Wartość prosięcia odsadzonego', 'zł/szt.'],
          ['vet', 'Leki, szczepienia, weterynaria', 'zł/szt.'],
          ['dayCost', 'Pozostałe koszty jednego dnia: energia, woda, praca', 'zł/szt./dzień', 'decimal', true]
        ] }
      ],
      req: [['n', T ? 'liczba tuczników wstawianych rocznie' : 'liczba prosiąt wstawianych rocznie'], ['wi', 'masa przy wstawieniu'], ['wo', T ? 'masa przy sprzedaży' : 'masa na koniec odchowu'],
        ['adg', 'przyrost dzienny'], ['fcr', 'zużycie paszy na kg przyrostu'], ['price', T ? 'cena żywca' : 'wartość warchlaka'], ['feedPrice', 'cena paszy'], ['weaner', T ? 'koszt warchlaka' : 'wartość prosięcia odsadzonego']],
      costKey: 'costPerPig', costField: ['costPerPig', 'Koszt na sztukę', 'zł/szt.'],
      effects: [
        ['dAdg', 'Przyrost dzienny wyższy o', 'g', 5, 0],
        ['dFcr', 'Zużycie paszy na kg przyrostu niższe o', 'kg', 0.01, 2],
        ['dMort', 'Upadki niższe o', 'pkt proc.', 0.1, 1],
        ['dVet', 'Koszt leków na sztukę niższy o', 'zł/szt.', 0.5, 1]
      ],
      levers: [
        { key: 'dAdg', step: 10, label: 'Przyrost dzienny wyższy o 10 g', short: '+10 g przyrostu dziennie' },
        { key: 'dFcr', step: 0.05, label: 'Zużycie paszy niższe o 0,05 kg na kg przyrostu', short: '−0,05 kg paszy na kg przyrostu' },
        { key: 'dMort', step: 1, label: 'Upadki niższe o 1 punkt procentowy', short: '−1 pkt proc. upadków' },
        { key: 'dVet', step: 1, label: 'Koszt leków niższy o 1 zł na sztukę', short: '−1 zł leków na sztukę' }
      ],
      contrib: { dAdg: T ? 'Wyższy przyrost i krótszy tucz' : 'Wyższy przyrost i krótszy odchów', dFcr: 'Lepsze wykorzystanie paszy', dMort: 'Mniej upadków', dVet: 'Niższy koszt leków' },
      read: function (s) {
        var wo = P(s.wo);
        return { n: P(s.n), wi: P(s.wi), wo: wo, adg: P(s.adg), fcr: P(s.fcr), mort: P(s.mort),
          price: T ? P(s.price) : P(s.exitValue) / wo, feedPrice: P(s.feedPrice), weaner: P(s.weaner),
          vet: Z(s.vet), dayCost: Z(s.dayCost), refill: !!s.refill, emptyDays: Z(s.emptyDays) };
      },
      other: function (b) { return (b.wi > 0 && b.wo > 0 && b.wo <= b.wi) ? ['Masa końcowa musi być większa niż masa przy wstawieniu.'] : []; },
      assump: function (b) {
        var k = P(state.assump.k), fm = P(state.assump.fm), lung = P(state.assump.lung);
        var auto = (b.wo > b.wi && b.wi > 0) ? Model.maintenanceFeed(b.wi, b.wo, 13) : NaN;
        return { k: (k >= 0 && k <= 100) ? k / 100 : 0.5, fm: fm >= 0 ? fm : (isFinite(auto) ? auto : 0), fmAuto: auto, lung: lung >= 0 ? lung : 3.7 };
      },
      run: function (b, a, ch) { return Model.run(b, a, ch); },
      max: function (b, key) { return key === 'dAdg' ? 400 : key === 'dFcr' ? b.fcr * 0.5 : key === 'dMort' ? b.mort : b.vet; },
      cap: function (b, key) { return key === 'dMort' ? b.mort : key === 'dVet' ? b.vet : Infinity; },
      noVet: function (b) { return !(b.vet > 0); },
      today: function (b, a, r) {
        var p = r.A.parts;
        return {
          rows: [
            [T ? 'Długość tuczu' : 'Długość odchowu', fmt(r.A.days) + ' dni'],
            ['Pasza na jedną sztukę', fmt(r.A.feed, r.A.feed < 100 ? 1 : 0) + ' kg'],
            ['Nadwyżka na sztukę wstawioną', fmt(p.margin, 2) + ' zł', p.margin < 0],
            ['Nadwyżka roczna', zlY(r.A.annual), r.A.annual < 0]
          ],
          hint: 'Nadwyżka to wartość sprzedaży minus ' + (T ? 'warchlak' : 'prosię') + ', pasza, leki i koszty dzienne. Bez kosztów stałych.',
          segsTitle: T ? 'Koszt jednego tucznika' : 'Koszt jednego warchlaka',
          segs: [[T ? 'Warchlak' : 'Prosię odsadzone', p.weaner, '--s1'], ['Pasza', p.feed, '--s2'], ['Koszty dzienne', p.day, '--s3'], ['Leki, szczepienia, weterynaria', p.vet, '--s4']],
          note: 'Na sztukę wstawioną. Sprzedaż daje ' + fmt(p.revenue, 2) + ' zł, koszty to ' + fmt(p.cost, 2) + ' zł. Leki i weterynaria stanowią ' +
            fmt(100 * p.vet / p.cost, 1) + '% kosztów, pasza ' + fmt(100 * p.feed / p.cost) + '%.',
          vetShare: 100 * p.vet / p.cost
        };
      },
      leverNote: function (b, vals) {
        var note = b.dayCost > 0 ? '' : 'Nie podano kosztów dnia, więc krótszy okres liczy się tylko oszczędzoną paszą. ';
        if (vals[3] > 0 && vals[1] > 0) note += 'W tym stadzie 0,05 kg lepszego wykorzystania paszy jest warte tyle, co obniżenie kosztu leków o ' + fmt(vals[1] / vals[3], 2) + ' zł na sztukę.';
        return note;
      },
      cmp: function (b, r) {
        var sA = 1 - r.A.mort / 100, sB = 1 - r.B.mort / 100;
        return [
          ['Przyrost dzienny, g', fmt(r.A.adg), fmt(r.B.adg)],
          [T ? 'Długość tuczu, dni' : 'Długość odchowu, dni', fmt(r.A.days), fmt(r.B.days)],
          ['Zużycie paszy, kg/kg', fmt(r.A.fcr, 2), fmt(r.B.fcr, 2)],
          ['Upadki, %', fmt(r.A.mort, 1), fmt(r.B.mort, 1)],
          [T ? 'Tuczniki sprzedane rocznie' : 'Warchlaki odchowane rocznie', fmt(r.A.pigs * sA), fmt(r.B.pigs * sB)],
          ['Nadwyżka na sztukę, zł', fmt(r.A.parts.margin, 2), fmt(r.B.parts.margin, 2)],
          ['Nadwyżka roczna po koszcie zmiany, zł', fmt(year(r.A.annual)), fmt(year(r.B.annual))]
        ];
      },
      beFmt: function (b, be) {
        return [
          ['Przyrost dzienny wyższy o', be.dAdg == null ? 'poza zasięgiem' : fmt(ceilTo(be.dAdg, 1)) + ' g'],
          ['Zużycie paszy niższe o', be.dFcr == null ? 'poza zasięgiem' : fmt(ceilTo(be.dFcr, 0.01), 2) + ' kg/kg'],
          ['Upadki niższe o', be.dMort == null ? 'poza zasięgiem (dziś ' + fmt(b.mort, 1) + '%)' : fmt(ceilTo(be.dMort, 0.1), 1) + ' pkt proc.'],
          ['Koszt leków niższy o', be.dVet == null ? 'poza zasięgiem (dziś ' + fmt(b.vet, 2) + ' zł)' : fmt(ceilTo(be.dVet, 0.1), 1) + ' zł/szt.']
        ];
      },
      ind: function (b, r) {
        return [['Przyrost dzienny, g', r.A.adg, 0], [T ? 'Długość tuczu, dni' : 'Długość odchowu, dni', r.A.days, 0], ['Zużycie paszy, kg/kg', r.A.fcr, 2], ['Upadki, %', r.A.mort, 1]];
      },
      ranges: T
        ? [['adg', 500, 1200, 'przyrost dzienny'], ['fcr', 2.2, 3.8, 'zużycie paszy'], ['mort', 0, 10, 'upadki'], ['wi', 15, 50, 'masa przy wstawieniu'], ['wo', 90, 150, 'masa przy sprzedaży']]
        : [['adg', 250, 700, 'przyrost dzienny'], ['fcr', 1.2, 2.4, 'zużycie paszy'], ['mort', 0, 10, 'upadki'], ['wi', 4, 12, 'masa przy wstawieniu'], ['wo', 18, 45, 'masa na koniec odchowu']],
      sens: function (b) {
        return [[T ? 'Cena żywca niższa o 10%' : 'Wartość warchlaka niższa o 10%', Object.assign({}, b, { price: b.price * 0.9 })],
          ['Cena paszy wyższa o 10%', Object.assign({}, b, { feedPrice: b.feedPrice * 1.1 })]];
      },
      explain: function (b, a) {
        if (b.refill) return null;
        var x = Model.explainGrow(b, a), corr = ' × ' + fmt(x.load, 3) + ' (poprawka na upadki)';
        return [
          ['+10 g przyrostu', 'okres krótszy o ' + fmt(x.dDays, 2) + ' dnia × ' + fmt(x.perDay, 2) + ' zł za dzień (' + fmt(a.fm, 2) + ' kg paszy bytowej i koszty dzienne) × ' + fmt(b.n) + ' szt.' + corr, x.adg],
          ['−0,05 kg paszy na kg', '0,05 kg × ' + fmt(x.gain, 1) + ' kg przyrostu × ' + fmt(b.feedPrice / 1000, 2) + ' zł za kg paszy × ' + fmt(b.n) + ' szt.' + corr, x.fcr],
          ['−' + fmt(100 * x.dm, 1) + ' pkt proc. upadków', fmt(b.n * x.dm, 1) + ' szt. więcej sprzedanych × ' + fmt(x.saved, 2) + ' zł (sprzedaż minus pasza i dni, których padła sztuka nie zużyła)', x.mort],
          ['−' + fmt(x.dv, 2) + ' zł leków', fmt(x.dv, 2) + ' zł × ' + fmt(b.n) + ' szt.', x.vet]
        ];
      },
      evidence: function () {
        var P17 = '<a href="https://doi.org/10.1111/zph.12283">Postma i in. 2017</a>';
        var RG16 = '<a href="https://doi.org/10.1016/j.prevetmed.2016.05.001">Rojo-Gimeno i in. 2016</a>';
        var C17 = '<a href="https://doi.org/10.1016/j.prevetmed.2017.05.023">Collineau i in. 2017</a>';
        if (T) return { fill: { dAdg: '5,9', dMort: '1,1' }, html: '<p><strong>Co obserwowano w badaniach.</strong> We flamandzkim programie planów profilaktyki zużycie antybiotyków od urodzenia do uboju spadło o 52% (61 stad, ' + P17 + '). W porównaniu ze stadami kontrolnymi (metoda różnicy różnic) przyrost dzienny w tuczu wzrósł o 5,9 g (błąd standardowy 3,4 g, wynik nieistotny statystycznie), a upadki w tuczu spadły o 1,1 punktu procentowego (błąd standardowy 0,5) (' + RG16 + '). W 70 fermach z czterech krajów przyrosty, wykorzystanie paszy i upadki w tuczu nie zmieniły się istotnie przy mniejszym leczeniu (' + C17 + ').</p><p>To średnie z wielu stad i z programów obejmujących kilka zmian naraz. W części ekonomicznej drugiego badania (33 fermy) mediana wyniku była lekko dodatnia, ale 15 ferm straciło na zmianach. Nie są to prognozy dla jednego gospodarstwa.</p>' };
        return { fill: null, html: '<p><strong>Co obserwowano w badaniach.</strong> W 68 fermach z czterech krajów leczenie warchlaków spadło o 54% po wdrożeniu planów profilaktyki, a większość ocen częstości chorób się nie zmieniła (<a href="https://doi.org/10.1186/s40813-020-0145-6">Raasch i in. 2020</a>). W 18 z tych ferm część antybiotyków zastąpiono leczniczym tlenkiem cynku w paszy, którego to zastosowania już się nie dopuszcza. Upadki warchlaków się nie zmieniły (mediana 2,2% przed i 2,1% po), przyrostów w odchowie nie podano (Collineau 2016, praca doktorska).</p><p>To średnie z wielu stad. Nie są prognozą dla jednego gospodarstwa.</p>' };
      },
      vetLine: function (b, r) { return 'Leki i weterynaria: ' + fmt(b.vet, 2) + ' zł/szt., ' + fmt(100 * r.A.parts.vet / r.A.parts.cost, 1) + '% kosztów sztuki'; }
    };
  }
  function sowStage() {
    return {
      id: 'lochy', grow: false, name: 'Lochy',
      baseKeys: ['n', 'lsy', 'lb', 'mort', 'value', 'cPig', 'feedKg', 'feedPrice', 'vet', 'other'],
      groups: [
        { title: 'Produkcja', fields: [
          ['n', 'Lochy w stadzie', 'szt.', 'numeric'],
          ['lsy', 'Mioty od lochy rocznie', 'miotu'],
          ['lb', 'Prosięta żywo urodzone w miocie', 'szt.'],
          ['mort', 'Upadki prosiąt do odsadzenia', '%']
        ] },
        { title: 'Ceny i koszty', fields: [
          ['value', 'Wartość prosięcia odsadzonego', 'zł/szt.'],
          ['cPig', 'Koszt zmienny prosięcia: pasza, szczepienia', 'zł/szt.'],
          ['feedKg', 'Pasza na lochę rocznie', 'kg'],
          ['feedPrice', 'Cena paszy dla loch', 'zł/t'],
          ['vet', 'Leki, szczepienia, weterynaria na lochę rocznie', 'zł'],
          ['other', 'Pozostałe koszty na lochę rocznie', 'zł']
        ] }
      ],
      req: [['n', 'liczba loch'], ['lsy', 'mioty od lochy rocznie'], ['lb', 'prosięta żywo urodzone w miocie'], ['value', 'wartość prosięcia odsadzonego']],
      costKey: 'costPerUnit', costField: ['costPerUnit', 'Koszt na lochę rocznie', 'zł'],
      effects: [
        ['dLb', 'Prosięta żywo urodzone w miocie, więcej o', 'szt.', 0.1, 1],
        ['dMort', 'Upadki prosiąt do odsadzenia niższe o', 'pkt proc.', 0.5, 1],
        ['dLsy', 'Mioty od lochy rocznie, więcej o', 'miotu', 0.01, 2],
        ['dVet', 'Koszt leków na lochę niższy o', 'zł', 5, 0]
      ],
      levers: [
        { key: 'dLb', step: 0.1, label: 'Żywo urodzone w miocie: więcej o 0,1 prosięcia', short: '+0,1 prosięcia żywo urodzonego w miocie' },
        { key: 'dMort', step: 1, label: 'Upadki prosiąt niższe o 1 punkt procentowy', short: '−1 pkt proc. upadków prosiąt' },
        { key: 'dLsy', step: 0.05, label: 'Mioty od lochy rocznie: więcej o 0,05', short: '+0,05 miotu od lochy rocznie' },
        { key: 'dVet', step: 10, label: 'Koszt leków niższy o 10 zł na lochę', short: '−10 zł leków na lochę' }
      ],
      contrib: { dLb: 'Więcej prosiąt żywo urodzonych', dMort: 'Mniej upadków prosiąt', dLsy: 'Więcej miotów w roku', dVet: 'Niższy koszt leków' },
      read: function (s) {
        return { n: P(s.n), lsy: P(s.lsy), lb: P(s.lb), mort: P(s.mort), value: P(s.value), cPig: Z(s.cPig), feedKg: Z(s.feedKg), feedPrice: Z(s.feedPrice), vet: Z(s.vet), other: Z(s.other) };
      },
      other: function () { return []; },
      assump: function () { return { fmAuto: NaN, lung: 3.7 }; },
      run: function (b, a, ch) { return Model.runSow(b, ch); },
      max: function (b, key) { return key === 'dLb' ? 4 : key === 'dLsy' ? 0.6 : key === 'dMort' ? b.mort : b.vet; },
      cap: function (b, key) { return key === 'dMort' ? b.mort : key === 'dVet' ? b.vet : Infinity; },
      noVet: function (b) { return !(b.vet > 0); },
      today: function (b, a, r) {
        var p = r.A.parts;
        return {
          rows: [
            ['Prosięta odsadzone od lochy rocznie', fmt(p.w, 1)],
            ['Prosięta odsadzone w stadzie rocznie', fmt(b.n * p.w)],
            ['Nadwyżka na lochę rocznie', fmt(p.margin) + ' zł', p.margin < 0],
            ['Nadwyżka roczna', zlY(r.A.annual), r.A.annual < 0]
          ],
          hint: 'Nadwyżka to wartość odsadzonych prosiąt minus pasza loch, koszty zmienne prosiąt, leki i pozostałe wpisane koszty. Bez kosztów stałych.',
          segsTitle: 'Koszt jednej lochy rocznie',
          segs: [['Pasza loch', p.feed, '--s1'], ['Koszty zmienne prosiąt', p.piglet, '--s2'], ['Pozostałe koszty', p.other, '--s3'], ['Leki, szczepienia, weterynaria', p.vet, '--s4']],
          note: p.cost > 0 ? 'Na lochę rocznie. Prosięta dają ' + fmt(p.revenue) + ' zł, wpisane koszty to ' + fmt(p.cost) + ' zł. Leki i weterynaria stanowią ' + fmt(100 * p.vet / p.cost, 1) + '% kosztów.' : 'Wpisz koszty, żeby zobaczyć ich strukturę.',
          vetShare: p.cost > 0 ? 100 * p.vet / p.cost : NaN
        };
      },
      leverNote: function (b) {
        return 'Jedno prosię odsadzone więcej od każdej lochy rocznie jest warte w tym stadzie ' + zlY(b.n * (b.value - b.cPig)) + '. Rachunek nie dolicza dodatkowej paszy lochy przy większej liczbie miotów.';
      },
      cmp: function (b, r) {
        return [
          ['Żywo urodzone w miocie', fmt(r.A.lb, 1), fmt(r.B.lb, 1)],
          ['Mioty od lochy rocznie', fmt(r.A.lsy, 2), fmt(r.B.lsy, 2)],
          ['Upadki prosiąt, %', fmt(r.A.mort, 1), fmt(r.B.mort, 1)],
          ['Odsadzone od lochy rocznie', fmt(r.A.parts.w, 1), fmt(r.B.parts.w, 1)],
          ['Odsadzone w stadzie rocznie', fmt(b.n * r.A.parts.w), fmt(b.n * r.B.parts.w)],
          ['Nadwyżka na lochę, zł', fmt(r.A.parts.margin), fmt(r.B.parts.margin)],
          ['Nadwyżka roczna po koszcie zmiany, zł', fmt(year(r.A.annual)), fmt(year(r.B.annual))]
        ];
      },
      beFmt: function (b, be) {
        return [
          ['Żywo urodzone w miocie, więcej o', be.dLb == null ? 'poza zasięgiem' : fmt(ceilTo(be.dLb, 0.01), 2) + ' szt.'],
          ['Upadki prosiąt niższe o', be.dMort == null ? 'poza zasięgiem (dziś ' + fmt(b.mort, 1) + '%)' : fmt(ceilTo(be.dMort, 0.1), 1) + ' pkt proc.'],
          ['Mioty od lochy rocznie, więcej o', be.dLsy == null ? 'poza zasięgiem' : fmt(ceilTo(be.dLsy, 0.01), 2)],
          ['Koszt leków na lochę niższy o', be.dVet == null ? 'poza zasięgiem (dziś ' + fmt(b.vet) + ' zł)' : fmt(ceilTo(be.dVet, 1)) + ' zł']
        ];
      },
      ind: function (b, r) {
        return [['Żywo urodzone w miocie', r.A.lb, 1], ['Mioty od lochy rocznie', r.A.lsy, 2], ['Upadki prosiąt, %', r.A.mort, 1], ['Odsadzone od lochy rocznie', r.A.parts.w, 1]];
      },
      ranges: [['lsy', 1.8, 2.6, 'mioty od lochy rocznie'], ['lb', 9, 20, 'żywo urodzone w miocie'], ['mort', 3, 30, 'upadki prosiąt']],
      sens: function (b) { return [['Wartość prosięcia niższa o 10%', Object.assign({}, b, { value: b.value * 0.9 })]]; },
      explain: function (b) {
        var surv = 1 - b.mort / 100, v = b.value - b.cPig, tail = ' × ' + fmt(b.n) + ' loch × ' + fmt(v, 2) + ' zł (wartość prosięcia minus jego koszt zmienny)';
        var dm = Math.min(1, b.mort), dv = Math.min(10, b.vet);
        return [
          ['+0,1 żywo urodzonego', '0,1 × ' + fmt(b.lsy, 2) + ' miotu × ' + fmt(100 * surv, 1) + '% przeżywalności' + tail, 0.1 * b.lsy * surv * b.n * v],
          ['−' + fmt(dm, 1) + ' pkt proc. upadków', fmt(b.lb, 1) + ' prosięcia × ' + fmt(b.lsy, 2) + ' miotu × ' + fmt(dm, 1) + ' pkt proc.' + tail, b.lb * b.lsy * dm / 100 * b.n * v],
          ['+0,05 miotu', '0,05 × ' + fmt(b.lb, 1) + ' prosięcia × ' + fmt(100 * surv, 1) + '% przeżywalności' + tail, 0.05 * b.lb * surv * b.n * v],
          ['−' + fmt(dv) + ' zł leków', fmt(dv) + ' zł × ' + fmt(b.n) + ' loch', dv * b.n]
        ];
      },
      evidence: function (b) {
        var worth = (b.n > 0 && b.value > 0) ? ' W tym stadzie taki wzrost byłby wart około ' + zlY(1.1 * b.n * (b.value - b.cPig)) + ' rocznie.' : '';
        return { fill: null, html: '<p><strong>Co obserwowano w badaniach.</strong> W 61 stadach flamandzkich po wdrożeniu planów profilaktyki liczba prosiąt odsadzonych od lochy rocznie wzrosła o 1,1, a zużycie antybiotyków u zwierząt hodowlanych spadło o 32% (<a href="https://doi.org/10.1111/zph.12283">Postma i in. 2017</a>).' + worth + '</p><p>To średnia z wielu stad. Nie jest prognozą dla jednego gospodarstwa.</p>' };
      },
      vetLine: function (b, r) { return 'Leki i weterynaria: ' + fmt(b.vet) + ' zł na lochę rocznie' + (r.A.parts.cost > 0 ? ', ' + fmt(100 * r.A.parts.vet / r.A.parts.cost, 1) + '% wpisanych kosztów' : ''); }
    };
  }
  var ST = { tucz: growStage('tucz'), odchow: growStage('odchow'), lochy: sowStage() };
  function cur() { return ST[state.stage]; }

  /* ---------- stan ---------- */
  var state;
  function blankStage(ad) {
    var base = {}, change = { name: '', oneOff: '', years: '5' };
    ad.baseKeys.forEach(function (k) { base[k] = ''; });
    if (ad.grow) { base.refill = false; base.emptyDays = '7'; }
    change[ad.costKey] = '';
    ad.effects.forEach(function (e) { change[e[0]] = ''; });
    if (ad.id === 'tucz') { change.lungFrom = ''; change.lungTo = ''; }
    return { base: base, change: change };
  }
  function blank() {
    var st = {};
    STAGES.forEach(function (id) { st[id] = blankStage(ST[id]); });
    return { v: 2, ex: false, tab: 'stado', stage: 'tucz', st: st,
      assump: { k: '50', fm: '', lung: '3,7' },
      batch: { name: '', n: '', days: '', rows: [{ reason: 'resp', animals: '', days: '', mode: 'group', week: '' }] },
      check: {}, pick: {}, farm: '', snap: null, bio: { ext: '', int: '' } };
  }
  function example() {
    var s = blank();
    s.ex = true;
    var t = s.st.tucz, o = s.st.odchow, l = s.st.lochy;
    Object.assign(t.base, { n: '1000', wi: '30', wo: '120', adg: '850', fcr: '2,80', mort: '3,0', price: '4,80', feedPrice: '1150', weaner: '200', vet: '18', dayCost: '0,40' });
    Object.assign(t.change, { name: 'Szczepienie i poprawa wentylacji', costPerPig: '3', oneOff: '10000', years: '5', dAdg: '5,9', dFcr: '', dMort: '0,6', dVet: '3' });
    Object.assign(o.base, { n: '2600', wi: '7', wo: '30', adg: '430', fcr: '1,70', mort: '2,5', exitValue: '200', feedPrice: '1700', weaner: '100', vet: '10', dayCost: '0,15', emptyDays: '5' });
    Object.assign(o.change, { name: 'Lepsze warunki odsadzenia', costPerPig: '1', oneOff: '8000', years: '5', dAdg: '10', dFcr: '', dMort: '0,5', dVet: '2' });
    Object.assign(l.base, { n: '100', lsy: '2,30', lb: '13,5', mort: '13', value: '100', cPig: '25', feedKg: '1200', feedPrice: '1100', vet: '150', other: '400' });
    Object.assign(l.change, { name: 'Nadzór nad porodami i siara', costPerUnit: '40', oneOff: '', years: '5', dLb: '', dMort: '2', dLsy: '', dVet: '10' });
    s.batch = { name: 'Tucz, wstawienie wrześniowe', n: '500', days: '106', rows: [
      { reason: 'resp', animals: '500', days: '5', mode: 'group', week: '3' },
      { reason: 'resp', animals: '30', days: '3', mode: 'ind', week: '5' },
      { reason: 'other', animals: '12', days: '3', mode: 'ind', week: '9' }
    ] };
    s.check = { 8: 'fix', 23: 'fix', 32: 'fix', 27: 'ok', 28: 'ok', 2: 'fix' };
    s.pick = { 8: true, 23: true };
    return s;
  }
  function merge(s) {
    var b = blank();
    if (s && s.v === 1 && s.base) { s = { v: 2, st: { tucz: { base: s.base, change: s.change } }, assump: s.assump, batch: s.batch, check: s.check, pick: s.pick, farm: s.farm, ex: s.ex, tab: s.tab }; }
    if (!s || s.v !== 2) return null;
    STAGES.forEach(function (id) {
      var src = s.st && s.st[id];
      if (!src) return;
      ['base', 'change'].forEach(function (part) {
        for (var f in b.st[id][part]) if (src[part] && src[part][f] !== undefined && src[part][f] !== null) b.st[id][part][f] = typeof b.st[id][part][f] === 'boolean' ? !!src[part][f] : String(src[part][f]);
      });
    });
    ['k', 'fm', 'lung'].forEach(function (f) { if (s.assump && s.assump[f] != null) b.assump[f] = String(s.assump[f]); });
    if (s.batch) {
      ['name', 'n', 'days'].forEach(function (f) { if (s.batch[f] != null) b.batch[f] = String(s.batch[f]); });
      if (Array.isArray(s.batch.rows)) {
        b.batch.rows = s.batch.rows.map(function (r) {
          return { reason: REASON[r.reason] ? r.reason : 'other', animals: String(r.animals == null ? '' : r.animals), days: String(r.days == null ? '' : r.days), mode: r.mode === 'group' ? 'group' : 'ind', week: String(r.week == null ? '' : r.week) };
        });
      }
    }
    var id;
    if (s.check) for (id in s.check) if (ITEM[id] && (s.check[id] === 'ok' || s.check[id] === 'fix')) b.check[id] = s.check[id];
    if (s.pick) for (id in s.pick) if (ITEM[id] && s.pick[id]) b.pick[id] = true;
    b.farm = s.farm ? String(s.farm) : '';
    if (s.bio) { b.bio.ext = s.bio.ext == null ? '' : String(s.bio.ext); b.bio.int = s.bio.int == null ? '' : String(s.bio.int); }
    if (s.snap && Array.isArray(s.snap.rows)) b.snap = { date: String(s.snap.date || ''), stage: STAGES.indexOf(s.snap.stage) >= 0 ? s.snap.stage : 'tucz',
      rows: s.snap.rows.map(function (r) { return [String(r[0]), Number(r[1]), Number(r[2]) || 0]; }) };
    b.ex = !!s.ex;
    b.tab = TABS.indexOf(s.tab) >= 0 ? s.tab : 'stado';
    b.stage = STAGES.indexOf(s.stage) >= 0 ? s.stage : 'tucz';
    return b;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* pamięć przeglądarki niedostępna */ } }
  function load() {
    try {
      var raw = localStorage.getItem(KEY) || localStorage.getItem('rzs-v1');
      if (raw) return merge(JSON.parse(raw));
    } catch (e) { /* pamięć przeglądarki niedostępna */ }
    return null;
  }
  function setPath(path, val) {
    var p = path.split('.'), o = state;
    for (var i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val;
  }
  function getPath(path) {
    var p = path.split('.'), o = state;
    for (var i = 0; i < p.length && o != null; i++) o = o[p[i]];
    return o;
  }
  function fillInputs() {
    var els = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < els.length; i++) {
      var v = getPath(els[i].getAttribute('data-bind'));
      if (els[i].type === 'checkbox') els[i].checked = !!v; else els[i].value = v == null ? '' : v;
    }
  }
  function check(ad, b) {
    var missing = [];
    ad.req.forEach(function (r) { if (!(b[r[0]] > 0)) missing.push(r[1]); });
    if (!(b.mort >= 0 && b.mort < 100)) missing.push('upadki (0–99%)');
    var other = ad.other(b);
    return { ok: !missing.length && !other.length, missing: missing, other: other };
  }
  function readChange(ad) {
    var c = state.st[ad.id].change, y = P(c.years), ch = { oneOff: Z(c.oneOff), years: y > 0 ? y : 1 };
    ch[ad.costKey] = Z(c[ad.costKey]);
    ad.effects.forEach(function (e) { ch[e[0]] = Z(c[e[0]]); });
    return ch;
  }
  function readSignal() {
    var bt = state.batch;
    var rows = bt.rows.map(function (r) { return { reason: r.reason, animals: Z(r.animals), days: Z(r.days), mode: r.mode, week: Z(r.week) }; });
    return { n: P(bt.n), days: P(bt.days), res: Model.signal(Z(bt.n), Z(bt.days), rows) };
  }

  /* ---------- pola formularza zależne od etapu ---------- */
  function fieldHtml(path, f) {
    var id = 'f-' + path.replace(/\./g, '-') + '-' + f[0];
    return '<div class="field' + (f[4] ? ' wide' : '') + '"><label for="' + id + '">' + esc(f[1]) + '</label><div class="inp"><input id="' + id + '" data-bind="' + path + '.' + f[0] +
      '" inputmode="' + (f[3] || 'decimal') + '" autocomplete="off"><span class="u">' + esc(f[2]) + '</span></div></div>';
  }
  function stepHtml(path, e) {
    var id = 'f-' + path.replace(/\./g, '-') + '-' + e[0];
    var btn = function (sign, label) {
      return '<button type="button" class="sb" data-act="step" data-for="' + id + '" data-step="' + (sign * e[3]) + '" data-dec="' + e[4] + '" aria-label="' + label + '">' + (sign < 0 ? '−' : '+') + '</button>';
    };
    return '<div class="field wide"><label for="' + id + '">' + esc(e[1]) + '</label><div class="stepper">' + btn(-1, 'Mniej') +
      '<div class="inp"><input id="' + id + '" data-bind="' + path + '.' + e[0] + '" inputmode="decimal" autocomplete="off"><span class="u">' + esc(e[2]) + '</span></div>' + btn(1, 'Więcej') + '</div></div>';
  }
  function renderStage() {
    var ad = cur(), bp = 'st.' + ad.id + '.base', cp = 'st.' + ad.id + '.change';
    var bs = document.querySelectorAll('button[data-act="stage"]');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(bs[i].getAttribute('data-stage') === ad.id));
    var h = ad.groups.map(function (g) {
      return '<h2>' + esc(g.title) + '</h2><div class="fields">' + g.fields.map(function (f) { return fieldHtml(bp, f); }).join('') + '</div>';
    }).join('');
    if (ad.grow) {
      h += '<label class="chk" for="b-refill"><input type="checkbox" id="b-refill" data-bind="' + bp + '.refill"><span>Krótszy okres pozwala wstawić więcej sztuk w roku. Zaznacz, jeśli produkcję ogranicza liczba stanowisk, a nie dostępność zwierząt.</span></label>' +
        '<div class="fields" id="empty-wrap">' + fieldHtml(bp, ['emptyDays', 'Przerwa między cyklami', 'dni', 'numeric']) + '</div>';
    }
    $('b-fields').innerHTML = h;
    $('c-fields').innerHTML =
      '<div class="fields"><div class="field wide"><label for="c-name">Co ma się zmienić</label><input class="txt" id="c-name" data-bind="' + cp + '.name" autocomplete="off" placeholder="np. szczepienie, wentylacja, opieka przy porodzie"></div></div>' +
      '<h3>Koszt</h3><div class="fields">' + fieldHtml(cp, ad.costField) + fieldHtml(cp, ['oneOff', 'Inwestycja jednorazowa', 'zł']) + fieldHtml(cp, ['years', 'Inwestycja rozłożona na', 'lat', 'numeric']) + '</div>' +
      '<h3>Spodziewany efekt</h3><p class="lead">Ostrożny szacunek, najlepiej uzgodniony z lekarzem weterynarii opiekującym się stadem.</p>' +
      '<div class="fields">' + ad.effects.map(function (e) { return stepHtml(cp, e); }).join('') + '</div>';
    $('lung').hidden = ad.id !== 'tucz';
    $('stage-name').textContent = ad.name;
    fillInputs();
  }

  /* ---------- krok 1 ---------- */
  function bars(items) {
    var max = 0;
    items.forEach(function (it) { max = Math.max(max, Math.abs(it.v)); });
    return items.map(function (it) {
      var w = max > 0 ? Math.max(1, Math.round(100 * Math.abs(it.v) / max)) : 0;
      return '<div class="val"><div class="val-h"><span>' + esc(it.label) + '</span><strong>' + esc(it.text) + '</strong></div>' +
        '<div class="bar"><i class="' + (it.v < 0 ? 'neg' : '') + '" style="width:' + w + '%"></i></div></div>';
    }).join('');
  }
  function leverValues(ad, b, a) {
    return ad.levers.map(function (l) {
      var ch = {}; ch[l.key] = Math.min(l.step, ad.cap(b, l.key));
      return ad.run(b, a, ch).net;
    });
  }
  function rowsHtml(rows) {
    return rows.map(function (x) { return '<div class="row"><span>' + esc(x[0]) + '</span><strong' + (x[2] ? ' class="bad"' : '') + '>' + esc(x[1]) + '</strong></div>'; }).join('');
  }
  function paintStado(ad, b, a, v) {
    $('ex-banner').hidden = !state.ex;
    var ew = $('empty-wrap'); if (ew) ew.hidden = !state.st[ad.id].base.refill;
    $('a-fm').placeholder = isFinite(a.fmAuto) ? fmt(a.fmAuto, 2) : '';
    if (!v.ok) {
      var h = '<p><strong>Uzupełnij dane, żeby zobaczyć wynik.</strong></p>';
      if (v.missing.length) h += '<p>Brakuje: ' + esc(v.missing.join(', ')) + '.</p>';
      v.other.forEach(function (t) { h += '<p>' + esc(t) + '</p>'; });
      $('b-msg').innerHTML = h; $('b-msg').hidden = false; $('b-out').hidden = true; $('b-warn').hidden = true;
      return null;
    }
    $('b-msg').hidden = true; $('b-out').hidden = false;
    var r = ad.run(b, a, {}), t = ad.today(b, a, r);
    $('today').innerHTML = rowsHtml(t.rows);
    $('today-hint').textContent = t.hint;
    $('segs-title').textContent = t.segsTitle;
    var total = 0; t.segs.forEach(function (s) { total += s[1]; });
    $('stack').innerHTML = total > 0 ? t.segs.map(function (s) { return '<i style="width:' + (100 * s[1] / total).toFixed(2) + '%;background:var(' + s[2] + ')"></i>'; }).join('') : '';
    $('legend').innerHTML = t.segs.map(function (s) {
      return '<li><i style="background:var(' + s[2] + ')"></i><span>' + esc(s[0]) + '</span><b>' + fmt(s[1], ad.grow ? 2 : 0) + ' zł</b><em>' + (total > 0 ? fmt(100 * s[1] / total) + '%' : '') + '</em></li>';
    }).join('');
    $('stack-note').textContent = t.note;
    var vals = leverValues(ad, b, a);
    $('vals').innerHTML = bars(ad.levers.map(function (l, i) {
      var none = l.key === 'dVet' && ad.noVet(b);
      return { label: l.label, v: vals[i], text: none ? 'wpisz koszt leków' : zlYs(vals[i]) };
    }));
    $('vals-note').textContent = ad.leverNote(b, vals);
    var odd = [];
    ad.ranges.forEach(function (g) { var x = b[g[0]]; if (isFinite(x) && (x < g[1] || x > g[2])) odd.push(g[3] + ' (' + fmt(x, x < 10 ? 2 : 0) + ')'); });
    $('b-warn').hidden = !odd.length;
    $('b-warn').innerHTML = odd.length ? '<p><strong>Nietypowe wartości.</strong> Sprawdź, czy nie ma pomyłki: ' + esc(odd.join(', ')) + '.</p>' : '';
    var ex = ad.explain(b, a);
    $('calc-in').innerHTML = ex
      ? ex.map(function (x) { return '<p><strong>' + esc(x[0]) + ':</strong> ' + esc(x[1]) + ' = ' + esc(zlY(x[2])) + '</p>'; }).join('')
      : '<p>Przy zaznaczonej opcji dodatkowych wstawień wartość krótszego okresu obejmuje też większą liczbę sztuk w roku, dlatego rachunku nie da się rozpisać jednym działaniem. Odznacz opcję, żeby zobaczyć rozpisanie.</p>';
    return { r: r, vals: vals, t: t };
  }

  /* ---------- krok 2 ---------- */
  function paintZmiana(ad, b, a, ok) {
    var c = state.st[ad.id].change;
    if (ad.id === 'tucz') {
      var lf = P(c.lungFrom), lt = Z(c.lungTo);
      var lungG = (lf > 0 && lf > lt) ? a.lung * (lf - lt) : NaN;
      $('lung-out').textContent = isFinite(lungG)
        ? 'Szacunkowo ' + fmt(lungG) + ' g wyższego przyrostu dziennie (' + fmt(a.lung, 1) + ' g na każdy 1% płuc). Wynik orientacyjny.'
        : 'Wpisz oba odsetki. Cel musi być niższy niż stan dzisiejszy.';
    }
    var ev = ad.evidence(b);
    $('evid').innerHTML = ev.html + (ev.fill ? '<div class="actions" style="margin-top:10px"><button type="button" class="btn ghost small" data-act="evidence">Wstaw te wartości jako spodziewany efekt</button></div>' : '');
    if (!ok) { $('c-msg').hidden = false; $('c-out').hidden = true; return null; }
    $('c-msg').hidden = true; $('c-out').hidden = false;
    var ch = readChange(ad), r = ad.run(b, a, ch);
    var active = ad.effects.filter(function (e) { return ch[e[0]]; });
    $('c-kicker').textContent = c.name ? 'Wynik netto rocznie: ' + c.name : 'Wynik netto rocznie';
    $('c-net').textContent = zlYs(r.net);
    $('c-net').className = 'big ' + (year(r.net) > 0 ? 'good' : year(r.net) < 0 ? 'bad' : '');
    $('c-gross').textContent = zlYs(r.gross);
    $('c-costy').textContent = zlY(r.B.cost);
    $('c-roi-row').hidden = !(r.B.cost > 0);
    $('c-roi').textContent = r.B.cost > 0 ? fmt(Math.max(0, r.gross) / r.B.cost, 2) + ' zł' : '';
    $('c-pay-row').hidden = !(ch.oneOff > 0);
    if (ch.oneOff > 0) {
      var yearly = r.gross - r.B.costVar;
      if (yearly > 0) {
        var months = Math.ceil(12 * ch.oneOff / yearly);
        $('c-pay').textContent = months <= 240 ? 'po ' + months + ' mies.' : 'po ponad 20 latach';
      } else { $('c-pay').textContent = 'brak zwrotu'; }
    }
    $('cmp').innerHTML = ad.cmp(b, r).map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td>' + x[1] + '</td><td>' + x[2] + '</td></tr>'; }).join('');
    if (active.length) {
      $('contrib').innerHTML = bars(active.map(function (e) {
        var one = {}; one[e[0]] = ch[e[0]];
        var g = ad.run(b, a, one).net;
        return { label: ad.contrib[e[0]], v: g, text: zlYs(g) };
      })) + '<p class="hint">Każda pozycja policzona osobno. Suma może się nieznacznie różnić od korzyści łącznej.</p>';
    } else {
      $('contrib').innerHTML = '<p class="hint">Wpisz spodziewany efekt, żeby zobaczyć, z czego składa się korzyść.</p>';
    }
    var be = null;
    if (ch[ad.costKey] > 0 || ch.oneOff > 0) {
      be = {};
      ad.effects.forEach(function (e) {
        be[e[0]] = Model.breakEven(function (x) {
          var t = { oneOff: ch.oneOff, years: ch.years }; t[ad.costKey] = ch[ad.costKey]; t[e[0]] = x;
          return ad.run(b, a, t).net;
        }, ad.max(b, e[0]));
      });
      $('be-lead').textContent = 'Koszt zmiany zwróci się, jeśli nastąpi co najmniej jedna z tych popraw, przy pozostałych wskaźnikach bez zmian.';
      $('be').innerHTML = rowsHtml(ad.beFmt(b, be));
    } else {
      $('be-lead').textContent = 'Wpisz koszt zmiany, żeby zobaczyć, jaka poprawa go zwraca.';
      $('be').innerHTML = '';
    }
    var netWith = function (bb, f) {
      var t = { oneOff: ch.oneOff, years: ch.years }; t[ad.costKey] = ch[ad.costKey];
      ad.effects.forEach(function (e) { t[e[0]] = ch[e[0]] * f; });
      return ad.run(bb, a, t).net;
    };
    var rob = null;
    if (active.length) {
      var rr = [['Połowa spodziewanego efektu', netWith(b, 0.5)]];
      ad.sens(b).forEach(function (x) { rr.push([x[0], netWith(x[1], 1)]); });
      $('rob').innerHTML = rr.map(function (x) { return '<div class="row"><span>' + esc(x[0]) + '</span><strong class="' + (year(x[1]) < 0 ? 'bad' : '') + '">' + esc(zlYs(x[1])) + '</strong></div>'; }).join('');
      if (r.B.cost > 0) {
        if (r.net < 0) rob = 'Zmiana nie zwraca się nawet przy pełnym spodziewanym efekcie.';
        else { var fr = Model.breakEven(function (f) { return netWith(b, f); }, 1); rob = 'Zmiana zwraca się, jeśli uda się osiągnąć co najmniej ' + fmt(Math.ceil(100 * fr - 1e-9)) + '% spodziewanego efektu.'; }
      } else { rob = 'Nie wpisano kosztu zmiany, więc każdy efekt jest korzyścią.'; }
      $('rob-lead').textContent = rob + ' Wynik netto rocznie w gorszych warunkach:';
    } else {
      $('rob').innerHTML = ''; $('rob-lead').textContent = 'Wpisz spodziewany efekt, żeby sprawdzić, jak wynik znosi gorsze warunki.';
    }
    return { r: r, ch: ch, be: be, active: active, rob: rob };
  }

  /* ---------- krok 3 ---------- */
  function renderRows() {
    var h = state.batch.rows.map(function (r, i) {
      var opts = REASONS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === r.reason ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      return '<div class="trow">' +
        '<div class="field"><label for="r' + i + '-reason">Powód</label><select id="r' + i + '-reason" data-row="reason" data-i="' + i + '">' + opts + '</select></div>' +
        '<div class="field"><label for="r' + i + '-mode">Sposób</label><select id="r' + i + '-mode" data-row="mode" data-i="' + i + '">' +
          '<option value="group"' + (r.mode === 'group' ? ' selected' : '') + '>Grupowo</option>' +
          '<option value="ind"' + (r.mode !== 'group' ? ' selected' : '') + '>Indywidualnie</option></select></div>' +
        '<div class="field"><label for="r' + i + '-animals">Leczonych zwierząt</label><div class="inp"><input id="r' + i + '-animals" data-row="animals" data-i="' + i + '" inputmode="numeric" autocomplete="off" value="' + esc(r.animals) + '"><span class="u">szt.</span></div></div>' +
        '<div class="field"><label for="r' + i + '-days">Dni leczenia</label><div class="inp"><input id="r' + i + '-days" data-row="days" data-i="' + i + '" inputmode="numeric" autocomplete="off" value="' + esc(r.days) + '"><span class="u">dni</span></div></div>' +
        '<div class="field wide"><label for="r' + i + '-week">Tydzień od wstawienia, w którym zaczęto leczenie</label><div class="inp"><input id="r' + i + '-week" data-row="week" data-i="' + i + '" inputmode="numeric" autocomplete="off" value="' + esc(r.week) + '"><span class="u">tydz.</span></div></div>' +
        '<button type="button" class="del" data-act="del-row" data-i="' + i + '">Usuń to leczenie</button></div>';
    }).join('');
    $('rows').innerHTML = h || '<p class="hint">Brak wpisanych leczeń.</p>';
  }
  function itemHtml(id) {
    var st = state.check[id];
    return '<li class="ci"><p>' + esc(ITEM[id]) + '</p><div class="seg" role="group" aria-label="Ocena punktu">' +
      '<button type="button" data-act="chk" data-id="' + id + '" data-set="ok" aria-pressed="' + (st === 'ok') + '">W porządku</button>' +
      '<button type="button" data-act="chk" data-id="' + id + '" data-set="fix" aria-pressed="' + (st === 'fix') + '">Do poprawy</button></div></li>';
  }
  var lastSigKey = null;
  function paintSygnal() {
    var s = readSignal(), res = s.res, order = [];
    if (!(s.n > 0 && s.days > 0)) {
      $('s-msg').innerHTML = '<p><strong>Wpisz liczbę zwierząt w partii i długość okresu.</strong></p>';
      $('s-msg').hidden = false; $('s-out').hidden = true;
    } else {
      $('s-msg').hidden = true; $('s-out').hidden = false;
      $('s-pct').textContent = fmt(res.pct, 1) + '%';
      $('s-ad').textContent = fmt(res.treated) + ' z ' + fmt(res.atRisk);
      $('s-group').textContent = res.treated > 0 ? fmt(res.groupShare) + '%' : 'brak leczeń';
      REASONS.forEach(function (r) { if (res.by[r.id] > 0) order.push({ id: r.id, v: res.by[r.id] }); });
      order.sort(function (x, y) { return y.v - x.v; });
      $('s-by').innerHTML = order.length
        ? bars(order.map(function (o) { return { label: REASON[o.id].name, v: o.v, text: fmt(100 * o.v / res.treated) + '%' }; }))
        : '<p class="hint">W tej partii nie wpisano leczeń.</p>';
      var note = '';
      if (res.pct > 100) note = 'Sprawdź dane: liczba leczonych zwierząt lub dni przekracza wielkość partii.';
      else if (order.length) note = 'Najwięcej leczenia: ' + REASON[order[0].id].name.toLowerCase() + ', ' + fmt(100 * order[0].v / res.treated) + '% zwierzęciodni. Od tego obszaru warto zacząć przegląd profilaktyki.';
      $('s-note').textContent = note;
      var wk = Object.keys(res.weeks).map(Number).sort(function (x, y) { return x - y; });
      if (wk.length) {
        var top = wk[0];
        wk.forEach(function (w) { if (res.weeks[w] > res.weeks[top]) top = w; });
        $('s-weeks').innerHTML = bars(wk.map(function (w) { return { label: 'Tydzień ' + w, v: res.weeks[w], text: fmt(100 * res.weeks[w] / res.timed) + '%' }; }));
        $('s-week-note').textContent = 'Najwięcej leczenia zaczęto w ' + top + '. tygodniu od wstawienia (' + fmt(100 * res.weeks[top] / res.timed) + '% zwierzęciodni).' +
          (top <= 3 ? ' Leczenie na początku okresu warto wiązać z warunkami wstawienia: źródłem zwierząt, transportem, łączeniem grup, temperaturą i dostępem do wody.' : '') +
          ' Jeśli ten sam tydzień powtarza się w kolejnych partiach, to stały punkt cyklu, od którego warto zacząć profilaktykę.';
      } else {
        $('s-weeks').innerHTML = ''; $('s-week-note').textContent = 'Wpisz tydzień rozpoczęcia leczenia, żeby zobaczyć, w którym miejscu cyklu skupia się leczenie.';
      }
    }
    var key = order.map(function (o) { return o.id; }).join(',');
    if (key !== lastSigKey) {
      lastSigKey = key;
      $('sig-checks').innerHTML = order.length
        ? order.map(function (o) {
            return '<h3>' + esc(REASON[o.id].name) + '</h3><ul class="cl">' + REASON[o.id].items.map(itemHtml).join('') + '</ul>';
          }).join('') + '<p class="hint">Oceny przenoszą się do przeglądu w kroku 4.</p>'
        : '<p class="hint">Po wpisaniu leczeń pojawi się tu lista punktów profilaktyki związanych z głównym powodem leczenia.</p>';
    }
    return s;
  }

  /* ---------- krok 4 ---------- */
  function areaCount(a) {
    var fix = 0, ok = 0;
    a.items.forEach(function (it) { var st = state.check[it[0]]; if (st === 'fix') fix++; else if (st === 'ok') ok++; });
    var none = a.items.length - fix - ok, t = [];
    if (fix) t.push(fix + ' do poprawy');
    if (ok) t.push(ok + ' w porządku');
    if (none) t.push(none + ' bez oceny');
    return t.join(', ');
  }
  function renderAreas() {
    $('areas').innerHTML = AREAS.map(function (a, i) {
      if (i < 2) return '';
      return '<details' + (i === 2 ? ' open' : '') + '><summary><span>' + esc(a.name) + '</span><small id="ac-' + i + '"></small></summary>' +
        '<div class="in"><ul class="cl">' + a.items.map(function (it) { return itemHtml(it[0]); }).join('') + '</ul></div></details>';
    }).join('');
  }
  function syncChecks() {
    var bs = document.querySelectorAll('button[data-act="chk"]');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-pressed', String(state.check[bs[i].getAttribute('data-id')] === bs[i].getAttribute('data-set')));
    }
    AREAS.forEach(function (a, i) { var el = $('ac-' + i); if (el) el.textContent = areaCount(a); });
  }
  function fixList() {
    var out = [];
    AREAS.forEach(function (a) { a.items.forEach(function (it) { if (state.check[it[0]] === 'fix') out.push(it[0]); }); });
    return out;
  }
  function renderPicks() {
    var fx = fixList();
    Object.keys(state.pick).forEach(function (id) { if (state.check[id] !== 'fix') delete state.pick[id]; });
    $('picks').innerHTML = fx.map(function (id) {
      var on = !!state.pick[id];
      return '<li class="ci"><p>' + esc(ITEM[id]) + '</p><div class="seg"><button type="button" data-act="pick" data-id="' + id + '" aria-pressed="' + on + '">' + (on ? 'Wybrane' : 'Wybierz') + '</button></div></li>';
    }).join('');
    var n = Object.keys(state.pick).length;
    $('picks-note').textContent = !fx.length ? 'W przeglądzie nie zaznaczono jeszcze punktów do poprawy.'
      : n > 3 ? 'Wybrano ' + n + ' zmian. Im mniej naraz, tym łatwiej ocenić, która zadziałała.'
      : n ? 'Wybrano: ' + n + '.' : 'Punktów do poprawy: ' + fx.length + '. Wybierz te, od których zaczniesz.';
  }
  function paintSnap(ad, st, b) {
    var sn = state.snap;
    $('snap-del').hidden = !sn;
    if (!sn) { $('snap').innerHTML = '<p class="hint">Nie zapisano jeszcze punktu wyjścia.</p>'; return; }
    var same = sn.stage === ad.id, now = (same && st) ? ad.ind(b, st.r) : [];
    $('snap').innerHTML = '<table class="cmp"><thead><tr><th scope="col">' + esc(ST[sn.stage].name) + '</th><th scope="col">' + esc(sn.date) + '</th><th scope="col">Teraz</th></tr></thead><tbody>' +
      sn.rows.map(function (x, i) {
        return '<tr><td>' + esc(x[0]) + '</td><td>' + fmt(x[1], x[2]) + '</td><td>' + (now[i] ? fmt(now[i][1], now[i][2]) : 'brak') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      (same ? '' : '<p class="hint">Punkt wyjścia dotyczy etapu: ' + esc(ST[sn.stage].name.toLowerCase()) + '. Wybierz ten etap w kroku 1, żeby porównać.</p>');
  }
  function summary(ad, st, zm, sg, b) {
    var L = [];
    L.push('PLAN ZDROWIA STADA, ' + today());
    if (state.farm) L.push('Gospodarstwo: ' + state.farm);
    L.push('');
    if (st) {
      L.push('PUNKT WYJŚCIA (' + ad.name.toLowerCase() + ')');
      ad.ind(b, st.r).forEach(function (x) { L.push(x[0].replace(/, ([^,]+)$/, '') + ': ' + fmt(x[1], x[2]) + (/, ([^,]+)$/.test(x[0]) ? ' ' + x[0].match(/, ([^,]+)$/)[1] : '')); });
      L.push(ad.vetLine(b, st.r));
      L.push('');
      L.push('ILE JEST WARTE W TYM STADZIE (rocznie)');
      ad.levers.forEach(function (l, i) { L.push(l.short + ': ' + zlY(st.vals[i])); });
      L.push('');
    }
    if (sg && sg.n > 0 && sg.days > 0 && sg.res.treated > 0) {
      var res = sg.res, top = null;
      REASONS.forEach(function (r) { if (res.by[r.id] > 0 && (!top || res.by[r.id] > res.by[top])) top = r.id; });
      L.push('LECZENIE' + (state.batch.name ? ' (' + state.batch.name + ')' : ''));
      L.push('Dni pod leczeniem: ' + fmt(res.pct, 1) + '%');
      L.push('Udział leczenia grupowego: ' + fmt(res.groupShare) + '%');
      if (top) L.push('Główny powód: ' + REASON[top].name.toLowerCase() + ' (' + fmt(100 * res.by[top] / res.treated) + '%)');
      L.push('');
    }
    var be = P(state.bio.ext), bi = P(state.bio.int);
    if (isFinite(be) || isFinite(bi)) {
      L.push('BIOASEKURACJA (Biocheck.UGent)');
      if (isFinite(be)) L.push('Zewnętrzna: ' + fmt(be) + '%');
      if (isFinite(bi)) L.push('Wewnętrzna: ' + fmt(bi) + '%');
      L.push('');
    }
    var name = state.st[ad.id].change.name;
    if (zm && (name || zm.r.B.cost > 0 || zm.active.length)) {
      L.push('PLANOWANA ZMIANA' + (name ? ': ' + name : ''));
      L.push('Koszt rocznie: ' + zlY(zm.r.B.cost));
      zm.active.forEach(function (e) { L.push('Spodziewany efekt: ' + e[1].toLowerCase() + ' ' + fmt(zm.ch[e[0]], e[4]) + (e[2] ? ' ' + e[2] : '')); });
      L.push('Wynik netto rocznie: ' + zlYs(zm.r.net));
      if (zm.rob && zm.r.B.cost > 0) L.push(zm.rob);
      if (zm.be) {
        L.push('Koszt zwraca się przy jednej z popraw:');
        ad.beFmt(b, zm.be).forEach(function (x) { L.push('  ' + x[0].toLowerCase() + ' ' + x[1]); });
      }
      L.push('');
    }
    var fx = fixList(), picked = fx.filter(function (id) { return state.pick[id]; });
    if (picked.length) {
      L.push('ZMIANY NA NAJBLIŻSZY CYKL');
      picked.forEach(function (id, i) { L.push((i + 1) + '. ' + ITEM[id]); });
      L.push('');
    }
    var rest = fx.filter(function (id) { return !state.pick[id]; });
    if (rest.length) {
      L.push('POZOSTAŁE PUNKTY DO POPRAWY');
      rest.forEach(function (id) { L.push('- ' + ITEM[id]); });
      L.push('');
    }
    L.push('Wyniki sprawdzić po jednym lub dwóch cyklach. Rozpoznanie i leczenie: lekarz weterynarii.');
    return L.join('\n');
  }

  /* ---------- całość ---------- */
  var last = {};
  function update() {
    var ad = cur(), b = ad.read(state.st[ad.id].base), v = check(ad, b), a = ad.assump(b);
    var st = paintStado(ad, b, a, v);
    var zm = paintZmiana(ad, b, a, v.ok);
    var sg = paintSygnal();
    syncChecks();
    renderPicks();
    paintSnap(ad, st, b);
    var be = P(state.bio.ext), bi = P(state.bio.int), bt = 'Średnia światowa dla chlewni podana na stronie Biocheck.UGent (odczyt 4.12.2026, 3379 ankiet, wartości szacunkowe): 74% dla bioasekuracji zewnętrznej i 69% dla wewnętrznej.';
    var cmpTxt = function (x, avg, name) { var d = Math.round(x - avg); return name + ' ' + (d === 0 ? 'równa średniej' : Math.abs(d) + ' pkt proc. ' + (d > 0 ? 'powyżej' : 'poniżej') + ' średniej'); };
    if (isFinite(be) || isFinite(bi)) {
      var parts = [];
      if (isFinite(be)) parts.push(cmpTxt(be, 74, 'zewnętrzna'));
      if (isFinite(bi)) parts.push(cmpTxt(bi, 69, 'wewnętrzna'));
      bt += ' To gospodarstwo: ' + parts.join(', ') + '.';
    }
    $('bio-note').textContent = bt;
    $('sum').value = summary(ad, st, zm, sg, b);
    last = { st: st, b: b, ad: ad };
  }
  function changed() { save(); update(); }
  function show(tab, scroll) {
    if (TABS.indexOf(tab) < 0) tab = 'stado';
    state.tab = tab;
    TABS.forEach(function (t) {
      $('p-' + t).hidden = t !== tab;
      $('t-' + t).setAttribute('aria-selected', String(t === tab));
    });
    if (scroll) window.scrollTo(0, 0);
  }
  function resetTo(s) {
    state = s;
    lastSigKey = null;
    renderStage(); renderRows(); renderAreas();
    changed();
  }
  function importText(txt) {
    var msg = $('io-msg');
    try {
      var s = merge(JSON.parse(txt));
      if (!s) throw new Error('format');
      s.ex = false;
      resetTo(s); show('stado', true);
      msg.textContent = 'Dane wczytane.';
    } catch (e) { msg.textContent = 'To nie są dane zapisane z tej aplikacji.'; }
  }

  document.addEventListener('input', function (e) {
    var t = e.target, bind = t.getAttribute && t.getAttribute('data-bind'), row = t.getAttribute && t.getAttribute('data-row');
    if (bind) { setPath(bind, t.type === 'checkbox' ? t.checked : t.value); changed(); }
    else if (row) { state.batch.rows[+t.getAttribute('data-i')][row] = t.value; changed(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id !== 'io-file' || !t.files || !t.files[0]) return;
    var fr = new FileReader();
    fr.onload = function () { importText(String(fr.result)); t.value = ''; };
    fr.onerror = function () { $('io-msg').textContent = 'Nie udało się odczytać pliku.'; };
    fr.readAsText(t.files[0]);
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'tab') {
      var tab = t.getAttribute('data-tab');
      show(tab, true); save();
      try { if (location.hash !== '#' + tab) location.hash = tab; } catch (err) { /* adres niedostępny */ }
    } else if (act === 'stage') {
      state.stage = t.getAttribute('data-stage'); renderStage(); changed();
    } else if (act === 'step') {
      var inp = $(t.getAttribute('data-for')), dec = +t.getAttribute('data-dec');
      var nv = Math.max(0, Z(inp.value) + parseFloat(t.getAttribute('data-step')));
      inp.value = nv < 1e-9 ? '' : nv.toFixed(dec).replace('.', ',');
      setPath(inp.getAttribute('data-bind'), inp.value); changed();
    } else if (act === 'lung') {
      var c = state.st.tucz.change, a = ST.tucz.assump(ST.tucz.read(state.st.tucz.base)), lf = P(c.lungFrom), lt = Z(c.lungTo);
      if (lf > 0 && lf > lt) { c.dAdg = String(Math.round(a.lung * (lf - lt))); fillInputs(); changed(); }
    } else if (act === 'add-row') {
      state.batch.rows.push({ reason: 'resp', animals: '', days: '', mode: 'group', week: '' }); renderRows(); changed();
    } else if (act === 'del-row') {
      state.batch.rows.splice(+t.getAttribute('data-i'), 1); renderRows(); changed();
    } else if (act === 'chk') {
      var id = t.getAttribute('data-id'), set = t.getAttribute('data-set');
      if (state.check[id] === set) delete state.check[id]; else state.check[id] = set;
      changed();
    } else if (act === 'pick') {
      var pid = t.getAttribute('data-id');
      if (state.pick[pid]) delete state.pick[pid]; else state.pick[pid] = true;
      changed();
    } else if (act === 'snap') {
      if (last.st) { state.snap = { date: today(), stage: last.ad.id, rows: last.ad.ind(last.b, last.st.r) }; changed(); }
    } else if (act === 'snap-del') {
      state.snap = null; changed();
    } else if (act === 'copy') {
      var ta = $('sum'), msg = $('copy-msg');
      var fallback = function () { ta.focus(); ta.select(); msg.textContent = 'Tekst zaznaczony. Skopiuj go ręcznie.'; };
      try { navigator.clipboard.writeText(ta.value).then(function () { msg.textContent = 'Skopiowano.'; }, fallback); } catch (err) { fallback(); }
    } else if (act === 'export') {
      var txt = JSON.stringify(state), io = $('io'), im = $('io-msg');
      io.value = txt;
      if (!framed) {
        try {
          var d = new Date(), link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
          link.download = 'rachunek-zdrowia-stada-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
          document.body.appendChild(link); link.click(); document.body.removeChild(link);
          im.textContent = 'Plik z danymi zapisany.';
        } catch (err) { im.textContent = 'Nie udało się zapisać pliku. Skopiuj tekst z pola poniżej.'; }
      } else {
        var fb = function () { io.focus(); io.select(); im.textContent = 'Dane są w polu poniżej. Skopiuj je i wklej do notatki albo wiadomości.'; };
        try { navigator.clipboard.writeText(txt).then(function () { im.textContent = 'Dane skopiowane. Wklej je do notatki albo wiadomości, żeby je zachować.'; }, fb); } catch (err) { fb(); }
      }
    } else if (act === 'import') {
      importText($('io').value);
    } else if (act === 'evidence') {
      var adv = cur(), fill = adv.evidence(adv.read(state.st[adv.id].base)).fill;
      if (fill) { Object.keys(fill).forEach(function (k) { state.st[adv.id].change[k] = fill[k]; }); fillInputs(); changed(); }
    } else if (act === 'mine') {
      state.ex = false; changed();
    } else if (act === 'example') {
      resetTo(example()); show('stado', true);
    } else if (act === 'clear') {
      if (state.ex || t.getAttribute('data-armed') === '1') {
        t.removeAttribute('data-armed'); if (t.getAttribute('data-label')) t.textContent = t.getAttribute('data-label');
        resetTo(blank()); show('stado', true);
      } else {
        t.setAttribute('data-armed', '1'); t.setAttribute('data-label', t.textContent); t.textContent = 'Na pewno? Kliknij ponownie';
        setTimeout(function () { if (t.getAttribute('data-armed') === '1') { t.removeAttribute('data-armed'); t.textContent = t.getAttribute('data-label'); } }, 4000);
      }
    }
  });
  window.addEventListener('hashchange', function () {
    var h = location.hash.replace('#', '');
    if (TABS.indexOf(h) >= 0 && h !== state.tab) { show(h, true); save(); }
  });

  state = load() || example();
  var h0 = location.hash.replace('#', '');
  if (TABS.indexOf(h0) >= 0) state.tab = h0;
  $('export-btn').textContent = framed ? 'Kopiuj dane do schowka' : 'Zapisz dane do pliku';
  renderStage(); renderRows(); renderAreas();
  show(state.tab, false);
  update();
})();
