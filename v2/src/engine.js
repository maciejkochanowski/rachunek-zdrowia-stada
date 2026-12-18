/* Rachunek zdrowia stada 2.0: evidence ladder, minimax regret, price risk, AMU indicator.
   Uses Model (src/model.js, v1.1, unchanged) and a SPEC object (spec/model-spec.json).
   Mirrors python/rzs; shared vectors in tests/vectors check that both agree. */
var Engine = (function () {
  'use strict';
  var OUT = ['dAdg', 'dMort', 'dFcr'];
  function val(e) { return (e && typeof e === 'object' && 'value' in e) ? e.value : e; }
  function num(x) { x = +x; return isFinite(x) ? x : 0; }

  function hull(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k].slice();
    for (k in b) o[k] = (k in o) ? [Math.min(o[k][0], b[k][0]), Math.max(o[k][1], b[k][1])] : b[k].slice();
    return o;
  }
  function qbounds(q, precision, support) {
    var h = precision / 2, a = support[0], b = support[1];
    var lo = (a + Math.max(a, q[0] - h) + Math.max(a, q[1] - h) + Math.max(a, q[2] - h)) / 4;
    var hi = (Math.min(b, q[0] + h) + Math.min(b, q[1] + h) + Math.min(b, q[2] + h) + b) / 4;
    return [lo, hi];
  }
  function componentBox(S, name) {
    var lad = S.ladder, c = lad.components[name], z = val(lad.z_975), box = {}, ev;
    if (c.type === 'fixed') { for (var k in c.values) box[k] = [c.values[k], c.values[k]]; return box; }
    ev = S.evidence[c.from];
    if (c.type === 'point' || c.type === 'normal_ci') {
      ['dAdg', 'dMort'].forEach(function (o) {
        if (!ev[o]) return;
        var w = c.type === 'point' ? 0 : z * ev[o].se;
        box[o] = [ev[o].est - w, ev[o].est + w];
      });
      return box;
    }
    if (c.type === 'median_diff') {
      [['adg', 'dAdg', 1], ['mort', 'dMort', -1], ['fcr', 'dFcr', -1]].forEach(function (t) {
        var e = ev[t[0]], d = t[2] * (e.after[1] - e.before[1]) + 0, p = c.rounding ? e.precision : 0;  /* + 0 turns -0 into 0 */
        box[t[1]] = [d - p, d + p];
      });
      return box;
    }
    if (c.type === 'quartile_mean_bounds') {
      [['adg', 'dAdg'], ['mort', 'dMort'], ['fcr', 'dFcr']].forEach(function (t) {
        var e = ev[t[0]], sup = lad.support[t[0]];
        var B = qbounds(e.before, e.precision, sup), A = qbounds(e.after, e.precision, sup);
        box[t[1]] = t[0] === 'adg' ? [A[0] - B[1], A[1] - B[0]] : [B[0] - A[1], B[1] - A[0]];
      });
      return box;
    }
    throw new Error('unknown component type ' + c.type);
  }
  function rungBoxes(S) {
    var out = [], prev = {};
    S.ladder.rungs.forEach(function (r) {
      if (r.kind === 'user') return;
      var box = hull(prev, {});
      r.add.forEach(function (c) { box = hull(box, componentBox(S, c)); });
      OUT.forEach(function (o) { if (!(o in box)) throw new Error('rung ' + r.id + ' leaves ' + o + ' undefined'); });
      out.push({ id: r.id, box: box });
      prev = box;
    });
    return out;
  }
  function corners(box) {
    var lists = OUT.map(function (o) { return box[o][0] === box[o][1] ? [box[o][0]] : [box[o][0], box[o][1]]; });
    var res = [];
    lists[0].forEach(function (x) { lists[1].forEach(function (y) { lists[2].forEach(function (z) {
      res.push({ dAdg: x, dMort: y, dFcr: z });
    }); }); });
    return res;
  }
  // Use the shared absolute PLN tolerance before deciding the sign of a net benefit.
  function cleanNet(x) { return Math.abs(x) < 1e-6 ? 0 : x; }
  // Invert the v1.1 feed equation for a measured or assumed whole-herd FCR.
  // Only an estimated R0 uses the user's additional feed saving.
  function scenario(b, a, ch) {
    var r = Model.run(b, a, ch);
    if (ch.finalFcr != null) {
      if (!Number.isFinite(ch.finalFcr) || ch.finalFcr <= 0) throw new RangeError('finalFcr must be positive');
      var m = r.B.mort / 100, s = 1 - m;
      var beforeSaving = (r.A.feed - (r.A.days - r.B.days) * a.fm) / (b.wo - b.wi);
      var residual = beforeSaving - ch.finalFcr * s / (s + a.k * m);
      r = Model.run(b, a, Object.assign({}, ch, { dFcr: residual }));
    }
    r.net = cleanNet(r.net);
    return r;
  }
  function fcrMetrics(b, r) {
    var exposure = r.B.pigs * (1 - r.B.mort / 100) * (b.wo - b.wi) * b.feedPrice / 1000;
    return { limit: r.B.fcr + r.net / exposure, perPig: r.net / r.B.pigs,
             flatNet: cleanNet(r.net + exposure * (r.B.fcr - b.fcr)), perPoint: exposure / 100 };
  }
  function batchAccount(x) {
    if (!Number.isSafeInteger(x.placed) || !Number.isSafeInteger(x.sold) || x.placed < x.sold || x.sold < 1 ||
        ![x.wi, x.wo, x.kg, x.sales, x.stock, x.feed, x.other].every(Number.isFinite) ||
        x.wi <= 0 || x.wo <= x.wi || x.kg <= 0 || Math.min(x.sales, x.stock, x.feed, x.other) < 0) return null;
    var fcr = x.kg / (x.sold * (x.wo - x.wi)), margin = (x.sales - x.stock - x.feed - x.other) / x.placed;
    return Number.isFinite(fcr) && Number.isFinite(margin) ? { fcr: fcr, margin: margin } : null;
  }
  function evidenceRun(b, a, change, th) {
    return scenario(b, a, Object.assign({}, change, th, { finalFcr: b.fcr - th.dFcr }));
  }
  function validBox(b, box) {
    return b.adg + box.dAdg[0] > 0 && b.mort - box.dMort[0] < 100 && b.fcr > box.dFcr[1];
  }
  function limits(change, L, U) {
    var y = change.years, lump = num(change.oneOff) / (y > 0 ? y : 1);
    return { L: L, U: U, G_L: L + lump, G_U: U + lump, clamp: false };
  }
  function bounds(b, a, change, box) {
    if (!validBox(b, box)) throw new RangeError('invalid herd or effect range');
    var L = Infinity, U = -Infinity;
    corners(box).forEach(function (th) {
      var r = evidenceRun(b, a, change, th);
      if (r.net < L) L = r.net;
      if (r.net > U) U = r.net;
    });
    return limits(change, L, U);
  }
  function decide(L, U) {
    var d;
    if (L >= 0 && U > 0) d = 'adopt_dominant';
    else if (U <= 0 && L < 0) d = 'reject_dominated';
    else if (L + U > 0) d = 'adopt_minimax_regret';
    else if (L + U < 0) d = 'reject_minimax_regret';
    else d = 'indifferent';
    return { decision: d, max_regret_adopt: Math.max(0, -L), max_regret_reject: Math.max(0, U) };
  }
  /* Use G_L, G_U for the total annual fixed cost or L, U for additional spending. */
  function thresholds(lo, hi) {
    return { dominant_up_to: lo, minimax_regret_up_to: (lo + hi) / 2 };
  }
  function ladder(S, b, a, change, userTheta, boxes) {
    var rows = [];
    if (userTheta) {
      var user = scenario(b, a, Object.assign({}, change, userTheta)), d = b.fcr - user.B.fcr;
      var adg = num(userTheta.dAdg), mort = num(userTheta.dMort);
      rows.push({ id: 'R0', box: { dAdg: [adg, adg], dMort: [mort, mort], dFcr: [d, d] } });
    }
    rows = rows.concat(boxes || rungBoxes(S));
    return rows.map(function (r) {
      var bd = r.id === 'R0' ? limits(change, user.net, user.net) : bounds(b, a, change, r.box);
      var dc = decide(bd.L, bd.U);
      return Object.assign({ id: r.id, box: r.box }, bd, dc, thresholds(bd.G_L, bd.G_U));
    });
  }

  /* Price risk */
  function mulberry32(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function percentile(s, q) {
    var n = s.length, pos = q * (n - 1), lo = Math.floor(pos);
    if (lo >= n - 1) return s[n - 1];
    return s[lo] + (pos - lo) * (s[lo + 1] - s[lo]);
  }
  /* Bootstrap of observed annual price changes: one pair (live pig, feed) per draw */
  function draws(n, seed, pairs) {
    var rng = mulberry32(seed), out = [], m = pairs.length;
    for (var i = 0; i < n; i++) out.push(pairs[Math.floor(rng() * m)]);
    return out;
  }
  function sortNum(x) { return x.slice().sort(function (p, q) { return p - q; }); }
  function simulate(b, a, change, userTheta, boxes, n, seed, pairs) {
    var nb0 = [], per = {};
    boxes.forEach(function (r) { per[r.id] = { L: [], U: [], adopt: 0, dominant: 0, dominated: 0 }; });
    // Repeated draws of the same historical year have identical budgets.
    var cache = new Map();
    draws(n, seed, pairs).forEach(function (d) {
      var bb = Object.assign({}, b, { price: b.price * d[0], feedPrice: b.feedPrice * d[1] });
      if (!cache.has(d)) {
        var values = {};
        if (userTheta) values.R0 = scenario(bb, a, Object.assign({}, change, userTheta)).net;
        boxes.forEach(function (r) { values[r.id] = bounds(bb, a, change, r.box); });
        cache.set(d, values);
      }
      var year = cache.get(d);
      if (userTheta) nb0.push(year.R0);
      boxes.forEach(function (r) {
        var bd = year[r.id], dc = decide(bd.L, bd.U).decision, st = per[r.id];
        st.L.push(bd.L); st.U.push(bd.U);
        if (dc.indexOf('adopt') === 0) st.adopt++;
        if (dc === 'adopt_dominant') st.dominant++;
        if (dc === 'reject_dominated') st.dominated++;
      });
    });
    var res = {};
    if (nb0.length) {
      var s = sortNum(nb0), sum = 0, neg = 0;
      nb0.forEach(function (v) { sum += v; if (v < 0) neg++; });
      res.R0 = { mean: sum / n, p05: percentile(s, 0.05), p50: percentile(s, 0.5), p95: percentile(s, 0.95), p_negative: neg / n };
    }
    boxes.forEach(function (r) {
      var st = per[r.id];
      res[r.id] = { L_p05: percentile(sortNum(st.L), 0.05), U_p95: percentile(sortNum(st.U), 0.95),
                    share_adopt: st.adopt / n, share_dominant: st.dominant / n, share_dominated: st.dominated / n };
    });
    return res;
  }

  /* Sensitivity of R4 to its support: supports widened from the quartile hull by c x the larger IQR */
  function supportAt(S, c) {
    var ev = S.evidence.minapig_finishing, lim = S.ladder.support_breakdown.physical_limits, out = {};
    ['adg', 'mort', 'fcr'].forEach(function (v) {
      var e = ev[v], iqr = Math.max(e.before[2] - e.before[0], e.after[2] - e.after[0]);
      var lo = Math.min(e.before[0], e.after[0]) - c * iqr, hi = Math.max(e.before[2], e.after[2]) + c * iqr;
      if (lim[v][0] !== null) lo = Math.max(lim[v][0], lo);
      if (lim[v][1] !== null) hi = Math.min(lim[v][1], hi);
      out[v] = [lo, hi];
    });
    return out;
  }
  function r4BoxWithSupport(S, support) {
    var S2 = Object.assign({}, S, { ladder: Object.assign({}, S.ladder, { support: Object.assign({}, S.ladder.support, support) }) });
    var rows = rungBoxes(S2);
    return rows[rows.length - 1].box;
  }
  function r4Breakdown(S, b, a, change) {
    var g = val(S.ladder.support_breakdown.c_grid), steps = Math.round((g[1] - g[0]) / g[2]);
    if (!validBox(b, r4BoxWithSupport(S, supportAt(S, g[1])))) return null;
    var at = function (c) { var box = r4BoxWithSupport(S, supportAt(S, c)), bd = bounds(b, a, change, box); return { c: c, L: bd.L, U: bd.U, decision: decide(bd.L, bd.U).decision, support: supportAt(S, c) }; };
    var base = at(g[0]), flip = null;
    for (var i = 1; i <= steps; i++) {
      var c = Math.round((g[0] + i * g[2]) * 1e6) / 1e6, r = at(c);
      if (r.decision !== base.decision) { flip = r; break; }
    }
    return { at_hull: base, first_change: flip, conventions: val(S.ladder.support_breakdown.conventions).map(at) };
  }

  /* Antimicrobial use */
  function treatmentDays(row, weights) {
    if (row.mg !== undefined && row.mg !== null && row.mg !== '') {
      if (!(row.dddvet > 0)) throw new Error('dddvet must be > 0 when mg is given');
      return row.mg / (row.dddvet * weights[row.category]);
    }
    return Math.max(0, num(row.animals)) * Math.max(0, num(row.days));
  }
  function dddvet(S, substance, route) {
    var d = S.amu.dddvet, name = d.aliases[substance] || substance, found = null, oral = null;
    d.rows.forEach(function (r) { if (r[0] === name && r[1] === route) found = r; if (r[0] === name && r[1] === 'Oral except premix') oral = r; });
    if (found) return found[2];
    if (route === 'Premix' && oral) return oral[2];
    throw new Error('no EMA DDDvet for ' + substance + ' (' + route + ')');
  }
  function amegCategory(S, substance) {
    var subs = S.amu.ameg.substances;
    return subs[substance] || subs[substance.split('_')[0]] || '';
  }
  function resolve(S, row) {
    var r = Object.assign({}, row);
    if (r.substance) {
      if (r.mg !== undefined && r.mg !== null && r.mg !== '' && !r.dddvet) r.dddvet = dddvet(S, r.substance, r.route || 'Oral except premix');
      if (!r.ameg) r.ameg = amegCategory(S, r.substance);
    }
    return r;
  }
  function herdAmu(S, categories, rows) {
    var per = val(S.amu.ti_per), weights = val(S.amu.weights_kg), td = {}, group = 0, bd = 0, unknown = 0, total = 0, c;
    for (c in categories) td[c] = 0;
    rows.forEach(function (r0) {
      var r = resolve(S, r0);
      if (!(r.category in categories)) throw new Error('unknown category ' + r.category);
      var t = treatmentDays(r, weights);
      td[r.category] += t;
      if (r.mode === 'group') group += t;
      if (r.ameg === 'B') bd += t;
      else if (['A', 'C', 'D'].indexOf(r.ameg) < 0) unknown += t;
    });
    var ti = {}, sw = 0, sd = 0;
    for (c in categories) {
      total += td[c];
      ti[c] = categories[c].animal_days > 0 ? per * td[c] / categories[c].animal_days : NaN;
      if (categories[c].stage_days) { sw += ti[c] * categories[c].stage_days; sd += categories[c].stage_days; }
    }
    return { treatment_days: td, ti: ti, total_treatment_days: total,
             group_share: total > 0 ? group / total : NaN,
             ameg_b_share: total > 0 && !unknown ? bd / total : NaN,
             ameg_b_bounds: total > 0 ? [bd / total, Math.min(1, (bd + unknown) / total)] : null,
             lifetime_ti: sd > 0 ? sw / sd : NaN };
  }

  /* Whole batch feed, including losses, divided by the gain of pigs sold.
     Allow for both weights rounded to 0.1 kg and the stated FCR rounded to 0.01. */
  function feedCheck(wi, wo, fcr, sold, kg) {
    if (![wi, wo, fcr, kg].every(Number.isFinite) || !(wi > 0 && wo > wi && fcr > 0 && kg > 0) ||
        !Number.isSafeInteger(sold) || sold < 1) return null;
    var gain = wo - wi, expected = sold * gain * fcr, observed = kg / (sold * gain);
    if (!Number.isFinite(expected) || !Number.isFinite(observed)) return null;
    var lo = sold * Math.max(0, gain - 0.1) * Math.max(0, fcr - 0.005);
    var hi = sold * (gain + 0.1) * (fcr + 0.005), eps = 1e-12 * kg;
    return { observed: observed, expected: expected, consistent: kg >= lo - eps && kg <= hi + eps };
  }

  /* Keep the cost of the programme and its annualised investment only. */
  function noImprovement(b, a, change) {
    var cost = Model.run(b, a, { costPerPig: change.costPerPig, oneOff: change.oneOff, years: change.years }).B.cost;
    return cost === 0 ? 0 : -cost;
  }

  /* Programme level */
  function reductionInterval(S, includeSensitivity) {
    var v = [];
    S.programme.datasets.forEach(function (d) { if (includeSensitivity || !d.sensitivity_only) v = v.concat(d.reduction_pct); });
    return [Math.min.apply(null, v) / 100, Math.max.apply(null, v) / 100];
  }
  /* Only ADG affects throughput. Use the selected row even if it is a point. */
  function annualCostBounds(b, a, change, box) {
    var costs = box.dAdg.map(function (dAdg) {
      return Model.run(b, a, Object.assign({}, change, { dAdg: dAdg })).B.cost;
    });
    return sortNum(costs);
  }
  function ratioBounds(x1, x2, y1, y2) { var c = [x1 / y1, x1 / y2, x2 / y1, x2 / y2]; return [Math.min.apply(null, c), Math.max.apply(null, c)]; }
  function costPerAvoidedDay(td, rLo, rHi, L, U, annualCost) {
    if (!Number.isFinite(rLo) || !(rLo <= rHi && rHi <= 1)) throw new RangeError('expected rLo <= rHi <= 1');
    var y1 = td * rLo, y2 = td * rHi, out = { avoided_days: [y1, y2] };
    if (!(y1 > 0)) { out.gross = null; out.net = null; return out; }
    var cost = Array.isArray(annualCost) ? annualCost : [annualCost, annualCost];
    out.gross = ratioBounds(cost[0], cost[1], y1, y2);
    out.net = ratioBounds(-U, -L, y1, y2);
    return out;
  }

  return { val: val, componentBox: componentBox, rungBoxes: rungBoxes, corners: corners, bounds: bounds, decide: decide,
           ladder: ladder, thresholds: thresholds, annualCostBounds: annualCostBounds,
           feedCheck: feedCheck, noImprovement: noImprovement, batchAccount: batchAccount,
           scenario: scenario, fcrMetrics: fcrMetrics, evidenceRun: evidenceRun, validBox: validBox,
           mulberry32: mulberry32, percentile: percentile, draws: draws, simulate: simulate,
           supportAt: supportAt, r4Breakdown: r4Breakdown,
           treatmentDays: treatmentDays, herdAmu: herdAmu, dddvet: dddvet, amegCategory: amegCategory, reductionInterval: reductionInterval, costPerAvoidedDay: costPerAvoidedDay };
})();
if (typeof module !== 'undefined') module.exports = Engine;
