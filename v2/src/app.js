/* Rachunek zdrowia stada 2.0: interface. Model (v1.1), Engine, SPEC and I18N are defined before this file. */
(function () {
  'use strict';
  var V = Engine.val;
  var KEY = 'rzs2';
  var FIELDS_HERD = [
    ['n', 'f_n', '', 'numeric'], ['wi', 'f_wi', 'u_kg'], ['wo', 'f_wo', 'u_kg'], ['adg', 'f_adg', 'u_gd'],
    ['fcr', 'f_fcr', 'u_kgkg'], ['mort', 'f_mort', 'u_pct'], ['PRICE', '', ''], ['feedPrice', 'f_feed', 'u_zlt'],
    ['weaner', 'f_weaner', 'u_zl'], ['vet', 'f_vet', 'u_zl'], ['dayCost', 'f_day', 'u_zl'], ['emptyDays', 'f_empty', 'u_days', 'numeric']
  ];
  var FIELDS_EFFECT = [['dAdg', 'f_dadg', 'u_gd'], ['dMort', 'f_dmort', 'u_pp'], ['dFcr', 'f_dfcr', 'u_kgkg'], ['dVet', 'f_dvet', 'u_zl']];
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
  function P(s) { if (s === undefined || s === null || String(s).trim() === '') return NaN; return parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); }
  function Z(s) { var x = P(s); return isFinite(x) ? x : 0; }
  function nf(x, d) {
    if (!isFinite(x)) return '–';
    return new Intl.NumberFormat(T('locale'), { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  }
  function money(x) { return nf(x, 0) + ' ' + T('cur'); }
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
    var c = state.change[state.stage], y = P(c.years);
    return { costs: { dVet: Z(c.dVet), costPerPig: Z(c.costPerPig), oneOff: Z(c.oneOff), years: y > 0 ? y : 1 },
             theta: { dAdg: Z(c.dAdg), dMort: Z(c.dMort), dFcr: Z(c.dFcr) } };
  }

  /* ---------- computation ---------- */
  var R = null;
  function compute() {
    var h = herdObj();
    if (!h.a) { R = { error: h.empty ? T('missing') : F('bad_input', { f: h.bad.join(', ') }) }; return; }
    var ch = changeObj(), b = h.b, a = h.a;
    var run = Model.run(b, a, Object.assign({}, ch.costs, ch.theta));
    var rows = Engine.ladder(SPEC, b, a, ch.costs, ch.theta);
    if (state.stage !== 'fin') rows = rows.slice(0, 1);
    var boxes = state.stage === 'fin' ? Engine.rungBoxes(SPEC) : [];
    var pr = SPEC.price_risk;
    var sim = Engine.simulate(b, a, ch.costs, ch.theta, boxes, V(pr.draws), V(pr.seed), pr.pairs);
    var width = null;
    if (state.stage === 'fin') {
      var box = boxes.filter(function (r) { return r.id === 'R3'; })[0].box, mid = {}, w = {};
      ['dAdg', 'dMort', 'dFcr'].forEach(function (o) { mid[o] = (box[o][0] + box[o][1]) / 2; });
      ['dAdg', 'dMort', 'dFcr'].forEach(function (o) {
        var lo = Object.assign({}, ch.costs, mid), hi = Object.assign({}, ch.costs, mid);
        lo[o] = box[o][0]; hi[o] = box[o][1];
        w[o] = Math.abs(Model.run(b, a, hi).net - Model.run(b, a, lo).net);
      });
      width = w;
    }
    R = { b: b, a: a, ch: ch, run: run, rows: rows, sim: sim, width: width, r4: state.stage === 'fin' ? Engine.r4Breakdown(SPEC, b, a, ch.costs) : null };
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
      '<label class="chk"><input type="checkbox" data-scope="herd" data-k="refill"' + (h.refill ? ' checked' : '') + '>' + esc(T('f_refill')) + '</label>' +
      '<h2>' + esc(T('h_assume')) + '</h2><div class="fields">' + field('assume', 'k', 'f_k', 'u_share', 'decimal', state.assume.k) + field('assume', 'mj', 'f_mj', 'u_mj', 'decimal', state.assume.mj) + '</div>' +
      '<p class="hint">' + esc(T('note_assume')) + '</p>' +
      '</div><div class="col">' +
      '<h2>' + esc(T('h_effect')) + '</h2><div class="fields">' + FIELDS_EFFECT.map(function (f) { return field('change', f[0], f[1], f[2], f[3], c[f[0]]); }).join('') + '</div>' +
      '<h2>' + esc(T('h_cost')) + '</h2><div class="fields">' + FIELDS_COST.map(function (f) { return field('change', f[0], f[1], f[2], f[3], c[f[0]]); }).join('') + '</div>' +
      '<h2>' + esc(T('h_result')) + '</h2><div id="res-herd"></div></div></div>';
  }
  function resHerd() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var r = R.run, s = R.sim.R0, pr = SPEC.price_risk;
    return '<p class="kicker">' + esc(T('r_net')) + '</p><p class="big ' + (r.net >= 0 ? 'good' : 'bad') + '">' + money(r.net) + '</p><p class="kicker">' + esc(T('r_per_year')) + '</p>' +
      row(T('r_margin_a'), money(r.A.parts.margin)) + row(T('r_margin_b'), money(r.B.parts.margin)) + row(T('r_pigs_b'), nf(r.B.pigs, 0)) + row(T('r_cost'), money(r.B.cost)) +
      '<h3>' + esc(F('r_price_risk', { y0: pr.years[0], y1: pr.years[1], n: nf(V(pr.draws), 0) })) + '</h3>' +
      row(T('r_p05'), money(s.p05)) + row(T('r_p50'), money(s.p50)) + row(T('r_p95'), money(s.p95)) + row(T('r_pneg'), nf(100 * s.p_negative, 1) + ' %');
  }
  function row(l, v) { return '<div class="row"><span>' + esc(l) + '</span><strong>' + v + '</strong></div>'; }

  function tabLadder() { return '<p class="lead">' + esc(T('ladder_lead')) + '</p><div id="res-ladder"></div>'; }
  function ivl(x, d) { return x[0] === x[1] ? nf(x[0], d) : nf(x[0], d) + ' ' + T('to') + ' ' + nf(x[1], d); }
  function resLadder() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var rungs = {}; SPEC.ladder.rungs.forEach(function (r) { rungs[r.id] = r; });
    var html = state.stage !== 'fin' ? '<p class="note">' + esc(T('ladder_nursery')) + '</p>' : '';
    html += '<div class="scroll"><table class="lad"><thead><tr><th>' + [T('th_rung'), T('th_assumption'), T('th_adg'), T('th_mort'), T('th_fcr'), T('th_nb'), T('th_decision'), T('th_dom'), T('th_mmr'), T('th_share')].map(esc).join('</th><th>') + '</th></tr></thead><tbody>';
    var clamp = false;
    R.rows.forEach(function (r) {
      var meta = rungs[r.id], sim = R.sim[r.id] || {};
      clamp = clamp || r.clamp;
      var adopt = r.decision.indexOf('adopt') === 0;
      html += '<tr><td><strong>' + r.id + '</strong></td><td>' + esc(meta[state.lang]) + '<br><span class="small">' + esc(meta['assumption_' + state.lang]) + '</span></td>' +
        '<td class="num">' + ivl(r.box.dAdg, 1) + '</td><td class="num">' + ivl(r.box.dMort, 2) + '</td><td class="num">' + ivl(r.box.dFcr, 3) + '</td>' +
        '<td class="num">' + (r.L === r.U ? money(r.L) : money(r.L) + '<br>' + money(r.U)) + '</td>' +
        '<td class="dec ' + (adopt ? 'good' : (r.decision === 'indifferent' ? '' : 'bad')) + '">' + esc(T('d_' + r.decision)) + '</td>' +
        '<td class="num">' + money(r.dominant_up_to) + '</td><td class="num">' + money(r.minimax_regret_up_to) + '</td>' +
        '<td class="num">' + (r.id === 'R0' ? '–' : nf(100 * sim.share_adopt, 1) + ' %') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    if (clamp) html += '<p class="note warn">' + esc(T('clamp_warn')) + '</p>';
    html += '<p class="hint">' + esc(T('rule_text')) + '</p>';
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
        '<div class="field"><label>' + esc(T('amu_cat')) + '</label>' + sel(i, 'category', CATS.map(function (c) { return [c, T('c_' + c)]; }), r.category) + '</div>' +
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
    var cats = {}, annual = 0;
    CATS.forEach(function (c) {
      var v = state.amu.cats[c] || {}, n = P(v.animals), d = P(v.period);
      if (n > 0 && d > 0) cats[c] = { animal_days: n * d, stage_days: c === 'sows' ? null : (P(v.stage) > 0 ? P(v.stage) : null), period: d };
    });
    var rows = [];
    state.amu.rows.forEach(function (r) {
      if (!(r.category in cats)) return;
      var o = { category: r.category, mode: r.mode, ameg: r.ameg };
      if (r.substance) o.substance = r.substance;
      if (r.entry === 'mg') {
        if (!(P(r.mg) > 0)) return;
        o.mg = P(r.mg);
        if (P(r.dddvet) > 0) o.dddvet = P(r.dddvet);
        else if (r.substance) { var rs = routesFor(r.substance); o.route = rs.indexOf(r.route) >= 0 ? r.route : rs[0]; try { if (!(Engine.dddvet(SPEC, r.substance, o.route) > 0)) return; } catch (e) { return; } }
        else return;
      } else { o.animals = Z(r.animals); o.days = Z(r.days); }
      rows.push(o);
    });
    if (!Object.keys(cats).length) return null;
    var res = Engine.herdAmu(SPEC, cats, rows);
    for (var c in cats) annual += res.treatment_days[c] * 365 / cats[c].period;
    res.annual = annual;
    res.cats = cats;
    return res;
  }
  function resAmu() {
    var r = amuCompute();
    if (!r) return '<p class="lead">' + esc(T('missing')) + '</p>';
    var h = '';
    CATS.forEach(function (c) { if (c in r.cats) h += row(T('c_' + c) + ': ' + T('amu_ti'), nf(r.ti[c], 2)); });
    h += row(T('amu_life'), nf(r.lifetime_ti, 2)) + row(T('amu_groupshare'), nf(100 * r.group_share, 1) + ' %') + row(T('amu_bshare'), nf(100 * r.ameg_b_share, 1) + ' %') + row(T('amu_total'), nf(r.total_treatment_days, 0));
    return h;
  }
  function amuRefs() {
    var h = '<div class="scroll"><table class="lad"><thead><tr><th>' + esc(T('ref_study')) + '</th><th>' + esc(T('ref_metric')) + '</th><th>' + esc(T('ref_median')) + '</th><th>' + esc(T('ref_spread')) + '</th></tr></thead><tbody>';
    SPEC.amu.references.forEach(function (r) {
      var per1000 = r.metric.indexOf('1000') >= 0, f = per1000 ? 0.1 : 1;
      var spread = r.p10 !== undefined ? 'P10–P90 ' + nf(r.p10, 1) + '–' + nf(r.p90, 1) + ', max ' + nf(r.max, 1) : 'Q25–Q75 ' + nf(r.q25 * f, 2) + '–' + nf(r.q75 * f, 2);
      h += '<tr><td>' + esc(r['label_' + state.lang]) + '</td><td>' + esc(r.metric) + '</td><td class="num">' + nf(r.median * f, per1000 ? 2 : 1) + '</td><td class="num">' + spread + '</td></tr>';
    });
    return h + '</tbody></table></div><p class="hint">' + esc(T('amu_ref_note')) + '</p>';
  }

  /* Programme level */
  function tabProg() {
    var p = state.prog, iv0 = Engine.reductionInterval(SPEC);
    var opts = (state.stage === 'fin' ? ['R0', 'R1', 'R2', 'R3', 'R4'] : ['R0']).map(function (x) { return [x, x]; });
    return '<p class="lead">' + esc(T('prog_lead')) + '</p><div class="cols"><div class="col"><div class="fields">' +
      field('prog', 'td', 'prog_td', '', 'decimal', p.td) +
      '<div class="field"><label>&nbsp;</label><button type="button" class="btn ghost small" data-act="fromamu">' + esc(T('prog_from_amu')) + '</button></div>' +
      field('prog', 'rlo', 'prog_rlo', 'u_pct', 'decimal', p.rlo === '' ? nf(100 * iv0[0], 0) : p.rlo) +
      field('prog', 'rhi', 'prog_rhi', 'u_pct', 'decimal', p.rhi === '' ? nf(100 * iv0[1], 0) : p.rhi) +
      '<div class="field wide"><label>' + esc(T('prog_rung')) + '</label>' + '<select data-scope="prog" data-k="rung">' + opts.map(function (o) { return '<option' + (p.rung === o[0] ? ' selected' : '') + '>' + o[0] + '</option>'; }).join('') + '</select></div>' +
      '</div><p class="hint">' + esc(T('prog_warn')) + '</p></div><div class="col" id="res-prog"></div></div>';
  }
  function resProg() {
    if (R.error) return '<p class="lead">' + esc(R.error) + '</p>';
    var p = state.prog, iv0 = Engine.reductionInterval(SPEC);
    var td = P(p.td), rlo = (p.rlo === '' ? 100 * iv0[0] : P(p.rlo)) / 100, rhi = (p.rhi === '' ? 100 * iv0[1] : P(p.rhi)) / 100;
    if (!(td > 0) || !(rhi >= rlo)) return '<p class="lead">' + esc(T('missing')) + '</p>';
    var rr = R.rows.filter(function (x) { return x.id === p.rung; })[0] || R.rows[0];
    var o = Engine.costPerAvoidedDay(td, rlo, rhi, rr.L, rr.U, R.run.B.cost);
    var rg = function (x, d, u) { return nf(x[0], d) + ' ' + T('to') + ' ' + nf(x[1], d) + (u ? '\u00a0' + T('cur') : ''); };
    var h = row(T('prog_avoided'), rg(o.avoided_days, 0));
    if (!o.gross) return h + '<p class="note warn">' + esc(T('prog_none')) + '</p>';
    return h + row(T('prog_gross'), rg(o.gross, 2, 1)) + row(T('prog_net') + ' (' + rr.id + ')', rg(o.net, 2, 1));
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
    compute();
    var set = function (id, f) { var el = document.getElementById(id); if (el) el.innerHTML = f(); };
    set('res-herd', resHerd); set('res-ladder', resLadder); set('res-amu', resAmu); set('res-prog', resProg);
  }
  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(function () { store(); renderResults(); }, 250); }

  /* ---------- events ---------- */
  document.addEventListener('input', function (e) {
    var el = e.target, sc = el.getAttribute('data-scope'), k = el.getAttribute('data-k');
    if (!sc) return;
    if (sc === 'herd') state.herd[state.stage][k] = el.type === 'checkbox' ? el.checked : el.value;
    else if (sc === 'assume') state.assume[k] = el.value;
    else if (sc === 'change') state.change[state.stage][k] = el.value;
    else if (sc === 'cat') { var c = el.getAttribute('data-c'); state.amu.cats[c] = state.amu.cats[c] || {}; state.amu.cats[c][k] = el.value; }
    else if (sc === 'row') { state.amu.rows[+el.getAttribute('data-i')][k] = el.value; if (k === 'entry' || k === 'substance' || k === 'route') { store(); document.getElementById('amu-rows').innerHTML = amuRows(); } }
    else if (sc === 'prog') state.prog[k] = el.value;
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
    else if (act === 'fromamu') { var r = amuCompute(); if (r) { state.prog.td = String(Math.round(r.annual)); store(); renderTab(); } }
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
