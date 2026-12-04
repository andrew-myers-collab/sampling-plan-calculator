'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sampling.js');
const fx = require('./fixtures.json');

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b);

test('binomialPa reference values', () => {
  for (const r of fx.binomialPa) near(S.binomialPa(r.n, r.c, r.p), r.pa);
});
test('binomialPa(50,1,0.02)', () => near(S.binomialPa(50, 1, 0.02), 0.735771));
test('binomialPa(80,2,0.01)', () => near(S.binomialPa(80, 2, 0.01), 0.953447));
test('poissonPa(50,1,0.02)', () => near(S.poissonPa(50, 1, 0.02), 0.735759));
test('hypergeometricPa(100,5,10,0)', () => near(S.hypergeometricPa(100, 5, 10, 0), 0.583752));
test('hypergeometricPa(500,10,50,1)', () => near(S.hypergeometricPa(500, 10, 50, 1), 0.736503));
test('zeroAcceptanceN p 0.01 C 0.95', () => assert.strictEqual(S.zeroAcceptanceN({ p: 0.01, confidence: 0.95 }), 299));
test('zeroAcceptanceN p 0.05 C 0.95', () => assert.strictEqual(S.zeroAcceptanceN({ p: 0.05, confidence: 0.95 }), 59));
test('zeroAcceptanceN p 0.10 C 0.90', () => assert.strictEqual(S.zeroAcceptanceN({ p: 0.10, confidence: 0.90 }), 22));
test('zeroAcceptanceN hypergeometric N 200', () => {
  assert.strictEqual(S.zeroAcceptanceN({ p: 0.05, confidence: 0.95, model: 'hypergeometric', lotSize: 200 }), 51);
});
test('zeroAcceptanceN fixture file', () => {
  for (const r of fx.zeroAcceptanceN) assert.strictEqual(S.zeroAcceptanceN(r), r.n);
});
test('edges: p = 0 gives 1 and p = 1 gives 0', () => {
  assert.strictEqual(S.binomialPa(10, 2, 0), 1);
  assert.strictEqual(S.binomialPa(10, 2, 1), 0);
  assert.strictEqual(S.poissonPa(10, 2, 0), 1);
});
test('c = n - 1 equals 1 - p^n', () => near(S.binomialPa(5, 4, 0.5), 1 - Math.pow(0.5, 5), 1e-12));
test('logChoose symmetry and known value', () => {
  near(S.logChoose(30, 7), S.logChoose(30, 23), 1e-12);
  near(Math.exp(S.logChoose(10, 3)), 120, 1e-9);
  assert.strictEqual(S.logChoose(10, 0), 0);
});
test('large n 5000 stays finite', () => {
  const v = S.binomialPa(5000, 10, 0.001);
  assert.ok(Number.isFinite(v) && v > 0 && v < 1);
  assert.ok(Number.isFinite(S.hypergeometricPa(20000, 100, 5000, 3)));
});
test('zeroAcceptanceN poisson closed form', () => {
  assert.strictEqual(S.zeroAcceptanceN({ p: 0.01, confidence: 0.95, model: 'poisson' }), 300);
});
test('pa() dispatches by model', () => {
  near(S.pa({ n: 50, c: 1, model: 'poisson' }, 0.02), 0.735759);
  near(S.pa({ n: 10, c: 0, model: 'hypergeometric', lotSize: 100 }, 0.05), 0.583752);
});
