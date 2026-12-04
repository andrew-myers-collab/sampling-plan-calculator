'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sampling.js');

test('p out of range throws RangeError', () => {
  assert.throws(() => S.binomialPa(50, 1, 1.5), RangeError);
  assert.throws(() => S.zeroAcceptanceN({ p: 0, confidence: 0.95 }), RangeError);
});
test('p1 >= p2 throws RangeError', () => {
  assert.throws(() => S.designPlan({ p1: 0.05, p2: 0.05, alpha: 0.05, beta: 0.1 }), RangeError);
});
test('c >= n throws RangeError', () => {
  assert.throws(() => S.binomialPa(5, 5, 0.1), RangeError);
  assert.throws(() => S.pa({ n: 5, c: 6 }, 0.1), RangeError);
});
test('hypergeometric without lot size throws RangeError', () => {
  assert.throws(() => S.zeroAcceptanceN({ p: 0.05, confidence: 0.95, model: 'hypergeometric' }), /lotSize/);
  assert.throws(() => S.pa({ n: 5, c: 0, model: 'hypergeometric' }, 0.1), RangeError);
});
test('non-integer n throws RangeError', () => {
  assert.throws(() => S.binomialPa(5.5, 1, 0.1), RangeError);
});
test('alpha above 0.5 throws RangeError', () => {
  assert.throws(() => S.designPlan({ p1: 0.01, p2: 0.05, alpha: 0.6, beta: 0.1 }), RangeError);
  assert.throws(() => S.aoql({ n: 50, c: 1 }), RangeError);
});
