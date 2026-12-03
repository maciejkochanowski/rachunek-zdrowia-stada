const M = require('../src/model.js');
const assert = require('assert');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b}`);
const b = { n: 1000, wi: 30, wo: 120, adg: 850, fcr: 2.8, mort: 3, price: 4.8, feedPrice: 1150, weaner: 200, vet: 18, dayCost: 0.4, refill: false, emptyDays: 7 };
const fm = M.maintenanceFeed(30, 120, 13);
near(fm, 197 * ((120 ** 1.6 - 30 ** 1.6) / (1.6 * 90)) / (13 / 0.004184), 1e-12, 'fm formula');
near(fm, 0.832, 0.005, 'fm approx 0.83 kg/d');
const a = { k: 0.5, fm };
// 1. Stan wyjściowy, liczony ręcznie
let r = M.run(b, a, {});
near(r.A.days, 90 / 0.85, 1e-9, 'days');
near(r.A.parts.revenue, 0.97 * 120 * 4.8, 1e-9, 'revenue');
near(r.A.parts.feed, 0.97 * 90 * 2.8 * 1.15, 1e-9, 'feed cost equals farm FCR definition');
near(r.A.parts.day, 0.985 * (90 / 0.85) * 0.4, 1e-9, 'day cost');
near(r.A.parts.margin, 558.72 - 200 - 281.1060 - 41.7176 - 18, 0.001, 'margin per pig');
near(r.A.annual, 17896, 1, 'annual');
near(r.net, 0, 1e-9, 'no change, no effect');
near(r.B.fcr, 2.8, 1e-12, 'farm FCR unchanged');
// 2. Upadki -1 pkt proc.: uratowana sztuka = przychód - połowa paszy i dni
r = M.run(b, a, { dMort: 1 });
const feedA = 90 * 2.8 * 0.97 / 0.985;
const saved = 576 - 0.5 * feedA * 1.15 - 0.5 * (90 / 0.85) * 0.4;
near(r.net, 1000 * 0.01 * saved, 0.01, 'value of 1 pp mortality');
assert.ok(r.B.fcr < 2.8, 'farm FCR improves when mortality falls');
// 3. FCR -0,05
r = M.run(b, a, { dFcr: 0.05 });
near(r.net, 1000 * 0.985 * 0.05 * 90 * 1.15, 0.01, 'value of 0.05 FCR');
// 4. Przyrost +10 g: dni * (pasza bytowa + koszt dnia)
r = M.run(b, a, { dAdg: 10 });
const dDays = 90 / 0.85 - 90 / 0.86;
near(r.net, 1000 * 0.985 * dDays * (fm * 1.15 + 0.4), 0.01, 'value of 10 g ADG');
// 5. Leki -1 zł
near(M.run(b, a, { dVet: 1 }).net, 1000, 1e-6, 'value of 1 zl vet');
// 6. Tryb wolnych stanowisk: więcej sztuk rocznie
const b2 = Object.assign({}, b, { refill: true });
r = M.run(b2, a, { dAdg: 10 });
near(r.B.pigs, 1000 * (90 / 0.85 + 7) / (90 / 0.86 + 7), 1e-9, 'pigs per year with refill');
near(r.net, r.B.pigs * r.B.parts.margin - 17896.4, 0.5, 'net with refill');
// 7. Koszty zmiany
r = M.run(b, a, { dFcr: 0.05, costPerPig: 2, oneOff: 10000, years: 5 });
near(r.B.cost, 2000 + 2000, 1e-9, 'annual cost');
near(r.net, 1000 * 0.985 * 0.05 * 90 * 1.15 - 4000, 0.01, 'net after cost');
// 8. Próg opłacalności: wynik netto = 0 w znalezionym punkcie
const cost = { costPerPig: 2, oneOff: 10000, years: 5 };
const maxL = { dAdg: 400, dFcr: 1.4, dMort: 3, dVet: 18 };
const be = (c, l) => M.breakEven(x => { const ch = Object.assign({}, c); ch[l] = x; return M.run(b, a, ch).net; }, maxL[l]);
['dAdg', 'dFcr', 'dMort', 'dVet'].forEach(l => {
  const x = be(cost, l);
  assert.ok(x > 0, 'break-even exists for ' + l);
  const ch = Object.assign({}, cost); ch[l] = x;
  near(M.run(b, a, ch).net, 0, 0.01, 'break-even zero for ' + l);
});
near(be(cost, 'dVet'), 4, 1e-6, 'vet break-even = 4 zl');
near(be(cost, 'dFcr'), 4000 / (1000 * 0.985 * 90 * 1.15), 1e-6, 'fcr break-even');
assert.strictEqual(be({ costPerPig: 30, oneOff: 0, years: 1 }, 'dVet'), null, 'unreachable -> null');
// 9. Sygnał
const s = M.signal(500, 106, [{ reason: 'resp', animals: 500, days: 5, mode: 'group' }, { reason: 'resp', animals: 30, days: 3, mode: 'ind' }, { reason: 'other', animals: 12, days: 3, mode: 'ind' }]);
near(s.pct, 100 * (2500 + 90 + 36) / 53000, 1e-9, 'treated share');
near(s.groupShare, 100 * 2500 / 2626, 1e-9, 'group share');
near(s.by.resp, 2590, 1e-9, 'by reason');
// 10. Lochy, liczone ręcznie
const sow = { n: 100, lb: 13.5, lsy: 2.3, mort: 13, value: 100, cPig: 25, feedKg: 1200, feedPrice: 1100, vet: 150, other: 400 };
let q = M.runSow(sow, {});
near(q.A.parts.w, 13.5 * 2.3 * 0.87, 1e-12, 'weaned per sow');
near(q.A.parts.margin, 27.0135 * 75 - 1320 - 150 - 400, 1e-9, 'sow margin');
near(q.net, 0, 1e-9, 'sow no change');
near(M.runSow(sow, { dMort: 1 }).net, 100 * 13.5 * 2.3 * 0.01 * 75, 1e-6, 'sow: 1 pp piglet mortality');
near(M.runSow(sow, { dLb: 0.1 }).net, 100 * 0.1 * 2.3 * 0.87 * 75, 1e-6, 'sow: +0.1 live born');
near(M.runSow(sow, { dLsy: 0.05 }).net, 100 * 13.5 * 0.05 * 0.87 * 75, 1e-6, 'sow: +0.05 litters');
near(M.runSow(sow, { dVet: 10 }).net, 1000, 1e-9, 'sow: -10 zl vet');
q = M.runSow(sow, { dMort: 2, costPerUnit: 20, oneOff: 5000, years: 5 });
near(q.B.cost, 2000 + 1000, 1e-9, 'sow cost');
near(q.net, 100 * 13.5 * 2.3 * 0.02 * 75 - 3000, 1e-6, 'sow net');
const xs = M.breakEven(x => M.runSow(sow, { dMort: x, costPerUnit: 20, oneOff: 5000, years: 5 }).net, sow.mort);
near(xs, 3000 / (100 * 13.5 * 2.3 * 0.01 * 75), 1e-6, 'sow break-even mortality');
// 11. Odchów warchlaków: ten sam model, wartość sztuki zamiast ceny za kg
const nb = { n: 2600, wi: 7, wo: 30, adg: 430, fcr: 1.7, mort: 2.5, price: 200 / 30, feedPrice: 1700, weaner: 100, vet: 10, dayCost: 0.15, refill: false, emptyDays: 5 };
const na = { k: 0.5, fm: M.maintenanceFeed(7, 30, 13) };
const nr = M.run(nb, na, {});
near(nr.A.parts.revenue, 0.975 * 200, 1e-9, 'nursery revenue per piglet placed');
near(nr.A.parts.feed, 0.975 * 23 * 1.7 * 1.7, 1e-9, 'nursery feed cost');
near(nr.A.days, 23 / 0.43, 1e-9, 'nursery days');
// 12. Rozpisany rachunek daje te same liczby co model
const ex = M.explainGrow(b, a);
near(ex.adg, M.run(b, a, { dAdg: 10 }).net, 1e-6, 'explain adg');
near(ex.fcr, M.run(b, a, { dFcr: 0.05 }).net, 1e-6, 'explain fcr');
near(ex.mort, M.run(b, a, { dMort: 1 }).net, 1e-6, 'explain mort');
near(ex.vet, M.run(b, a, { dVet: 1 }).net, 1e-6, 'explain vet');
const exn = M.explainGrow(nb, na);
near(exn.adg, M.run(nb, na, { dAdg: 10 }).net, 1e-6, 'explain nursery adg');
near(exn.mort, M.run(nb, na, { dMort: 1 }).net, 1e-6, 'explain nursery mort');
// 13. Leczenia w czasie
const sw = M.signal(500, 106, [{ reason: 'resp', animals: 500, days: 5, mode: 'group', week: 3 }, { reason: 'resp', animals: 30, days: 3, mode: 'ind', week: 3.7 }, { reason: 'other', animals: 12, days: 3, mode: 'ind' }]);
near(sw.weeks[3], 2590, 1e-9, 'week 3 animal-days'); near(sw.timed, 2590, 1e-9, 'timed total');
// 14. Skalowanie efektu: próg ułamka efektu
const full = { dAdg: 5.9, dMort: 0.6, dVet: 3 }, cst = { costPerPig: 3, oneOff: 10000, years: 5 };
const netF = f => M.run(b, a, Object.assign({ dAdg: full.dAdg * f, dMort: full.dMort * f, dVet: full.dVet * f }, cst)).net;
const fr = M.breakEven(netF, 1);
assert.ok(fr > 0 && fr < 1, 'fraction in (0,1)'); near(netF(fr), 0, 0.01, 'net zero at fraction');
console.log('wszystkie testy OK');
console.log('przykład zmiany: netto', Math.round(netF(1)), '| próg efektu', (100 * fr).toFixed(0) + '%', '| połowa efektu', Math.round(netF(0.5)));
console.log('przykład: +10 g =', Math.round(M.run(b, a, { dAdg: 10 }).net), '| -0,05 FCR =', Math.round(M.run(b, a, { dFcr: 0.05 }).net), '| -1 pp upadków =', Math.round(M.run(b, a, { dMort: 1 }).net), '| -1 zł leków =', Math.round(M.run(b, a, { dVet: 1 }).net), '| lochy nadwyżka =', Math.round(M.runSow(sow, {}).A.parts.margin), '| odchów nadwyżka/szt. =', nr.A.parts.margin.toFixed(2));
