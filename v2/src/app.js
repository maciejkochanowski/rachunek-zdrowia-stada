/* Rachunek zdrowia stada 2.4: interface. Model (v1.1), Engine, SPEC and I18N are defined before this file. */
(function () {
  'use strict';
  var V = Engine.val;
  var KEY = 'rzs2';
  var FIELDS_HERD = [
    ['n', 'f_n', '', 'numeric'], ['wi', 'f_wi', 'u_kg'], ['wo', 'f_wo', 'u_kg'], ['adg', 'f_adg', 'u_gd'],
    ['fcr', 'f_fcr', 'u_kgkg'], ['mort', 'f_mort', 'u_pct'], ['PRICE', '', ''], ['feedPrice', 'f_feed', 'u_zlt'],
    ['weaner', 'f_weaner', 'u_zl'], ['vet', 'f_vet', 'u_zl'], ['dayCost', 'f_day', 'u_zl'], ['emptyDays', 'f_empty', 'u_days', 'numeric']
  ];
  var FIELDS_EFFECT = [['dAdg', 'f_dadg', 'u_gd'], ['dMort', 'f_dmort', 'u_pp'], ['finalFcr', 'f_final', 'u_kgkg'], ['dFcr', 'f_dfcr', 'u_kgkg'], ['dVet', 'f_dvet', 'u_zl']];
  var BATCH_KEYS = ['placed', 'sold', 'wi', 'wo', 'kg', 'sales', 'stock', 'feed', 'other'];
  var FIELDS_COST = [['costPerPig', 'f_cpp', 'u_zl'], ['oneOff', 'f_one', 'u_zl'], ['years', 'f_years', 'u_years', 'numeric']];
  var CATS = ['suckling', 'weaned', 'fattening', 'sows'];

  function blank() {
    var lang = (navigator.language || 'pl').toLowerCase().indexOf('pl') === 0 ? 'pl' : 'en', dec = lang === 'pl' ? ',' : '.';
    return {
      lang: lang,
      tab: 'herd', stage: 'fin',
      herd: { fin: { refill: false, emptyDays: String(V(SPEC.defaults.empty_days)) }, nur: { refill: false, emptyDays: String(V(SPEC.defaults.empty_days)) } },
      assume: { k: String(V(SPEC.core.k_dead_share)).replace('.', dec), mj: String(V(SPEC.core.feed_energy_mj_me_per_kg)).replace('.', dec) },
      change: { fin: { years: String(V(SPEC.defaults.amortisation_years)) }, nur: { years: String(V(SPEC.defaults.amortisation_years)) } },
      amu: { cats: { suckling: {}, weaned: {}, fattening: {}, sows: {} }, rows: [] },
      prog: { td: '', rlo: '', rhi: '', rung: 'R3' }
    };
  }
  var state = blank();
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && saved.herd) state = Object.assign(blank(), saved); } catch (e) { /* storage unavailable */ }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  function T(k) { var d = I18N[state.lang]; return k in d ? d[k] : k; }
  function F(k, map) { var s = T(k); for (var m in map) s = s.split('{' + m + '}').join(map[m]); return s; }
  function P(s) {
    if (s === undefined || s === null || String(s).trim() === '') return NaN;
    var x = Number(String(s).replace(/\s/g, '').replace(',', '.'));
    return isFinite(x) ? x : NaN;
  }
  function Z(s) { var x = P(s); return isFinite(x) ? x : 0; }
  function nf(x, d) {
    if (!isFinite(x)) return '–';
    return new Intl.NumberFormat(T('locale'), { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  }
  function money(x) { return nf(Math.abs(x) < 0.005 ? 0 : x, Math.abs(x) >= 0.005 && Math.abs(x) < 0.5 ? 2 : 0) + ' ' + T('cur'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- inputs ---------- */
  function field(scope, key, label, unit, mode, value) {
    var id = 'f-' + scope + '-' + key;
    return '<div class="field"><label for="' + id + '">' + esc(T(label)) + '</label><div class="inp"><input id="' + id + '" data-scope="' + scope +
      '" data-k="' + key + '" inputmode="' + (mode || 'decimal') + '" value="' + esc(value === undefined ? '' : value) + '"><span class="u">' + (unit ? esc(T(unit)) : '') + '</span></div></div>';
  }
  function herdFields() {
    var h = state.herd[state.stage];
    return FIELDS_HERD.map(function (f) {
      if (f[0] === 'PRICE') return state.stage === 'fin' ? field('herd', 'price', 'f_price', 'u_zlkg', 'decimal', h.price) : field('herd', 'exitValue', 'f_exit', 'u_zl', 'decimal', h.exitValue);
      return field('herd', f[0], f[1], f[2], f[3], h[f[0]]);
    }).join('');
  }

  function feedFields(h) {
    return '<details class="feed-check"' + (h.batchSold || h.batchFeed ? ' open' : '') + '><summary>' + esc(T('feed_title')) + '</summary>' +
      '<p class="hint">' + esc(T('feed_help')) + '</p><div class="fields">' +
      field('herd', 'batchSold', 'feed_sold', '', 'numeric', h.batchSold) +
      field('herd', 'batchFeed', 'feed_kg', 'u_kg', 'decimal', h.batchFeed) +
      '</div></details><div id="res-fcr" role="status"></div>';
  }
  function resFeedCheck() {
    var h = state.herd[state.stage];
    if ([h.batchSold, h.batchFeed].every(function (v) { return v == null || !String(v).trim(); })) return '';
    var c = Engine.feedCheck(P(h.wi), P(h.wo), P(h.fcr), P(h.batchSold), P(h.batchFeed));
    if (!c) return '<p class="note warn">' + esc(T('feed_invalid')) + '</p>';
    return '<p class="note' + (c.consistent ? '' : ' warn') + '"><strong>' +
      esc(F('feed_actual', { fcr: nf(c.observed, 3) })) + '</strong> ' +
      esc(F('feed_expected', { kg: nf(c.expected, 2) })) + ' ' + esc(T(c.consistent ? 'feed_ok' : 'feed_warn')) + '</p>';
  }

  function hasValue(v) { return v != null && String(v).trim() !== ''; }
  function batchFields(h) {
    var labels = T('batch_fields');
    var rows = BATCH_KEYS.map(function (key, i) {
      return '<tr><th scope="row">' + esc(labels[i]) + '</th>' + ['batchA', 'batchB'].map(function (side) {
        var val = (h[side] || {})[key];
        return '<td><input class="txt" id="f-' + side + '-' + key + '" data-scope="' + side + '" data-k="' + key +
          '" aria-label="' + esc(T(side) + ' · ' + labels[i]) + '" inputmode="' + (i < 2 ? 'numeric' : 'decimal') +
          '" value="' + esc(hasValue(val) ? val : '') + '"></td>';
      }).join('') + '</tr>';
    }).join('');
    return '<details id="compare-batches" class="feed-check"' + (h.batchA || h.batchB ? ' open' : '') +
      '><summary>' + esc(T('batch_title')) + '</summary><p class="hint">' + esc(T('batch_help')) + '</p>' +
      '<table class="batches"><thead><tr><th></th><th scope="col">' + esc(T('batchA')) + '</th><th scope="col">' +
      esc(T('batchB')) + '</th></tr></thead><tbody>' + rows + '</tbody></table><div id="res-batches" role="status"></div></details>';
  }
  function resBatches() {
    var h = state.herd[state.stage], started = false;
    var results = ['batchA', 'batchB'].map(function (side) {
      var source = h[side] || {}, batch = {};
      BATCH_KEYS.forEach(function (k) {
        if (hasValue(source[k])) started = true;
        batch[k] = k === 'other' && !hasValue(source[k]) ? 0 : P(source[k]);
      });
      return Engine.batchAccount(batch);
    });
    if (!started) return '';
    var x = results[0], y = results[1];
    if (!x || !y) return '<p class="note warn">' + esc(T('batch_invalid')) + '</p>';
    return row(T('batch_fcr'), nf(x.fcr, 3) + ' → ' + nf(y.fcr, 3)) +
      row(T('batch_margin'), nf(x.margin, 2) + ' → ' + nf(y.margin, 2)) +
      row(T('batch_diff'), nf(y.margin - x.margin, 2) + ' ' + T('cur')) + '<p class="hint">' + esc(T('batch_note')) + '</p>';
  }
  function herdObj() {
    var h = state.herd[state.stage], b = {};
    ['n', 'wi', 'wo', 'adg', 'fcr', 'mort', 'feedPrice', 'weaner', 'vet', 'dayCost', 'emptyDays'].forEach(function (k) { b[k] = P(h[k]); });
    b.price = state.stage === 'fin' ? P(h.price) : P(h.exitValue) / b.wo;
    b.refill = !!h.refill;
    if (!isFinite(b.emptyDays)) b.emptyDays = 0;
    if (!isFinite(b.vet)) b.vet = 0;
    if (!isFinite(b.dayCost)) b.dayCost = 0;
    if (!isFinite(b.weaner)) b.weaner = 0;
    var bad = [];
    if (!(b.n > 0)) bad.push(T('f_n'));
    if (!(b.wi > 0)) bad.push(T('f_wi'));
    if (!(b.wo > b.wi)) bad.push(T('f_wo'));
    if (!(b.adg > 0)) bad.push(T('f_adg'));
    if (!(b.fcr > 0)) bad.push(T('f_fcr'));
    if (!(b.mort >= 0 && b.mort < 100)) bad.push(T('f_mort'));
    if (!(b.price > 0)) bad.push(T(state.stage === 'fin' ? 'f_price' : 'f_exit'));
    if (!(b.feedPrice > 0)) bad.push(T('f_feed'));
    var k = P(state.assume.k), mj = P(state.assume.mj);
    if (!(k >= 0 && k <= 1)) bad.push(T('f_k'));
    if (!(mj > 0)) bad.push(T('f_mj'));
    var empty = ['n', 'wi', 'wo', 'adg', 'fcr', 'mort', 'feedPrice'].every(function (q) { return String(h[q] || '').trim() === ''; });
    return { b: b, a: bad.length ? null : { k: k, fm: Model.maintenanceFeed(b.wi, b.wo, mj) }, bad: bad, empty: empty };
  }
  function changeObj() {
    var c = state.change[state.stage], y = P(c.years), bad = [], direct = hasValue(c.finalFcr);
    FIELDS_EFFECT.concat(FIELDS_COST).forEach(function (f) {
      var v = c[f[0]];
      if (f[0] === 'dFcr' && direct) return;
      if (f[0] === 'finalFcr') {
        if (direct && !(P(v) > 0)) bad.push(T('f_final'));
      } else if (f[0] === 'years') {
        if (Z(c.oneOff) !== 0 && !(y > 0)) bad.push(T('f_years'));
      } else if (v != null && String(v).trim() && !isFinite(P(v))) bad.push(T(f[1]));
    });
    return { bad: bad, costs: { dVet: Z(c.dVet), costPerPig: Z(c.costPerPig), oneOff: Z(c.oneOff), years: y > 0 ? y : 1 },
             theta: { dAdg: Z(c.dAdg), dMort: Z(c.dMort), dFcr: direct ? 0 : Z(c.dFcr), finalFcr: direct ? P(c.finalFcr) : null } };
  }

  /* ---------- computation ---------- */
  var R = null;
  function compute() {
    var h = herdObj();
    if (!h.a) { R = { error: h.empty ? T('missing') : F('bad_input', { f: h.bad.join(', ') }) }; return; }
    var ch = changeObj(), b = h.b, a = h.a;
    if (b.adg + ch.theta.dAdg <= 0) ch.bad.push(T('f_dadg'));
    if (b.mort - ch.theta.dMort >= 100) ch.bad.push(T('f_dmort'));
    if (ch.bad.length) { R = { error: F('bad_input', { f: ch.bad.join(', ') }) }; return; }
    var run = Engine.scenario(b, a, Object.assign({}, ch.costs, ch.theta));
    if (!(run.B.fcr > 0) || !isFinite(run.B.fcr)) { R = { error: T('fcr_invalid') }; return; }
    var boxes = state.stage === 'fin' ? Engine.rungBoxes(SPEC).filter(function (r) { return Engine.validBox(b, r.box); }) : [];
    var rows = Engine.ladder(SPEC, b, a, ch.costs, ch.theta, boxes);
    if (state.tab === 'prog') { R = { b: b, a: a, ch: ch, rows: rows }; return; }
    var pr = SPEC.price_risk;
    var sim = Engine.simulate(b, a, ch.costs, ch.theta, boxes, V(pr.draws), V(pr.seed), pr.pairs);
    var width = null;
    if (boxes.some(function (r) { return r.id === 'R3'; })) {
      var box = boxes.filter(function (r) { return r.id === 'R3'; })[0].box, mid = {}, w = {};
      ['dAdg', 'dMort', 'dFcr'].forEach(function (o) { mid[o] = (box[o][0] + box[o][1]) / 2; });
      ['dAdg', 'dMort', 'dFcr'].forEach(function (o) {
        var lo = Object.assign({}, mid), hi = Object.assign({}, mid);
        lo[o] = box[o][0]; hi[o] = box[o][1];
        w[o] = Math.abs(Engine.evidenceRun(b, a, ch.costs, hi).net - Engine.evidenceRun(b, a, ch.costs, lo).net);
      });
      width = w;
    }
    R = { b: b, a: a, ch: ch, run: run, rows: rows, sim: sim, width: width, r4: boxes.length === 4 ? Engine.r4Breakdown(SPEC, b, a, ch.costs) : null };
  }

  /* ---------- rendering ---------- */
  var TABS = [['herd', 'tab_herd'], ['ladder', 'tab_ladder'], ['amu', 'tab_amu'], ['prog', 'tab_prog'], ['about', 'tab_about']];
  function renderShell() {
    document.documentElement.lang = state.lang;
    document.title = T('title');
    document.getElementById('t-title').textContent = T('title');
    document.getElementById('t-sub').textContent = T('subtitle');
    document.getElementById('langbtn').textContent = T('other_lang');
    document.getElementById('tablist').innerHTML = TABS.map(function (t, i) {
      return '<button type="button" role="tab" data-act="tab" data-tab="' + t[0] + '" aria-selected="' + (state.tab === t[0]) + '"><span class="no">' + (i + 1) + '</span>' + esc(T(t[1])) + '</button>';
    }).join('');
    ['example', 'save', 'load', 'clear'].forEach(function (k) { document.getElementById('b-' + k).textContent = T(k); });
    document.getElementById('t-foot').textContent = T('footer');
    document.getElementById('t-v11').textContent = T('v11_link');
    document.getElementById('t-spec').textContent = T('spec_v') + ' ' + SPEC.spec_version + '.';
  }
  function stageSwitch() {
    return '<div class="field wide"><label>' + esc(T('stage')) + '</label><div class="seg stage">' +
      [['fin', 'stage_fin'], ['nur', 'stage_nur']].map(function (s) {
        return '<button type="button" data-act="stage" data-stage="' + s[0] + '" aria-pressed="' + (state.stage === s[0]) + '">' + esc(T(s[1])) + '</button>';
      }).join('') + '</div></div>';
  }
  function tabHerd() {
    var c = state.change[state.stage], h = state.herd[state.stage];
    return '<div class="cols"><div class="col">' +
      '<h2>' + esc(T('h_herd')) + '</h2><div class="fields">' + stageSwitch() + herdFields() + '</div>' +
      feedFields(h) + batchFields(h) +
      '<label class="chk"><input type="checkbox" data-scope="herd" data-k="refill"' + (h.refill ? ' checked' : '') + '>' + esc(T('f_refill')) + '</label>' +
      '<h2>' + esc(T('h_assume')) + '</h2><div class="fields">' + field('assume', 'k', 'f_k', 'u_share', 'decimal', state.assume.k) + field('assume', 'mj', 'f_mj', 'u_mj', 'decimal', state.assume.mj) + '</div>' +
      '<p class="hint">' + esc(T('note_assume')) + '</p>' +
      '</div><div class="col">' +
      '<h2>' + esc(T('h_effect')) + '</h2><div class="fields">' + FIELDS_EFFECT.map(function (f) { return field('change', f[0], f[1], f[2], f[3], c[f[0]]); }).join('') + '</div>' +
      '<p class="hint">' + esc(T('fcr_help')) + '</p>' +
      '<h2>' + esc(T('h_cost')) + '</h2><div class="fields">' + FIELDS_COST.map(function (f) { return field('change', f[0], f[1], f[2], f[3], c[f[0]]); }).join('') + '</div>' +
      '<h2>' + esc(T('h_result')) + '</h2><div id="res-herd"></div></div></div>';
  }
  function resHerd() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var r = R.run, s = R.sim.R0, pr = SPEC.price_risk;
    var m = Engine.fcrMetrics(R.b, r);
    var sign = function (x) { return Math.abs(x) < 0.005 ? 0 : Math.sign(x); };
    var note = sign(m.flatNet) !== sign(r.net) ? 'sensitive' : sign(r.net) > 0 ? 'both_gain' : sign(r.net) < 0 ? 'both_loss' : 'both_zero';
    if (Math.abs(r.A.fcr - r.B.fcr) < 1e-10) note = 'same_fcr';
    return '<p class="kicker">' + esc(T('r_net')) + '</p><p class="big ' + (r.net >= 0 ? 'good' : 'bad') + '">' + money(r.net) + '</p><p class="kicker">' + esc(T('r_per_year')) + '</p>' +
      '<p class="per-pig">' + esc(F('per_pig', { value: nf(m.perPig, 2) + ' ' + T('cur') })) + '</p>' +
      row(T('r_margin_a'), money(r.A.parts.margin)) + row(T('r_margin_b'), money(r.B.parts.margin)) + row(T('r_pigs_b'), nf(r.B.pigs, 0)) + row(T('r_cost'), money(r.B.cost)) +
      row(T('r_fcr'), nf(r.A.fcr, 3) + ' → ' + nf(r.B.fcr, 3)) +
      row(T('fcr_limit'), m.limit > 0 ? nf(m.limit, 4) : '–') +
      '<p class="hint">' + esc(m.limit > 0 ? F('limit_hint', { cost: money(m.perPoint) }) : T('limit_none')) + '</p>' +
      '<div class="note' + (note === 'sensitive' ? ' warn' : '') + '" id="res-flat"><p><strong>' +
      esc(F('flat_result', { fcr: nf(r.A.fcr, 3), net: money(m.flatNet) })) + '</strong></p><p>' + esc(T(note)) + '</p></div>' +
      '<div id="res-zero"></div>' +
      '<h3>' + esc(F('r_price_risk', { y0: pr.years[0], y1: pr.years[1], n: nf(V(pr.draws), 0) })) + '</h3>' +
      row(T('r_p05'), money(s.p05)) + row(T('r_p50'), money(s.p50)) + row(T('r_p95'), money(s.p95)) + row(T('r_pneg'), nf(100 * s.p_negative, 1) + ' %');
  }
  function resZero() {
    if (R.error) return '';
    var net = Engine.noImprovement(R.b, R.a, R.ch.costs);
    return '<div class="note"><p><strong>' + esc(F('zero_result', { net: money(net) })) + '</strong></p><p>' +
      esc(T('zero_help')) + (state.tab === 'prog' ? ' ' + esc(T('zero_amu')) : '') + '</p></div>';
  }
  function row(l, v) { return '<div class="row"><span>' + esc(l) + '</span><strong>' + v + '</strong></div>'; }

  function tabLadder() { return '<p class="lead">' + esc(T('ladder_lead')) + '</p><div id="res-ladder"></div>'; }
  function ivl(x, d) { return x[0] === x[1] ? nf(x[0], d) : nf(x[0], d) + ' ' + T('to') + ' ' + nf(x[1], d); }
  function resLadder() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var rungs = {}; SPEC.ladder.rungs.forEach(function (r) { rungs[r.id] = r; });
    var html = state.stage !== 'fin' ? '<p class="note">' + esc(T('ladder_nursery')) + '</p>' : '';
    html += '<div class="scroll"><table class="lad"><thead><tr><th>' + [T('th_rung'), T('th_assumption'), T('th_adg'), T('th_mort'), T('th_fcr'), T('th_nb'), T('th_decision'), T('th_dom'), T('th_mmr'), T('th_share')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>';
    var last = R.rows[R.rows.length - 1];
    if (last.id === 'R4') {
      var key = last.L > 0 ? 'range_gain' : last.U < 0 ? 'range_loss' : 'range_mixed';
      html = '<p class="note"><strong>' + esc(T(key)) + '</strong> ' +
        esc(F('range_span', { lo: money(last.L), hi: money(last.U) })) + '</p>' + html;
    }
    R.rows.forEach(function (r) {
      var meta = rungs[r.id], sim = R.sim[r.id] || {};
      var adopt = r.decision.indexOf('adopt') === 0, extra = Engine.thresholds(r.L, r.U);
      html += '<tr><td><strong>' + r.id + '</strong></td><td>' + esc(meta[state.lang]) + '<br><span class="small">' + esc(meta['assumption_' + state.lang]) + '</span></td>' +
        '<td class="num">' + ivl(r.box.dAdg, 1) + '</td><td class="num">' + ivl(r.box.dMort, 2) + '</td><td class="num">' + ivl(r.box.dFcr, 3) + '</td>' +
        '<td class="num">' + (r.L === r.U ? money(r.L) : money(r.L) + '<br>' + money(r.U)) + '</td>' +
        '<td class="dec ' + (adopt ? 'good' : (r.decision === 'indifferent' ? '' : 'bad')) + '">' + esc(T('d_' + r.decision)) + '</td>' +
        '<td class="num">' + money(extra.dominant_up_to) + '</td><td class="num">' + money(extra.minimax_regret_up_to) + '</td>' +
        '<td class="num">' + (r.id === 'R0' ? '–' : nf(100 * sim.share_adopt, 1) + ' %') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    if (state.stage === 'fin' && last.id !== 'R4') html += '<p class="note warn">' + esc(T('clamp_warn')) + '</p>';
    html += '<p class="hint">' + esc(T('budget_note')) + '</p><p class="hint">' + esc(T('rule_text')) + '</p>';
    html += figure();
    if (R.r4) {
      var r4 = R.r4, dl = function (x) { return T('d_' + x.decision); };
      var flip = r4.first_change ? F('r4_flip', { d1: dl(r4.first_change), c: nf(r4.first_change.c, 2) }) : F('r4_noflip', { c: nf(V(SPEC.ladder.support_breakdown.c_grid)[1], 0) });
      html += '<p class="hint">' + esc(F('r4_sens', { d0: dl(r4.at_hull), flip: flip, d15: dl(r4.conventions[0]), d3: dl(r4.conventions[1]) })) + '</p>';
    }
    if (R.width) html += '<p class="hint">' + esc(F('width_note', { r: 'R3', fcr: nf(R.width.dFcr, 0), mort: nf(R.width.dMort, 0), adg: nf(R.width.dAdg, 0) })) + '</p>';
    return html;
  }

  /* Interval plot: SciencePlots-like, black and grey, no colour */
  function niceStep(span) { var e = Math.pow(10, Math.floor(Math.log10(span / 5))), f = span / 5 / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }
  function figure() {
    var rows = R.rows, W = 720, top = 14, rh = 34, left = 48, right = 24, H = top + rows.length * rh + 44;
    var core = [0];
    rows.forEach(function (r) {
      if (r.id === 'R4') return;
      core.push(r.L, r.U);
      var s = R.sim[r.id];
      if (s && s.L_p05 !== undefined) core.push(s.L_p05, s.U_p95);
      if (r.id === 'R0' && R.sim.R0) core.push(R.sim.R0.p05, R.sim.R0.p95);
    });
    var lo = Math.min.apply(null, core), hi = Math.max.apply(null, core), pad = 0.08 * (hi - lo || 1);
    lo -= pad; hi += pad;
    var X = function (v) { return left + (W - left - right) * (v - lo) / (hi - lo); };
    var cl = function (v) { return Math.max(lo, Math.min(hi, v)); };
    var g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(T('fig_caption')) + '">';
    var step = niceStep(hi - lo), t0 = Math.ceil(lo / step) * step, axisY = top + rows.length * rh + 6;
    for (var t = t0; t <= hi + 1e-9; t += step) {
      g += '<line x1="' + X(t) + '" y1="' + axisY + '" x2="' + X(t) + '" y2="' + (axisY + 5) + '" style="stroke:var(--ink)" stroke-width="1"/>' +
        '<text x="' + X(t) + '" y="' + (axisY + 19) + '" text-anchor="middle" font-size="12" style="fill:var(--ink)">' + nf(t, 0) + '</text>';
    }
    g += '<line x1="' + left + '" y1="' + axisY + '" x2="' + (W - right) + '" y2="' + axisY + '" style="stroke:var(--ink)" stroke-width="1"/>';
    g += '<text x="' + ((left + W - right) / 2) + '" y="' + (axisY + 36) + '" text-anchor="middle" font-size="12" style="fill:var(--ink)">' + esc(T('th_nb')) + '</text>';
    g += '<line x1="' + X(0) + '" y1="' + top + '" x2="' + X(0) + '" y2="' + axisY + '" style="stroke:var(--s2)" stroke-width="1"/>';
    rows.forEach(function (r, i) {
      var y = top + i * rh + rh / 2, s = R.sim[r.id] || {};
      g += '<text x="0" y="' + (y + 4) + '" font-size="12" style="fill:var(--ink)">' + r.id + '</text>';
      var a = r.id === 'R0' && R.sim.R0 ? R.sim.R0.p05 : s.L_p05, b = r.id === 'R0' && R.sim.R0 ? R.sim.R0.p95 : s.U_p95;
      if (a !== undefined) g += '<line x1="' + X(cl(a)) + '" y1="' + (y + 7) + '" x2="' + X(cl(b)) + '" y2="' + (y + 7) + '" style="stroke:var(--s3)" stroke-width="3"/>';
      var x1 = X(cl(r.L)), x2 = X(cl(r.U));
      if (r.L === r.U) g += '<circle cx="' + x1 + '" cy="' + y + '" r="4" style="fill:var(--ink)"/>';
      else g += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" style="stroke:var(--ink)" stroke-width="3"/>';
      if (r.L < lo) g += '<path d="M' + (x1 + 8) + ' ' + (y - 5) + ' L' + x1 + ' ' + y + ' L' + (x1 + 8) + ' ' + (y + 5) + '" style="fill:none;stroke:var(--ink)" stroke-width="1.5"/><text x="' + (x1 + 12) + '" y="' + (y - 8) + '" font-size="11" style="fill:var(--ink)">' + nf(r.L, 0) + '</text>';
      if (r.U > hi) g += '<path d="M' + (x2 - 8) + ' ' + (y - 5) + ' L' + x2 + ' ' + y + ' L' + (x2 - 8) + ' ' + (y + 5) + '" style="fill:none;stroke:var(--ink)" stroke-width="1.5"/><text x="' + (x2 - 12) + '" y="' + (y - 8) + '" text-anchor="end" font-size="11" style="fill:var(--ink)">' + nf(r.U, 0) + '</text>';
    });
    g += '</svg>';
    return '<div class="fig">' + g + '<p class="cap">' + esc(T('fig_caption')) + '</p></div>';
  }

  /* Antimicrobial use */
  function amuCats() {
    return '<div class="scroll"><table class="cmp"><thead><tr><th>' + esc(T('amu_cat')) + '</th><th>' + esc(T('amu_animals')) + '</th><th>' + esc(T('amu_period')) + '</th><th>' + esc(T('amu_stage')) + '</th></tr></thead><tbody>' +
      CATS.map(function (c) {
        var v = state.amu.cats[c] || {};
        var inp = function (k, mode) { return '<div class="inp"><input aria-label="' + esc(T('c_' + c) + ', ' + T(k === 'animals' ? 'amu_animals' : k === 'period' ? 'amu_period' : 'amu_stage')) + '" data-scope="cat" data-c="' + c + '" data-k="' + k + '" inputmode="' + mode + '" value="' + esc(v[k] || '') + '"></div>'; };
        return '<tr><td>' + esc(T('c_' + c)) + '</td><td>' + inp('animals', 'decimal') + '</td><td>' + inp('period', 'numeric') + '</td><td>' + (c === 'sows' ? '–' : inp('stage', 'numeric')) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function sel(i, k, opts, cur) {
    return '<select data-scope="row" data-i="' + i + '" data-k="' + k + '" aria-label="' + esc(T('amu_' + (k === 'category' ? 'cat' : k))) + '">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select>';
  }
  var SUBST = (function () {
    var seen = {}, out = [];
    SPEC.amu.dddvet.rows.forEach(function (r) { if (!seen[r[0]]) { seen[r[0]] = 1; out.push(r[0]); } });
    Object.keys(SPEC.amu.dddvet.aliases).forEach(function (a) { out.push(a); });
    return out.sort();
  })();
  function routesFor(sub) {
    var name = SPEC.amu.dddvet.aliases[sub] || sub, rs = [];
    SPEC.amu.dddvet.rows.forEach(function (r) { if (r[0] === name && r[2] !== null) rs.push(r[1]); });
    if (rs.indexOf('Oral except premix') >= 0 && rs.indexOf('Premix') < 0) rs.push('Premix');
    return rs;
  }
  function amuRows() {
    return state.amu.rows.map(function (r, i) {
      var rf = function (k, label, ph) { return '<div class="field"><label>' + esc(T(label)) + '</label><div class="inp"><input data-scope="row" data-i="' + i + '" data-k="' + k + '" inputmode="decimal" value="' + esc(r[k] || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></div></div>'; };
      var sub = r.substance || '', routes = sub ? routesFor(sub) : [], route = routes.indexOf(r.route) >= 0 ? r.route : (routes[0] || '');
      var auto = sub ? Engine.amegCategory(SPEC, sub) : '';
      var emaDdd = '';
      if (sub && route) { try { emaDdd = nf(Engine.dddvet(SPEC, sub, route), 1) + ' ' + T('amu_auto'); } catch (e) { emaDdd = ''; } }
      return '<div class="amurow">' +
        '<div class="field"><label>' + (i + 1) + '. ' + esc(T('amu_cat')) + '</label>' + sel(i, 'category', CATS.map(function (c) { return [c, T('c_' + c)]; }), r.category) + '</div>' +
        '<div class="field"><label>' + esc(T('amu_mode')) + '</label>' + sel(i, 'mode', [['group', T('amu_group')], ['individual', T('amu_ind')]], r.mode) + '</div>' +
        '<div class="field"><label>' + esc(T('amu_sub')) + '</label>' + sel(i, 'substance', [['', T('amu_other')]].concat(SUBST.map(function (x) { return [x, x]; })), sub) + '</div>' +
        '<div class="field"><label>' + esc(T('amu_ameg')) + '</label>' + sel(i, 'ameg', [['', auto ? auto + ' (' + T('amu_auto') + ')' : '–'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']], r.ameg) + '</div>' +
        '<div class="field"><label>' + esc(T('amu_entry')) + '</label>' + sel(i, 'entry', [['days', T('amu_by_days')], ['mg', T('amu_by_mg')]], r.entry) + '</div>' +
        (r.entry === 'mg' ? (sub ? '<div class="field"><label>' + esc(T('amu_route')) + '</label>' + sel(i, 'route', routes.map(function (x) { return [x, T('rt_' + x.replace(/ /g, '_'))]; }), route) + '</div>' : '') +
          rf('mg', 'amu_mg') + rf('dddvet', 'amu_ddd', emaDdd) : rf('animals', 'amu_n') + rf('days', 'amu_d')) +
        '<button type="button" class="del" data-act="delrow" data-i="' + i + '">' + esc(T('amu_del')) + '</button></div>';
    }).join('');
  }
  function tabAmu() {
    return '<p class="lead">' + esc(T('amu_lead')) + '</p><h2>' + esc(T('amu_h_cat')) + '</h2>' + amuCats() +
      '<h2>' + esc(T('amu_h_rows')) + '</h2><div id="amu-rows">' + amuRows() + '</div><div class="actions"><button type="button" class="btn ghost small" data-act="addrow">' + esc(T('amu_add')) + '</button></div>' +
      '<p class="hint">' + esc(T('amu_note')) + '</p><h2>' + esc(T('amu_h_res')) + '</h2><div id="res-amu"></div><h2>' + esc(T('amu_h_ref')) + '</h2>' + amuRefs();
  }
  function amuCompute() {
    var cats = {}, errors = [], days = [], doses = [];
    CATS.forEach(function (c) {
      var v = state.amu.cats[c] || {}, n = P(v.animals), d = P(v.period);
      if (n > 0 && d > 0) cats[c] = { animal_days: n * d, stage_days: c === 'sows' ? null : (P(v.stage) > 0 ? P(v.stage) : null), period: d };
    });
    state.amu.rows.forEach(function (r, i) {
      function invalid(field) {
        var msg = field === 'amu_denominator' ? T(field) : F('amu_positive', { name: T(field) });
        errors.push(F('amu_check', { i: i + 1, cat: T('c_' + r.category), field: msg }));
      }
      if (!(r.category in cats)) return invalid('amu_denominator');
      var o = { category: r.category, mode: r.mode, ameg: r.ameg };
      if (r.substance) o.substance = r.substance;
      if (r.entry === 'mg') {
        if (!(P(r.mg) > 0)) return invalid('amu_mg');
        o.mg = P(r.mg);
        if (String(r.dddvet == null ? '' : r.dddvet).trim()) o.dddvet = P(r.dddvet);
        else if (r.substance) {
          var rs = routesFor(r.substance);
          if (rs.length) o.dddvet = Engine.dddvet(SPEC, r.substance, rs.indexOf(r.route) >= 0 ? r.route : rs[0]);
        }
        if (!(o.dddvet > 0)) return invalid('amu_ddd');
        doses.push(o);
      } else {
        o.animals = P(r.animals); o.days = P(r.days);
        if (!(o.animals > 0)) return invalid('amu_n');
        if (!(o.days > 0)) return invalid('amu_d');
        days.push(o);
      }
    });
    if (errors.length) return { error: errors.join(' ') };
    if (!Object.keys(cats).length) return null;
    function summary(rows, byMass) {
      var res = Engine.herdAmu(SPEC, cats, rows);
      res.byMass = byMass;
      res.annual = 0;
      for (var c in cats) res.annual += res.treatment_days[c] * 365 / cats[c].period;
      return res;
    }
    if (days.length && doses.length) return { mixed: [summary(days, false), summary(doses, true)] };
    return doses.length ? summary(doses, true) : summary(days, false);
  }
  function resAmu() {
    var r = amuCompute();
    if (!r) return '<p class="lead">' + esc(T('amu_denominator')) + '</p>';
    if (r.error) return '<p class="note warn">' + esc(r.error) + '</p>';
    if (r.mixed) return '<p class="note warn">' + esc(T('amu_mixed')) + '</p>' + r.mixed.map(amuSummary).join('');
    return amuSummary(r);
  }
  function amuSummary(r) {
    var h = '<h3>' + esc(T(r.byMass ? 'amu_by_mg' : 'amu_by_days')) + '</h3>';
    CATS.forEach(function (c) { if (c in r.ti) h += row(T('c_' + c) + ' · ' + T(r.byMass ? 'amu_ti_mg' : 'amu_ti'), nf(r.ti[c], 2)); });
    var incomplete = r.ameg_b_bounds && !isFinite(r.ameg_b_share);
    var share = incomplete ? ivl(r.ameg_b_bounds.map(function (x) { return 100 * x; }), 1) : nf(100 * r.ameg_b_share, 1);
    h += row(T('amu_life'), nf(r.lifetime_ti, 2)) + row(T('amu_groupshare'), nf(100 * r.group_share, 1) + ' %') + row(T('amu_bshare'), share + ' %');
    if (incomplete) h += '<p class="note warn">' + esc(T('amu_unknown')) + '</p>';
    h += row(T(r.byMass ? 'amu_total_mg' : 'amu_total'), nf(r.total_treatment_days, r.byMass ? 2 : 0));
    return h;
  }
  function amuRefs() {
    var h = '<div class="scroll"><table class="lad"><thead><tr><th>' + esc(T('ref_study')) + '</th><th>' + esc(T('ref_metric')) + '</th><th>' + esc(T('ref_median')) + '</th><th>' + esc(T('ref_spread')) + '</th></tr></thead><tbody>';
    SPEC.amu.references.forEach(function (r) {
      var f = V(SPEC.amu.ti_per) / r.per, fmt = function (x) { return nf(x * f, f === 1 ? 1 : 2); };
      var spread = r.p10 !== undefined ? 'P10–P90 ' + fmt(r.p10) + '–' + fmt(r.p90) + ', max ' + fmt(r.max) : 'Q25–Q75 ' + fmt(r.q25) + '–' + fmt(r.q75);
      h += '<tr><td>' + esc(r['label_' + state.lang]) + '</td><td>' + esc(r.metric + ' ' + F('ref_per', { n: V(SPEC.amu.ti_per) })) + '</td><td class="num">' + fmt(r.median) + '</td><td class="num">' + spread + '</td></tr>';
    });
    return h + '</tbody></table></div><p class="hint">' + esc(T('amu_ref_note')) + '</p>';
  }

  /* Programme level */
  function studyContext() {
    var s = SPEC.programme.minapig_by_stage[state.stage], f = V(SPEC.amu.ti_per) / s.per;
    var message = F('prog_study', { n: s.n, before: nf(s.medians[0] * f, 2), after: nf(s.medians[1] * f, 2),
      p: s.op + ' ' + nf(s.p, s.op === '<' ? 3 : 2) });
    return '<p class="note"><strong>' + esc(T('stage_' + state.stage)) + '</strong> · ' + esc(message) + ' ' +
      esc(T('prog_' + state.stage)) + ' <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7050127/#Tab3">' + esc(T('prog_source')) + '</a></p>';
  }
  function amuSource() {
    var r = amuCompute();
    return r && r.annual > 0 && isFinite(r.annual) ? r : null;
  }
  function tabProg() {
    var p = state.prog, iv0 = Engine.reductionInterval(SPEC), source = amuSource();
    var td = p.fromAmu ? (source ? String(source.annual).replace('.', state.lang === 'pl' ? ',' : '.') : '') : p.td;
    if (p.rlo === '') p.rlo = nf(100 * iv0[0], 0);
    if (p.rhi === '') p.rhi = nf(100 * iv0[1], 0);
    var opts = (state.stage === 'fin' ? ['R0', 'R1', 'R2', 'R3', 'R4'] : ['R0']).map(function (x) { return [x, x]; });
    return '<p class="lead">' + esc(T('prog_lead')) + '</p><div class="cols"><div class="col"><div class="fields">' +
      field('prog', 'td', 'prog_td', '', 'decimal', td) +
      '<div class="field"><label>&nbsp;</label><button type="button" class="btn ghost small" data-act="fromamu"' + (source ? '' : ' disabled') + '>' + esc(T('prog_from_amu')) + '</button></div>' +
      field('prog', 'rlo', 'prog_rlo', 'u_pct', 'decimal', p.rlo) +
      field('prog', 'rhi', 'prog_rhi', 'u_pct', 'decimal', p.rhi) +
      '<div class="field wide"><label>' + esc(T('prog_rung')) + '</label>' + '<select data-scope="prog" data-k="rung">' + opts.map(function (o) { return '<option' + (p.rung === o[0] ? ' selected' : '') + '>' + o[0] + '</option>'; }).join('') + '</select></div>' +
      '</div><p class="hint">' + esc(T('prog_warn')) + '</p>' + studyContext() + '</div><div class="col"><div id="res-prog"></div><div id="res-zero"></div></div></div>';
  }
  function resProg() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var p = state.prog, source = p.fromAmu ? amuSource() : null;
    var td = p.fromAmu ? (source && source.annual) : P(p.td), rlo = P(p.rlo) / 100, rhi = P(p.rhi) / 100;
    if (!(td > 0)) return '<p class="lead">' + esc(T('prog_missing')) + '</p>';
    if (!(rlo <= rhi && rhi <= 1)) return '<p class="note warn">' + esc(T('prog_range')) + '</p>';
    var rr = R.rows.filter(function (x) { return x.id === p.rung; })[0];
    if (!rr) return '<p class="note warn">' + esc(T('clamp_warn')) + '</p>';
    var cost = Engine.annualCostBounds(R.b, R.a, R.ch.costs, rr.box);
    var o = Engine.costPerAvoidedDay(td, rlo, rhi, rr.L, rr.U, cost);
    var rg = function (x, d, u) { return nf(x[0], d) + ' ' + T('to') + ' ' + nf(x[1], d) + (u ? '\u00a0' + T('cur') : ''); };
    var h = source ? '<p class="hint">' + esc(T('prog_linked') + ' ' + T(source.byMass ? 'prog_mg' : 'prog_days')) + '</p>' : '';
    h += row(T('prog_avoided'), rg(o.avoided_days, o.avoided_days[0] < 1 ? 2 : 0));
    if (!o.gross) return h + '<p class="note warn">' + esc(T('prog_none')) + '</p>';
    if (cost[0] !== cost[1]) h += row(T('r_cost') + ' (' + rr.id + ')', rg(cost, 0, 1));
    h += row(T('prog_gross') + ' (' + rr.id + ')', rg(o.gross, 2, 1)) + row(T('prog_net') + ' (' + rr.id + ')', rg(o.net, 2, 1));
    return h + '<p class="hint">' + esc(T('prog_sign')) + '</p>';
  }

  function tabAbout() {
    var base = 'https://github.com/maciejkochanowski/rachunek-zdrowia-stada/blob/main/';
    return '<h2>' + esc(T('about_lead')) + '</h2>' + T('about_text').map(function (t) { return '<p class="lead">' + esc(t) + '</p>'; }).join('') +
      '<p class="lead">' + esc(T('about_docs')) + ' <a href="' + base + 'docs/METHODS.md">METHODS.md</a>, <a href="' + base + 'VALIDATION.md">VALIDATION.md</a>, <a href="' + base + 'spec/model-spec.json">model-spec.json</a>, <a href="' + base + 'evidence/extraction.csv">extraction.csv</a>.</p>' +
      '<p class="hint">' + esc(T('example_note')) + '</p>';
  }

  function renderTab() {
    var m = document.getElementById('main'), t = state.tab;
    m.innerHTML = '<section class="panel">' + (t === 'herd' ? tabHerd() : t === 'ladder' ? tabLadder() : t === 'amu' ? tabAmu() : t === 'prog' ? tabProg() : tabAbout()) + '</section>';
    renderResults();
  }
  function renderResults() {
    var extra = document.getElementById('f-change-dFcr');
    if (extra) extra.disabled = hasValue(state.change[state.stage].finalFcr);
    if (state.tab !== 'amu' && state.tab !== 'about') compute();
    var set = function (id, f) { var el = document.getElementById(id); if (el) el.innerHTML = f(); };
    set('res-herd', resHerd); set('res-ladder', resLadder); set('res-amu', resAmu); set('res-prog', resProg);
    set('res-fcr', resFeedCheck); set('res-zero', resZero); set('res-batches', resBatches);
  }
  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(function () { store(); renderResults(); }, 250); }

  /* ---------- events ---------- */
  document.addEventListener('input', function (e) {
    var el = e.target, sc = el.getAttribute('data-scope'), k = el.getAttribute('data-k');
    if (!sc) return;
    if (sc === 'herd') state.herd[state.stage][k] = el.type === 'checkbox' ? el.checked : el.value;
    else if (sc === 'batchA' || sc === 'batchB') {
      var h = state.herd[state.stage];
      if (!h[sc]) h[sc] = {};
      h[sc][k] = el.value;
    }
    else if (sc === 'assume') state.assume[k] = el.value;
    else if (sc === 'change') state.change[state.stage][k] = el.value;
    else if (sc === 'cat') { var c = el.getAttribute('data-c'); state.amu.cats[c] = state.amu.cats[c] || {}; state.amu.cats[c][k] = el.value; }
    else if (sc === 'row') { state.amu.rows[+el.getAttribute('data-i')][k] = el.value; if (k === 'entry' || k === 'substance' || k === 'route') { store(); document.getElementById('amu-rows').innerHTML = amuRows(); } }
    else if (sc === 'prog') { state.prog[k] = el.value; if (k === 'td') state.prog.fromAmu = false; }
    schedule();
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'loadfile' && el.files && el.files[0]) {
      var rd = new FileReader();
      rd.onload = function () { try { var d = JSON.parse(rd.result); if (d && d.herd) { state = Object.assign(blank(), d); store(); renderShell(); renderTab(); } } catch (err) { /* ignore invalid file */ } };
      rd.readAsText(el.files[0]);
      el.value = '';
    }
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'tab') { state.tab = el.getAttribute('data-tab'); store(); renderShell(); renderTab(); }
    else if (act === 'lang') { state.lang = state.lang === 'pl' ? 'en' : 'pl'; store(); renderShell(); renderTab(); }
    else if (act === 'stage') { state.stage = el.getAttribute('data-stage'); if (state.stage !== 'fin') state.prog.rung = 'R0'; store(); renderTab(); }
    else if (act === 'addrow') { state.amu.rows.push({ category: 'weaned', mode: 'group', ameg: '', entry: 'days' }); store(); document.getElementById('amu-rows').innerHTML = amuRows(); renderResults(); }
    else if (act === 'delrow') { state.amu.rows.splice(+el.getAttribute('data-i'), 1); store(); document.getElementById('amu-rows').innerHTML = amuRows(); renderResults(); }
    else if (act === 'fromamu') { state.prog.fromAmu = true; store(); renderTab(); }
    else if (act === 'example') { example(); store(); renderTab(); }
    else if (act === 'clear') { var lang = state.lang; state = blank(); state.lang = lang; store(); renderShell(); renderTab(); }
    else if (act === 'save') {
      var blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rachunek-zdrowia-stada-2.json'; document.body.appendChild(a); a.click(); a.remove();
    }
  });
  document.getElementById('b-load-l').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.getElementById('loadfile').click(); } });
  document.getElementById('b-load-l').tabIndex = 0;

  /* Illustrative example (the v1.1 example herds; not price quotations) */
  function example() {
    state.herd.fin = { n: '1000', wi: '30', wo: '120', adg: '850', fcr: '2,8', mort: '3', price: '4,8', feedPrice: '1150', weaner: '200', vet: '18', dayCost: '0,4', emptyDays: '7', refill: false };
    state.change.fin = { dAdg: '5,9', dMort: '0,6', dFcr: '', dVet: '3', costPerPig: '3', oneOff: '10000', years: '5' };
    state.herd.nur = { n: '2600', wi: '7', wo: '30', adg: '430', fcr: '1,7', mort: '2,5', exitValue: '200', feedPrice: '1700', weaner: '100', vet: '10', dayCost: '0,15', emptyDays: '5', refill: false };
    state.change.nur = { dAdg: '10', dMort: '0,5', dFcr: '', dVet: '2', costPerPig: '1', oneOff: '8000', years: '5' };
    /* antimicrobial use of the same finishing herd over one year: 1000 pigs placed, 106 days each, about 290 present */
    state.amu.cats = { suckling: {}, weaned: {}, fattening: { animals: '290', period: '365', stage: '106' }, sows: {} };
    state.amu.rows = [{ category: 'fattening', mode: 'group', substance: 'Doxycycline', ameg: '', entry: 'days', animals: '1000', days: '3' },
                      { category: 'fattening', mode: 'individual', substance: 'Enrofloxacin', ameg: '', entry: 'days', animals: '30', days: '3' },
                      { category: 'fattening', mode: 'individual', substance: 'Procaine benzylpenicillin', ameg: '', entry: 'days', animals: '80', days: '4' }];
  }

  renderShell();
  renderTab();
})();
