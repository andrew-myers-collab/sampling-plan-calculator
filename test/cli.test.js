'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');

const cli = path.join(__dirname, '..', 'cli.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('cli exit 0 for c0', () => {
  const r = run('c0', '--p', '0.05', '--confidence', '0.95');
  assert.strictEqual(r.status, 0);
  assert.ok(r.stdout.includes('59'));
});
test('cli exit 1 when design finds no plan', () => {
  // A tiny p gap needs a huge n, so nothing fits in nMax.
  const r = run('design', '--p1', '0.001', '--p2', '0.0011');
  assert.strictEqual(r.status, 1);
});
test('cli exit 2 on bad or missing argument', () => {
  assert.strictEqual(run('c0', '--p', '0.05').status, 2);
  assert.strictEqual(run('oc', '--n', '5', '--c', '9').status, 2);
  assert.strictEqual(run('c0', '--p', 'abc', '--confidence', '0.9').status, 2);
  assert.ok(run('bogus').stderr.length > 0);
});
test('cli --json parses', () => {
  const r = run('points', '--n', '50', '--c', '1', '--json');
  assert.strictEqual(r.status, 0);
  const j = JSON.parse(r.stdout);
  assert.strictEqual(j.plan.n, 50);
  assert.ok(Math.abs(j.aql - 0.007154) < 1e-6);
  const d = JSON.parse(run('design', '--p1', '0.01', '--p2', '0.05', '--json').stdout);
  assert.strictEqual(d.plan.n, 132);
});
test('cli oc --csv prints csv', () => {
  const r = run('oc', '--n', '50', '--c', '1', '--steps', '4', '--csv');
  assert.strictEqual(r.stdout.split('\n')[0], 'p,pa');
});
