'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sampling.js');
const fx = require('./fixtures.json');

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b);

test('designPlan p1 0.01 p2 0.05 gives n 132 c 3', () => {
  const d = S.designPlan({ p1: 0.01, p2: 0.05, alpha: 0.05, beta: 0.10, model: 'binomial' });
  assert.strictEqual(d.n, 132);
  assert.strictEqual(d.c, 3);
  assert.ok(d.paAtP1 >= 0.95 && d.paAtP2 <= 0.10);
});
test('designPlan p1 0.005 p2 0.03 gives n 221 c 3', () => {
  const d = S.designPlan({ p1: 0.005, p2: 0.03, alpha: 0.05, beta: 0.10, model: 'binomial' });
  assert.strictEqual(d.n, 221);
  assert.strictEqual(d.c, 3);
});
test('planPoints aql', () => near(S.planPoints({ n: 50, c: 1 }).aql, fx.planPoints.aql, 1e-5));
test('planPoints indifference', () => near(S.planPoints({ n: 50, c: 1 }).indifference, fx.planPoints.indifference, 1e-5));
test('planPoints ltpd', () => near(S.planPoints({ n: 50, c: 1 }).ltpd, fx.planPoints.ltpd, 1e-5));
test('aoql n 50 c 1 lot 1000', () => {
  const r = S.aoql({ n: 50, c: 1, lotSize: 1000 });
  near(r.aoql, 0.015863, 1e-4);
  near(r.atP, 0.0318, 2e-3);
});
test('designPlan returns null when cMax is too small', () => {
  assert.strictEqual(S.designPlan({ p1: 0.01, p2: 0.05, alpha: 0.05, beta: 0.10, cMax: 1 }), null);
});
test('Pa falls as p rises on the OC curve', () => {
  for (const model of ['binomial', 'poisson', 'hypergeometric']) {
    const pts = S.ocCurve({ n: 50, c: 1, model, lotSize: 1000 }, { steps: 50 });
    assert.strictEqual(pts.length, 51);
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i].pa <= pts[i - 1].pa + 1e-12);
  }
});
test('hypergeometric design uses the finite lot', () => {
  const d = S.designPlan({ p1: 0.01, p2: 0.05, alpha: 0.05, beta: 0.10, model: 'hypergeometric', lotSize: 500 });
  assert.ok(d && d.n <= 500 && d.paAtP1 >= 0.95 && d.paAtP2 <= 0.10);
});
test('hypergeometric qualityAtPa returns D/N', () => {
  const plan = { n: 50, c: 1, model: 'hypergeometric', lotSize: 500 };
  const p = S.qualityAtPa(plan, 0.10);
  assert.ok(Number.isInteger(Math.round(p * 500)) && Math.abs(p * 500 - Math.round(p * 500)) < 1e-9);
  assert.ok(S.pa(plan, p) <= 0.10);
});
test('aoqCurve starts at zero and peaks above zero', () => {
  const pts = S.aoqCurve({ n: 50, c: 1, lotSize: 1000 });
  assert.strictEqual(pts[0].aoq, 0);
  assert.ok(Math.max(...pts.map((x) => x.aoq)) > 0.01);
});
