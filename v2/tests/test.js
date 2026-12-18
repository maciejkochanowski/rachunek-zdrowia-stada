/* v2 engine tests: shared vectors from the Python reference (validation D4) and hand-computed checks.
   Run from the repository root: node v2/tests/test.js */
const assert = require('assert');
global.Model = require('../../src/model.js');
const E = require('../src/engine.js');
const S = require('../../spec/model-spec.json');
const V = require('../../tests/vectors/cross_impl.json');
const TOL = V.tolerance;

let nCmp = 0, maxAbs = 0, maxRel = 0;
function cmp(want, got, path, errs) {
  if (want === null) { if (!(got === null || got === undefined || (typeof got === 'number' && isNaN(got)))) errs.push(path + ': null vs ' + got); return; }
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) { errs.push(path + ': length'); return; }
    want.forEach((w, i) => cmp(w, got[i], path + '[' + i + ']', errs)); return;
  }
  if (typeof want === 'object') { for (const k in want) cmp(want[k], got == null ? undefined : got[k], path + '.' + k, errs); return; }
  if (typeof want === 'number') {
    nCmp++;
    if (typeof got === 'number') { const d = Math.abs(want - got); maxAbs = Math.max(maxAbs, d); if (want !== 0) maxRel = Math.max(maxRel, d / Math.abs(want)); }
    if (!Number.isFinite(got) || Math.abs(want - got) > Math.max(TOL.absolute, TOL.relative * Math.abs(want))) errs.push(path + ': ' + want + ' vs ' + got);
    return;
  }
  if (want !== got) errs.push(path + ': ' + want + ' vs ' + got);
}
const errs = [];
assert.strictEqual(V.spec_version, S.spec_version, 'vectors built from this spec version');
V.maintenance_feed.forEach((c, i) => cmp(c.out, Model.maintenanceFeed(c.in[0], c.in[1], c.in[2]), 'mf' + i, errs));
V.run.forEach((c, i) => cmp(c.out, Model.run(c.b, c.a, c.ch), 'run' + i, errs));
V.run_sow.forEach((c, i) => cmp(c.out, Model.runSow(c.b, c.ch), 'sow' + i, errs));
V.explain_grow.forEach((c, i) => cmp(c.out, Model.explainGrow(c.b, c.a), 'explain' + i, errs));
V.break_even.forEach((c, i) => cmp(c.out, Model.breakEven(x => { const ch = Object.assign({}, c.base); ch[c.lever] = x; return Model.run(c.b, c.a, ch).net; }, c.hi), 'be' + i, errs));
V.signal.forEach((c, i) => cmp(c.out, Model.signal(c.n, c.days, c.rows), 'signal' + i, errs));
const boxes = E.rungBoxes(S);
const boxObj = {}; boxes.forEach(r => { boxObj[r.id] = r.box; });
cmp(V.rung_boxes, boxObj, 'rung_boxes', errs);
V.ladder.forEach((c, i) => cmp(c.out, E.ladder(S, c.b, c.a, c.ch, c.theta), 'ladder' + i, errs));
V.ladder.forEach((c, i) => cmp(V.fcr_metrics[i], E.fcrMetrics(c.b, E.scenario(c.b, c.a, { ...c.ch, ...c.theta })), 'fcr' + i, errs));
V.mulberry32.forEach((c, i) => { const g = E.mulberry32(c.seed); cmp(c.out, c.out.map(() => g()), 'mulberry' + i, errs); });
V.draws.forEach((c, i) => cmp(c.out, E.draws(c.n, c.seed, S.price_risk.pairs), 'draws' + i, errs));
V.r4_breakdown.forEach((c, i) => cmp(c.out, E.r4Breakdown(S, c.b, c.a, c.ch), 'r4b' + i, errs));
V.percentile.forEach((c, i) => cmp(c.out, E.percentile(c.x.slice().sort((p, q) => p - q), c.q), 'pct' + i, errs));
V.simulate.forEach((c, i) => cmp(c.out, E.simulate(c.b, c.a, c.ch, c.theta, boxes, c.n, c.seed, S.price_risk.pairs), 'sim' + i, errs));
V.herd_amu.forEach((c, i) => cmp(c.out, E.herdAmu(S, c.categories, c.rows), 'amu' + i, errs));
V.programme.forEach((c, i) => cmp(c.out, E.costPerAvoidedDay.apply(null, c.in), 'prog' + i, errs));
cmp(V.reduction_interval, E.reductionInterval(S), 'reduction_interval', errs);
if (errs.length) { console.error(errs.slice(0, 30).join('\n')); process.exit(1); }

/* Hand-computed checks (independent of the Python vectors) */
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b}`);
// Rung boxes from the published numbers
const z = 1.959963984540054;
const R = boxObj;
near(R.R1.dAdg[0], 5.9, 0, 'R1 ADG'); near(R.R1.dMort[0], 1.1, 0, 'R1 mortality'); near(R.R1.dFcr[1], 0, 0, 'R1 FCR assumed 0');
near(R.R2.dAdg[0], 767.0 - 761.9, 1e-12, 'R2 ADG lower = MINAPIG median change');
near(R.R2.dMort[0], 3.0 - 2.1, 1e-12, 'R2 mortality lower = MINAPIG median change');
near(R.R3.dAdg[0], 5.9 - z * 3.4, 1e-12, 'R3 ADG lower = Flemish 95% CI');
near(R.R3.dMort[1], 1.1 + z * 0.5, 1e-12, 'R3 mortality upper');
near(R.R3.dFcr[0], -0.1, 1e-12, 'R3 FCR lower from rounding of 2.7 and 2.7');
// R4: mean bounds from quartiles with half-unit rounding and support
near(R.R4.dAdg[0], (500 + 714.95 + 766.95 + 798.95) / 4 - (714.35 + 761.95 + 816.35 + 1200) / 4, 1e-9, 'R4 ADG lower');
near(R.R4.dAdg[1], (715.05 + 767.05 + 799.05 + 1200) / 4 - (500 + 714.25 + 761.85 + 816.25) / 4, 1e-9, 'R4 ADG upper');
near(R.R4.dMort[0], (0 + 1.35 + 2.95 + 4.15) / 4 - (1.55 + 2.15 + 4.05 + 10) / 4, 1e-12, 'R4 mortality lower');
near(R.R4.dFcr[1], (2.65 + 2.75 + 2.85 + 3.8) / 4 - (2.2 + 2.55 + 2.65 + 2.75) / 4, 1e-12, 'R4 FCR upper');
['dAdg', 'dMort', 'dFcr'].forEach(o => {
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i].box[o][0] <= boxes[i - 1].box[o][0] && boxes[i].box[o][1] >= boxes[i - 1].box[o][1], 'nested ' + o);
});
// Minimax regret rule
assert.strictEqual(E.decide(1, 5).decision, 'adopt_dominant');
assert.strictEqual(E.decide(-5, -1).decision, 'reject_dominated');
assert.strictEqual(E.decide(-3, 5).decision, 'adopt_minimax_regret');
assert.strictEqual(E.decide(-5, 3).decision, 'reject_minimax_regret');
assert.strictEqual(E.decide(-4, 4).decision, 'indifferent');
// v1.1 example at the user point equals the v1.1 printed value
const b = { n: 1000, wi: 30, wo: 120, adg: 850, fcr: 2.8, mort: 3, price: 4.8, feedPrice: 1150, weaner: 200, vet: 18, dayCost: 0.4, refill: false, emptyDays: 7 };
const a = { k: 0.5, fm: Model.maintenanceFeed(30, 120, 13) };
const lad = E.ladder(S, b, a, { dVet: 3, costPerPig: 3, oneOff: 10000, years: 5 }, { dAdg: 5.9, dMort: 0.6, dFcr: 0 });
assert.strictEqual(Math.round(lad[0].L), 1452, 'R0 equals v1.1 example');
// R1–R4 express the whole herd FCR reduction. Only estimated R0 has a residual lever.
near(lad[1].L, 1204.43801571, 1e-6, 'unreported Flemish FCR held constant');
near(lad[2].L, 635.16147819, 1e-6, 'MINAPIG median FCR unchanged');
const scenarioCosts = { dVet: 3, costPerPig: 3, oneOff: 10000, years: 5 };
const theta = { dAdg: 5.9, dMort: 0.6, dFcr: 0 };
const direct = { ...theta, finalFcr: 2.8, dFcr: 0.4 };
const fixed = E.scenario(b, a, { ...scenarioCosts, ...direct });
near(fixed.B.fcr, 2.8, 1e-12, 'target replaces residual');
near(fixed.B.parts.feed, 0.976 * 90 * 2.8 * 1.15, 1e-9, 'whole herd FCR applied once');
near(fixed.net, -121.4095132, 1e-6, 'unchanged FCR can reverse the result');
const metrics = E.fcrMetrics(b, fixed);
near(metrics.limit, 2.798798116, 1e-9, 'break-even herd FCR');
near(metrics.perPig, -0.1214095132, 1e-9, 'net per pig placed after change');
near(metrics.flatNet, fixed.net, 1e-8, 'fixed FCR comparator');
near(E.ladder(S, b, a, scenarioCosts, direct)[0].L, fixed.net, 1e-8, 'R0 net in decision and programme');
near(lad[0].box.dFcr[0], 2.8 - 2.7844275872162023, 1e-12, 'R0 shows total change');
near(E.simulate(b, a, scenarioCosts, direct, [], 2, 21, [[1, 1]]).R0.mean, fixed.net, 1e-8, 'prices use final FCR');
assert.throws(() => E.scenario(b, a, { finalFcr: 0 }), RangeError);
for (const c of V.ladder) {
  assert.strictEqual(E.scenario(c.b, c.a, { finalFcr: c.b.fcr }).net, 0, 'no phantom profit at unchanged FCR');
}
assert.strictEqual(E.validBox({ ...b, fcr: 0.4 }, R.R4), false);
assert.throws(() => E.bounds({ ...b, fcr: 0.4 }, a, {}, R.R4), RangeError);
for (const refill of [false, true]) {
  const herd = { ...b, refill };
  const r = E.scenario(herd, a, { ...scenarioCosts, ...theta });
  const m = E.fcrMetrics(herd, r);
  near(m.perPig * r.B.pigs, r.net, 1e-8, 'throughput after change');
  near(E.scenario(herd, a, { ...scenarioCosts, ...theta, finalFcr: m.limit }).net, 0, 1e-7, 'root');
}
const batch = { placed: 1008, sold: 992, wi: 31.5, wo: 120.7, kg: 255000, sales: 610645.44, stock: 302400, feed: 241350, other: 0 };
near(E.batchAccount(batch).margin, 66.3645238095, 1e-8, 'PL18 margin per placed pig');
near(E.batchAccount(batch).fcr, 255000 / (992 * 89.2), 1e-10, 'PL18 FCR per sold gain');
near(E.batchAccount({ ...batch, other: 1008 }).margin, E.batchAccount(batch).margin - 1, 1e-9, 'other costs once');
for (const bad of [{ sold: 1009 }, { sold: 0 }, { placed: 1.2 }, { kg: 0 }, { sales: NaN }, { other: -1 }, { wo: 30 }]) {
  assert.strictEqual(E.batchAccount({ ...batch, ...bad }), null);
}
near(Model.run(b, a, { dAdg: 5.9, dMort: 0.6, dFcr: 0 }).B.fcr, 2.7844275872162023, 1e-12,
  'zero additional reduction still reflects daily gain and mortality');
// Published Polish batches. FCR includes all feed but only the gain of pigs sold.
// Sońta et al. 2020, Tables 4-5, E3 (doi:10.5604/01.3001.0014.2017).
const e3 = E.feedCheck(33.7, 126.6, 2.53, 10, 2322.2);
near(e3.observed, 2322.2 / 929, 1e-12, 'E3 observed FCR');
near(e3.expected, 2350.37, 1e-9, 'E3 feed implied by stated FCR');
assert.strictEqual(e3.consistent, false);
assert.strictEqual(E.feedCheck(33.7, 126.6, 2.50, 10, 2322.2).consistent, true);
// Dróżdż et al. 2018, Table 5. 997 sold out of 1020 placed.
assert.strictEqual(E.feedCheck(32.2, 120.2, 2.81, 997, 247000).consistent, true);
assert.strictEqual(E.feedCheck(32.2, 120.2, 2.81, 1020, 247000).consistent, false);
assert.strictEqual(E.feedCheck(33.7, 126.6, 2.53, 10, 2343.2).consistent, true);
assert.strictEqual(E.feedCheck(33.7, 126.6, 2.53, 10, 2343.1).consistent, false);
for (const args of [[30, 30, 2, 5, 1], [30, 120, 0, 5, 1], [30, 120, 2, 0, 1],
                    [30, 120, 2, 1.5, 1], [30, 120, 2, 5, NaN], [30, 120, 2, 5, -1]]) {
  assert.strictEqual(E.feedCheck(...args), null);
}
// No automatic production or medicine savings, even with refill and optimistic R0 inputs.
const optimistic = { dAdg: 25, dMort: 1, dFcr: 0.1, dVet: 4, costPerPig: 3, oneOff: 10000, years: 5 };
assert.strictEqual(E.noImprovement({ ...b, refill: true }, a, optimistic), -5000);
assert.strictEqual(E.noImprovement(b, a, { dVet: 4 }), 0);
assert.strictEqual(E.noImprovement({ ...b, n: 1176, emptyDays: 7, refill: true }, a, {}), 0);
assert.deepStrictEqual(E.costPerAvoidedDay(3410, 0, 0, -5000, -5000, 5000),
  { avoided_days: [0, 0], gross: null, net: null });
// The annualised investment is already paid out of the total fixed-cost limit.
const extra = E.thresholds(lad[3].L, lad[3].U);
near(extra.minimax_regret_up_to, lad[3].minimax_regret_up_to - 2000, 1e-9, 'R3 remaining budget');
near(extra.dominant_up_to, lad[3].L, 1e-9, 'R3 shortfall');
assert.strictEqual(Math.round(E.thresholds(lad[0].L, lad[0].U).dominant_up_to), 1452);
// AMU by hand: weaned group 1150 x 5 days; DDD from mg: 20000 / (10 x 2) = 1000; 440000 / (20 x 35) = 628.571...
const cats = { suckling: { animal_days: 1200 * 26, stage_days: 26 }, weaned: { animal_days: 1150 * 49, stage_days: 49 }, fattening: { animal_days: 1100 * 110, stage_days: 110 } };
const am = E.herdAmu(S, cats, [{ category: 'weaned', mode: 'group', ameg: 'D', animals: 1150, days: 5 },
  { category: 'weaned', mode: 'individual', ameg: 'B', animals: 40, days: 3 },
  { category: 'suckling', mode: 'individual', ameg: 'C', mg: 20000, dddvet: 10 },
  { category: 'fattening', mode: 'group', ameg: 'D', mg: 440000, dddvet: 20 }]);
near(am.ti.weaned, 100 * (5750 + 120) / (1150 * 49), 1e-9, 'TI weaned');
near(am.ti.suckling, 100 * 1000 / (1200 * 26), 1e-9, 'TI suckling from DDDvet');
near(am.ti.fattening, 100 * (440000 / 700) / (1100 * 110), 1e-9, 'TI fattening from DDDvet');
near(am.lifetime_ti, (am.ti.suckling * 26 + am.ti.weaned * 49 + am.ti.fattening * 110) / 185, 1e-9, 'lifetime TI');
near(am.ameg_b_share, 120 / (5750 + 120 + 1000 + 440000 / 700), 1e-12, 'AMEG B share');
near(am.group_share, (5750 + 440000 / 700) / (5750 + 120 + 1000 + 440000 / 700), 1e-12, 'group share');
// Programme bounds by hand
const pr = E.costPerAvoidedDay(10000, 0.13, 0.61, -2000, 1000, 3000);
near(pr.gross[0], 3000 / 6100, 1e-12, 'gross lower'); near(pr.gross[1], 3000 / 1300, 1e-12, 'gross upper');
near(pr.net[0], -1000 / 1300, 1e-12, 'net lower'); near(pr.net[1], 2000 / 1300, 1e-12, 'net upper');
assert.deepStrictEqual(E.reductionInterval(S), [0.13, 0.61]);
// With no empty days the ADG range gives 900 to 1200 placements and a variable cost.
const range = { dAdg: [-80, 160], dMort: [0, 0], dFcr: [0, 0] };
const costs = { costPerPig: 3, oneOff: 10000, years: 5 };
const annual = E.annualCostBounds({ ...b, adg: 800, emptyDays: 0, refill: true }, a, costs, range);
assert.deepStrictEqual(E.annualCostBounds(b, a, costs, range), [5000, 5000]);
const variable = E.costPerAvoidedDay(1000, 0.2, 0.5, -400, 600, annual);
near(variable.gross[0], 4700 / 500, 1e-9, 'gross lower with refill');
near(variable.gross[1], 5600 / 200, 1e-9, 'gross upper with refill');
assert.deepStrictEqual(variable.net, [-3, 2]);
assert.strictEqual(E.costPerAvoidedDay(1000, 0, 0.5, -400, 600, annual).gross, null);
for (const [lo, hi] of [[0.8, 0.2], [0.2, 1.01], [0.1, NaN]]) {
  assert.throws(() => E.costPerAvoidedDay(1000, lo, hi, -400, 600, 300), RangeError);
}
// EMA DDDvet lookup and AMEG categories
assert.strictEqual(E.dddvet(S, 'Colistin', 'Oral except premix'), 5.0);
assert.strictEqual(E.dddvet(S, 'Ampicillin', 'Premix'), 30, 'premix falls back to oral except premix');
assert.strictEqual(E.dddvet(S, 'Amoxicillin + clavulanic acid', 'Parenteral'), 8.9);
assert.strictEqual(E.amegCategory(S, 'Ceftiofur_LA'), 'B');
assert.strictEqual(E.amegCategory(S, 'Amoxicillin + clavulanic acid'), 'C');
const am2 = E.herdAmu(S, { weaned: { animal_days: 50000, stage_days: 50 } }, [{ category: 'weaned', mode: 'group', substance: 'Colistin', route: 'Oral except premix', mg: 35000 }]);
near(am2.ti.weaned, 100 * (35000 / (5.0 * 7)) / 50000, 1e-12, 'TI from EMA DDDvet');
assert.strictEqual(am2.ameg_b_share, 1);
const classified = [
  { category: 'weaned', substance: 'Colistin', animals: 10, days: 2 },
  { category: 'weaned', ameg: 'D', animals: 50, days: 1 },
  { category: 'weaned', animals: 30, days: 1 }
];
const partial = E.herdAmu(S, cats, classified);
assert.ok(Number.isNaN(partial.ameg_b_share), 'unknown AMEG does not mean non-B');
assert.deepStrictEqual(partial.ameg_b_bounds, [0.2, 0.5]);
assert.deepStrictEqual(E.herdAmu(S, cats, classified.slice(2)).ameg_b_bounds, [0, 1]);
assert.strictEqual(E.herdAmu(S, cats, []).ameg_b_bounds, null);
console.log('v2 engine: all tests OK (' + nCmp + ' shared vector values within tolerance; largest difference ' + maxAbs.toExponential(2) + ' absolute, ' + maxRel.toExponential(2) + ' relative)');
