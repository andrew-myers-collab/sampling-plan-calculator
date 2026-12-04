// Demo: prints example tables and writes out/oc.svg. Run: node demo.js
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('./src/sampling.js');
const V = require('./src/svg.js');

const f6 = (x) => x.toFixed(6);

console.log('c=0 sample size n (binomial)');
const confs = [0.90, 0.95, 0.99];
console.log(['p \\ C', ...confs].map((s) => String(s).padStart(8)).join(''));
for (const p of [0.01, 0.025, 0.05, 0.10]) {
  const row = [p, ...confs.map((confidence) => S.zeroAcceptanceN({ p, confidence }))];
  console.log(row.map((s) => String(s).padStart(8)).join(''));
}

const d = S.designPlan({ p1: 0.01, p2: 0.05, alpha: 0.05, beta: 0.10, model: 'binomial' });
console.log('\nDesigned plan for p1 0.01, p2 0.05, alpha 0.05, beta 0.10');
console.log('n = ' + d.n + ', c = ' + d.c);
console.log('Pa at p1 = ' + f6(d.paAtP1));
console.log('Pa at p2 = ' + f6(d.paAtP2));

const plan = { n: d.n, c: d.c, model: 'binomial', lotSize: null };
const curve = S.ocCurve(plan, { steps: 10 });
console.log('\nOC curve (11 points)');
console.log('       p        Pa');
for (const pt of curve) console.log(f6(pt.p) + '  ' + f6(pt.pa));

const pts = S.planPoints(plan);
console.log('\nPlan points');
console.log('AQL point (Pa 0.95)    ' + f6(pts.aql));
console.log('Indifference (Pa 0.50) ' + f6(pts.indifference));
console.log('LTPD point (Pa 0.10)   ' + f6(pts.ltpd));

const svg = V.ocSvg(S.ocCurve(plan, { steps: 100 }), {
  markers: [
    { p: pts.aql, label: 'AQL point' },
    { p: pts.indifference, label: 'Indifference' },
    { p: pts.ltpd, label: 'LTPD point' },
  ],
});
// A standalone SVG file needs the namespace attribute.
const file = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'out', 'oc.svg'), file + '\n');
console.log('\nwrote out/oc.svg');
