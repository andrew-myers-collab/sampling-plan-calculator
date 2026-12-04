'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sampling.js');
const V = require('../src/svg.js');

const plan = { n: 50, c: 1 };

test('svg has balanced tags and one root', () => {
  const svg = V.ocSvg(S.ocCurve(plan), { markers: [{ p: 0.01, label: 'AQL point' }] });
  assert.ok(svg.startsWith('<svg') && svg.trim().endsWith('</svg>'));
  const tags = svg.match(/<\/?[a-zA-Z][^>]*>/g);
  const stack = [];
  for (const t of tags) {
    if (t.endsWith('/>')) continue;
    const name = t.match(/^<\/?([a-zA-Z]+)/)[1];
    if (t.startsWith('</')) assert.strictEqual(stack.pop(), name);
    else stack.push(name);
  }
  assert.strictEqual(stack.length, 0);
  assert.strictEqual((svg.match(/<polyline/g) || []).length, 1);
});
test('svg shows ticks and marker labels', () => {
  const svg = V.ocSvg(S.ocCurve(plan), { markers: [{ p: 0.01, label: 'AQL point' }, { p: 0.07, label: 'LTPD <point>' }] });
  assert.ok(svg.includes('AQL point'));
  assert.ok(svg.includes('LTPD &lt;point&gt;'));
  for (const t of ['0%', '25%', '50%', '75%', '100%']) assert.ok(svg.includes('>' + t + '<'));
});
test('csv header and line count', () => {
  const csv = S.toCsv(S.ocCurve(plan, { steps: 10 }));
  const lines = csv.split('\n');
  assert.strictEqual(lines[0], 'p,pa');
  assert.strictEqual(lines.length, 13); // header + 11 rows + empty tail
  assert.ok(!csv.includes('\r'));
  const aoq = S.toCsv(S.aoqCurve({ n: 50, c: 1, lotSize: 1000 }, { steps: 5 }));
  assert.strictEqual(aoq.split('\n')[0], 'p,aoq');
});
test('csv values use 6 decimals', () => {
  assert.strictEqual(S.toCsv([{ p: 0.002, pa: 0.9991534 }]), 'p,pa\n0.002000,0.999153\n');
});
