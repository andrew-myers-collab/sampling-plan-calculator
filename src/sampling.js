// Attribute sampling math. Pure functions, no DOM. Values are never rounded here.
(function (root) {
  'use strict';

  const MODELS = ['binomial', 'poisson', 'hypergeometric'];

  // ---- validation helpers ----
  function isInt(x) { return typeof x === 'number' && Number.isInteger(x); }
  function needInt(name, x, min) {
    if (!isInt(x) || x < min) throw new RangeError(name + ' must be an integer >= ' + min + ', got ' + x);
  }
  function needOpen01(name, x) {
    if (typeof x !== 'number' || !(x > 0 && x < 1)) throw new RangeError(name + ' must be in (0, 1), got ' + x);
  }
  function needClosed01(name, x) {
    if (typeof x !== 'number' || !(x >= 0 && x <= 1)) throw new RangeError(name + ' must be in [0, 1], got ' + x);
  }
  function needRisk(name, x) {
    if (typeof x !== 'number' || !(x > 0 && x <= 0.5)) throw new RangeError(name + ' must be in (0, 0.5], got ' + x);
  }
  function needModel(model) {
    if (!MODELS.includes(model)) throw new RangeError('model must be one of ' + MODELS.join(', ') + ', got ' + model);
  }
  function needLot(model, lotSize) {
    if (lotSize === null || lotSize === undefined) {
      if (model === 'hypergeometric') throw new RangeError('lotSize is required for the hypergeometric model');
      return;
    }
    needInt('lotSize', lotSize, 2);
  }
  function checkPlan(plan) {
    if (!plan || typeof plan !== 'object') throw new RangeError('plan must be an object');
    const model = plan.model === undefined ? 'binomial' : plan.model;
    needModel(model);
    needInt('n', plan.n, 1);
    needInt('c', plan.c, 0);
    if (plan.c >= plan.n) throw new RangeError('c must be less than n, got c=' + plan.c + ', n=' + plan.n);
    needLot(model, plan.lotSize);
    if (plan.lotSize !== null && plan.lotSize !== undefined && plan.n > plan.lotSize) {
      throw new RangeError('n must not exceed lotSize, got n=' + plan.n + ', lotSize=' + plan.lotSize);
    }
    return model;
  }

  // ---- probability of acceptance ----
  function logChoose(n, k) {
    needInt('n', n, 0);
    needInt('k', k, 0);
    if (k > n) throw new RangeError('k must not exceed n, got k=' + k + ', n=' + n);
    k = Math.min(k, n - k);
    let s = 0;
    for (let i = 1; i <= k; i++) s += Math.log((n - k + i) / i);
    return s;
  }

  function binomialPa(n, c, p) {
    needInt('n', n, 1);
    needInt('c', c, 0);
    if (c >= n) throw new RangeError('c must be less than n, got c=' + c + ', n=' + n);
    needClosed01('p', p);
    if (p === 0) return 1;
    if (p === 1) return 0;
    const lp = Math.log(p);
    const lq = Math.log1p(-p);
    let s = 0;
    for (let i = 0; i <= c; i++) s += Math.exp(logChoose(n, i) + i * lp + (n - i) * lq);
    return Math.min(1, s);
  }

  function poissonPa(n, c, p) {
    needInt('n', n, 1);
    needInt('c', c, 0);
    if (c >= n) throw new RangeError('c must be less than n, got c=' + c + ', n=' + n);
    needClosed01('p', p);
    const m = n * p;
    let t = Math.exp(-m);
    let s = t;
    for (let i = 1; i <= c; i++) {
      t = t * m / i;
      s += t;
    }
    return Math.min(1, s);
  }

  function hypergeometricPa(N, D, n, c) {
    needInt('N', N, 2);
    needInt('D', D, 0);
    if (D > N) throw new RangeError('D must not exceed N, got D=' + D + ', N=' + N);
    needInt('n', n, 1);
    if (n > N) throw new RangeError('n must not exceed N, got n=' + n + ', N=' + N);
    needInt('c', c, 0);
    if (c >= n) throw new RangeError('c must be less than n, got c=' + c + ', n=' + n);
    const lo = Math.max(0, n - (N - D));
    const hi = Math.min(c, D);
    const lTot = logChoose(N, n);
    let s = 0;
    for (let i = lo; i <= hi; i++) {
      s += Math.exp(logChoose(D, i) + logChoose(N - D, n - i) - lTot);
    }
    return Math.min(1, s);
  }

  function pa(plan, p) {
    const model = checkPlan(plan);
    needClosed01('p', p);
    if (model === 'binomial') return binomialPa(plan.n, plan.c, p);
    if (model === 'poisson') return poissonPa(plan.n, plan.c, p);
    return hypergeometricPa(plan.lotSize, Math.round(p * plan.lotSize), plan.n, plan.c);
  }

  // ---- c = 0 sample size ----
  function zeroAcceptanceN(opts) {
    opts = opts || {};
    const model = opts.model === undefined ? 'binomial' : opts.model;
    const p = opts.p;
    const confidence = opts.confidence;
    const lotSize = opts.lotSize === undefined ? null : opts.lotSize;
    needModel(model);
    needOpen01('p', p);
    needOpen01('confidence', confidence);
    needLot(model, lotSize);
    const target = 1 - confidence;

    if (model === 'hypergeometric') {
      const N = lotSize;
      const D = Math.max(1, Math.floor(p * N));
      let prod = 1;
      for (let n = 1; n <= N; n++) {
        prod *= (N - D - (n - 1)) / (N - (n - 1));
        if (prod <= target) return n;
      }
      return N;
    }

    // Binomial and Poisson both have a closed form for c = 0.
    const paZero = (n) => (model === 'binomial' ? Math.exp(n * Math.log1p(-p)) : Math.exp(-n * p));
    let n = model === 'binomial'
      ? Math.ceil(Math.log(target) / Math.log1p(-p))
      : Math.ceil(-Math.log(target) / p);
    n = Math.max(1, n);
    // Fix float error at the boundary.
    while (n > 1 && paZero(n - 1) <= target) n--;
    while (paZero(n) > target) n++;
    return n;
  }

  // ---- quality level at a given Pa ----
  function qualityAtPa(plan, target) {
    const model = checkPlan(plan);
    needOpen01('target', target);
    if (model === 'hypergeometric') {
      const N = plan.lotSize;
      let lo = 0;
      let hi = N;
      // Smallest D with Pa <= target. Pa(D = N) is 0 because c < n.
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (hypergeometricPa(N, mid, plan.n, plan.c) <= target) hi = mid;
        else lo = mid + 1;
      }
      return lo / N;
    }
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (pa(plan, mid) > target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function planPoints(plan, alpha, beta) {
    if (alpha === undefined) alpha = 0.05;
    if (beta === undefined) beta = 0.10;
    needRisk('alpha', alpha);
    needRisk('beta', beta);
    return {
      aql: qualityAtPa(plan, 1 - alpha),
      indifference: qualityAtPa(plan, 0.5),
      ltpd: qualityAtPa(plan, beta),
    };
  }

  // ---- two-point design ----
  function designPlan(opts) {
    opts = opts || {};
    const model = opts.model === undefined ? 'binomial' : opts.model;
    const { p1, p2, alpha, beta } = opts;
    const lotSize = opts.lotSize === undefined ? null : opts.lotSize;
    const nMax = opts.nMax === undefined ? 10000 : opts.nMax;
    const cMax = opts.cMax === undefined ? 50 : opts.cMax;
    needModel(model);
    needOpen01('p1', p1);
    needOpen01('p2', p2);
    if (!(p1 < p2)) throw new RangeError('p1 must be less than p2, got p1=' + p1 + ', p2=' + p2);
    needRisk('alpha', alpha);
    needRisk('beta', beta);
    needLot(model, lotSize);
    needInt('nMax', nMax, 1);
    needInt('cMax', cMax, 0);

    let paAt;
    if (model === 'hypergeometric') {
      const N = lotSize;
      const D2 = Math.max(1, Math.floor(p2 * N));
      const D1 = Math.min(N, Math.ceil(p1 * N));
      paAt = (n, c, which) => hypergeometricPa(N, which === 1 ? D1 : D2, n, c);
    } else {
      const fn = model === 'binomial' ? binomialPa : poissonPa;
      paAt = (n, c, which) => fn(n, c, which === 1 ? p1 : p2);
    }
    const top = lotSize === null ? nMax : Math.min(nMax, lotSize);
    for (let c = 0; c <= cMax; c++) {
      for (let n = c + 1; n <= top; n++) {
        const pa2 = paAt(n, c, 2);
        if (pa2 <= beta) {
          const pa1 = paAt(n, c, 1);
          if (pa1 >= 1 - alpha) return { n, c, paAtP1: pa1, paAtP2: pa2 };
          break; // Larger n only lowers Pa(p1). Try the next c.
        }
      }
    }
    return null;
  }

  // ---- curves ----
  function ocCurve(plan, opts) {
    const model = checkPlan(plan);
    opts = opts || {};
    const steps = opts.steps === undefined ? 50 : opts.steps;
    needInt('steps', steps, 1);
    let pMax = opts.pMax;
    if (pMax === undefined) {
      const ltpd = qualityAtPa(plan, 0.10);
      pMax = Math.min(1, Math.ceil(2 * ltpd * 100 - 1e-9) / 100);
    }
    if (typeof pMax !== 'number' || !(pMax > 0 && pMax <= 1)) {
      throw new RangeError('pMax must be in (0, 1], got ' + pMax);
    }
    const out = [];
    for (let i = 0; i <= steps; i++) {
      let p = pMax * i / steps;
      if (model === 'hypergeometric') {
        const D = Math.round(p * plan.lotSize);
        p = D / plan.lotSize;
        out.push({ p, pa: hypergeometricPa(plan.lotSize, D, plan.n, plan.c) });
      } else {
        out.push({ p, pa: pa(plan, p) });
      }
    }
    return out;
  }

  function needLotForAoq(plan) {
    if (plan.lotSize === null || plan.lotSize === undefined) {
      throw new RangeError('lotSize is required for AOQ');
    }
  }

  function aoqCurve(plan, opts) {
    checkPlan(plan);
    needLotForAoq(plan);
    const N = plan.lotSize;
    return ocCurve(plan, opts).map((pt) => ({ p: pt.p, aoq: pt.pa * pt.p * (N - plan.n) / N }));
  }

  function aoql(plan) {
    checkPlan(plan);
    needLotForAoq(plan);
    const N = plan.lotSize;
    const pMax = Math.min(1, 3 * qualityAtPa(plan, 0.10));
    let best = -1;
    let atP = 0;
    for (let i = 1; i <= 1000; i++) {
      const p = pMax * i / 1000;
      const v = pa(plan, p) * p * (N - plan.n) / N;
      if (v > best) { best = v; atP = p; }
    }
    return { aoql: best, atP };
  }

  // ---- CSV ----
  function toCsv(points) {
    const key = points.length > 0 && 'aoq' in points[0] ? 'aoq' : 'pa';
    let s = 'p,' + key + '\n';
    for (const pt of points) s += pt.p.toFixed(6) + ',' + pt[key].toFixed(6) + '\n';
    return s;
  }

  const api = {
    logChoose, binomialPa, poissonPa, hypergeometricPa, pa,
    zeroAcceptanceN, designPlan, qualityAtPa, planPoints,
    ocCurve, aoqCurve, aoql, toCsv,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Sampling = api;
})(globalThis);
