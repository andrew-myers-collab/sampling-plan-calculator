#!/usr/bin/env node
// Command line interface. Exit 0 ok, 1 no plan found, 2 bad or missing argument.
'use strict';
const S = require('./src/sampling.js');

const SPECS = {
  c0: { req: ['p', 'confidence'], opt: ['model', 'lot'] },
  design: { req: ['p1', 'p2'], opt: ['alpha', 'beta', 'model', 'lot'] },
  oc: { req: ['n', 'c'], opt: ['model', 'lot', 'steps'], flags: ['csv'] },
  points: { req: ['n', 'c'], opt: ['alpha', 'beta', 'model', 'lot'] },
};
const INT_ARGS = ['n', 'c', 'lot', 'steps'];
const r6 = (x) => Number(x.toFixed(6));

class UsageError extends Error {}

function parseArgs(command, argv) {
  const spec = SPECS[command];
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new UsageError('unexpected argument: ' + a);
    const name = a.slice(2);
    if (name === 'json' || (spec.flags || []).includes(name)) { out[name] = true; continue; }
    if (!spec.req.includes(name) && !spec.opt.includes(name)) throw new UsageError('unknown option: ' + a);
    if (i + 1 >= argv.length) throw new UsageError('missing value for ' + a);
    out[name] = argv[++i];
  }
  for (const name of spec.req) if (out[name] === undefined) throw new UsageError('missing required option --' + name);
  for (const name of Object.keys(out)) {
    if (name === 'model' || out[name] === true) continue;
    const v = Number(out[name]);
    if (out[name].trim() === '' || !Number.isFinite(v)) throw new UsageError('--' + name + ' must be a number, got ' + out[name]);
    if (INT_ARGS.includes(name) && !Number.isInteger(v)) throw new UsageError('--' + name + ' must be an integer, got ' + out[name]);
    out[name] = v;
  }
  return out;
}

function planFrom(a) {
  return { n: a.n, c: a.c, model: a.model || 'binomial', lotSize: a.lot === undefined ? null : a.lot };
}

function table(rows) {
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  return rows.map((r) => r.map((v, i) => String(v).padStart(w[i])).join('  ')).join('\n');
}

function run(command, a, log) {
  const model = a.model || 'binomial';
  const lotSize = a.lot === undefined ? null : a.lot;
  if (command === 'c0') {
    const n = S.zeroAcceptanceN({ p: a.p, confidence: a.confidence, model, lotSize });
    if (a.json) log(JSON.stringify({ p: a.p, confidence: a.confidence, model, lotSize, n }));
    else log('c=0 sample size n = ' + n + ' (p ' + a.p + ', confidence ' + a.confidence + ', ' + model + ')');
    return 0;
  }
  if (command === 'design') {
    const alpha = a.alpha === undefined ? 0.05 : a.alpha;
    const beta = a.beta === undefined ? 0.10 : a.beta;
    const d = S.designPlan({ p1: a.p1, p2: a.p2, alpha, beta, model, lotSize });
    if (d === null) {
      process.stderr.write('no plan found within nMax and cMax\n');
      return 1;
    }
    if (a.json) {
      log(JSON.stringify({
        plan: { n: d.n, c: d.c, model, lotSize }, p1: a.p1, p2: a.p2, alpha, beta,
        paAtP1: r6(d.paAtP1), paAtP2: r6(d.paAtP2),
      }));
    } else {
      log('plan n = ' + d.n + ', c = ' + d.c + ' (' + model + ')');
      log('Pa at p1 ' + a.p1 + ' = ' + d.paAtP1.toFixed(6) + ' (needs >= ' + (1 - alpha) + ')');
      log('Pa at p2 ' + a.p2 + ' = ' + d.paAtP2.toFixed(6) + ' (needs <= ' + beta + ')');
    }
    return 0;
  }
  const plan = planFrom(a);
  if (command === 'oc') {
    const pts = S.ocCurve(plan, a.steps === undefined ? {} : { steps: a.steps });
    if (a.csv) { process.stdout.write(S.toCsv(pts)); return 0; }
    const aoq = lotSize === null ? null : S.aoqCurve(plan, a.steps === undefined ? {} : { steps: a.steps });
    if (a.json) {
      log(JSON.stringify({
        plan,
        points: pts.map((pt, i) => Object.assign({ p: r6(pt.p), pa: r6(pt.pa) }, aoq ? { aoq: r6(aoq[i].aoq) } : {})),
      }));
    } else {
      const rows = [aoq ? ['p', 'pa', 'aoq'] : ['p', 'pa']];
      pts.forEach((pt, i) => rows.push([pt.p.toFixed(6), pt.pa.toFixed(6)].concat(aoq ? [aoq[i].aoq.toFixed(6)] : [])));
      log(table(rows));
    }
    return 0;
  }
  // points
  const alpha = a.alpha === undefined ? 0.05 : a.alpha;
  const beta = a.beta === undefined ? 0.10 : a.beta;
  const pt = S.planPoints(plan, alpha, beta);
  if (a.json) {
    log(JSON.stringify({ plan, alpha, beta, aql: r6(pt.aql), indifference: r6(pt.indifference), ltpd: r6(pt.ltpd) }));
  } else {
    log('AQL point (Pa ' + (1 - alpha) + ')   ' + pt.aql.toFixed(6));
    log('Indifference (Pa 0.5)   ' + pt.indifference.toFixed(6));
    log('LTPD point (Pa ' + beta + ')  ' + pt.ltpd.toFixed(6));
  }
  return 0;
}

function main(argv) {
  const command = argv[0];
  if (!SPECS[command]) {
    process.stderr.write('usage: node cli.js <c0|design|oc|points> [options] [--json]\n');
    return 2;
  }
  try {
    return run(command, parseArgs(command, argv.slice(1)), (s) => process.stdout.write(s + '\n'));
  } catch (e) {
    if (e instanceof UsageError || e instanceof RangeError) {
      process.stderr.write('error: ' + e.message + '\n');
      return 2;
    }
    throw e;
  }
}

process.exitCode = main(process.argv.slice(2));
