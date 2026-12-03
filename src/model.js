var Model = (function () {
  'use strict';
  /* Średnia z masy^0,60 przy liniowym wzroście od wi do wo */
  function avgPow(wi, wo) {
    return (Math.pow(wo, 1.6) - Math.pow(wi, 1.6)) / (1.6 * (wo - wi));
  }
  /* Pasza bytowa, kg/dzień. NRC 2012: EM bytowa = 197 kcal x masa^0,60 */
  function maintenanceFeed(wi, wo, mjPerKg) {
    return 197 * avgPow(wi, wo) / (mjPerKg / 0.004184);
  }
  function parts(b, k, s, m, feed, days, vet) {
    var load = s + k * m;
    var p = {
      revenue: s * b.wo * b.price,
      weaner: b.weaner,
      feed: load * feed * b.feedPrice / 1000,
      day: load * days * b.dayCost,
      vet: vet
    };
    p.cost = p.weaner + p.feed + p.day + p.vet;
    p.margin = p.revenue - p.cost;
    return p;
  }
  /* b: stado, a: założenia {k, fm}, ch: zmiana {dAdg, dFcr, dMort, dVet, costPerPig, oneOff, years} */
  function run(b, a, ch) {
    ch = ch || {};
    var gain = b.wo - b.wi, k = a.k;
    var mA = b.mort / 100, sA = 1 - mA;
    var daysA = gain / (b.adg / 1000);
    var feedA = gain * b.fcr * sA / (sA + k * mA);
    var pA = parts(b, k, sA, mA, feedA, daysA, b.vet);

    var adgB = b.adg + (ch.dAdg || 0);
    var mortB = Math.max(0, b.mort - (ch.dMort || 0));
    var mB = mortB / 100, sB = 1 - mB;
    var daysB = gain / (adgB / 1000);
    var feedB = Math.max(0, feedA - (daysA - daysB) * a.fm - (ch.dFcr || 0) * gain);
    var vetB = Math.max(0, b.vet - (ch.dVet || 0));
    var pB = parts(b, k, sB, mB, feedB, daysB, vetB);

    var E = b.emptyDays >= 0 ? b.emptyDays : 0;
    var nB = b.refill ? b.n * (daysA + E) / (daysB + E) : b.n;
    var years = ch.years > 0 ? ch.years : 1;
    var costPig = nB * (ch.costPerPig || 0);
    var costOne = (ch.oneOff || 0) / years;
    var A = { days: daysA, feed: feedA, fcr: b.fcr, mort: b.mort, adg: b.adg, parts: pA, pigs: b.n, annual: b.n * pA.margin };
    var B = { days: daysB, feed: feedB, fcr: (sB + k * mB) * feedB / (sB * gain), mort: mortB, adg: adgB, parts: pB, pigs: nB,
              gross: nB * pB.margin, cost: costPig + costOne, costVar: costPig, costOne: costOne };
    B.annual = B.gross - B.cost;
    return { A: A, B: B, gross: B.gross - A.annual, net: B.annual - A.annual };
  }
  /* Rozpisanie wartości punktów dla tuczu i odchowu (bez dodatkowych wstawień) */
  function explainGrow(b, a) {
    var gain = b.wo - b.wi, k = a.k, mo = b.mort / 100, s = 1 - mo, load = s + k * mo;
    var days = gain / (b.adg / 1000), feed = gain * b.fcr * s / load;
    var dDays = days - gain / ((b.adg + 10) / 1000), perDay = a.fm * b.feedPrice / 1000 + b.dayCost;
    var dm = Math.min(1, b.mort) / 100, dv = Math.min(1, b.vet);
    var saved = b.wo * b.price - (1 - k) * feed * b.feedPrice / 1000 - (1 - k) * days * b.dayCost;
    return { gain: gain, load: load, dDays: dDays, perDay: perDay, adg: b.n * load * dDays * perDay,
             fcr: b.n * load * 0.05 * gain * b.feedPrice / 1000, dm: dm, saved: saved, mort: b.n * dm * saved, dv: dv, vet: b.n * dv };
  }
  /* Lochy. b: {n, lb, lsy, mort, value, cPig, feedKg, feedPrice, vet, other}; ch: {dLb, dLsy, dMort, dVet, costPerUnit, oneOff, years} */
  function runSow(b, ch) {
    ch = ch || {};
    function sp(lb, lsy, mort, vet) {
      var w = lb * lsy * (1 - mort / 100);
      var p = { w: w, revenue: w * b.value, piglet: w * b.cPig, feed: b.feedKg * b.feedPrice / 1000, vet: vet, other: b.other };
      p.cost = p.piglet + p.feed + p.vet + p.other;
      p.margin = p.revenue - p.cost;
      return p;
    }
    var pA = sp(b.lb, b.lsy, b.mort, b.vet);
    var lbB = b.lb + (ch.dLb || 0), lsyB = b.lsy + (ch.dLsy || 0);
    var mortB = Math.max(0, b.mort - (ch.dMort || 0));
    var pB = sp(lbB, lsyB, mortB, Math.max(0, b.vet - (ch.dVet || 0)));
    var years = ch.years > 0 ? ch.years : 1;
    var costVar = b.n * (ch.costPerUnit || 0), costOne = (ch.oneOff || 0) / years;
    var A = { lb: b.lb, lsy: b.lsy, mort: b.mort, parts: pA, annual: b.n * pA.margin };
    var B = { lb: lbB, lsy: lsyB, mort: mortB, parts: pB, gross: b.n * pB.margin, cost: costVar + costOne, costVar: costVar, costOne: costOne };
    B.annual = B.gross - B.cost;
    return { A: A, B: B, gross: B.gross - A.annual, net: B.annual - A.annual };
  }
  /* Najmniejsze x w (0, hi], dla którego f(x) >= 0. null = nieosiągalne. */
  function breakEven(f, hi) {
    var lo = 0;
    if (!(hi > 0) || f(hi) < 0) return null;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      if (f(mid) >= 0) hi = mid; else lo = mid;
    }
    return hi;
  }
  function signal(n, days, rows) {
    var treated = 0, group = 0, by = {}, weeks = {}, timed = 0;
    rows.forEach(function (r) {
      var ad = (r.animals > 0 ? r.animals : 0) * (r.days > 0 ? r.days : 0);
      treated += ad;
      if (r.mode === 'group') group += ad;
      by[r.reason] = (by[r.reason] || 0) + ad;
      if (r.week >= 1 && ad > 0) { var w = Math.floor(r.week); weeks[w] = (weeks[w] || 0) + ad; timed += ad; }
    });
    var atRisk = n * days;
    return { treated: treated, atRisk: atRisk, pct: atRisk > 0 ? 100 * treated / atRisk : NaN,
             groupShare: treated > 0 ? 100 * group / treated : NaN, by: by, weeks: weeks, timed: timed };
  }
  return { maintenanceFeed: maintenanceFeed, run: run, explainGrow: explainGrow, runSow: runSow, breakEven: breakEven, signal: signal };
})();
if (typeof module !== 'undefined') module.exports = Model;
