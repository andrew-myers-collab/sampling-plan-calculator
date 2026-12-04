// DOM wiring only. Needs Sampling and SamplingSvg from the classic script tags.
(function () {
  'use strict';
  const S = globalThis.Sampling;
  const V = globalThis.SamplingSvg;
  const form = document.getElementById('form');
  const out = document.getElementById('out');
  let tab = 'c0';

  function showTab(name) {
    tab = name;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    form.querySelectorAll('label').forEach((l) => {
      l.style.display = l.dataset.for.split(' ').includes(name) ? '' : 'none';
    });
    out.innerHTML = '';
  }

  function num(name) {
    const raw = form.elements[name].value.trim();
    if (raw === '') return undefined;
    const v = Number(raw);
    if (!Number.isFinite(v)) throw new RangeError(name + ' must be a number');
    return v;
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const f6 = (x) => x.toFixed(6);

  function table(head, rows) {
    return '<table><tr>' + head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' +
      rows.map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table>';
  }

  // Show points, charts and the CSV link for one plan.
  function planView(plan, alpha, beta, steps) {
    const pts = S.planPoints(plan, alpha, beta);
    const oc = S.ocCurve(plan, steps ? { steps } : {});
    let html = table(['Point', 'p'], [
      ['AQL point (Pa ' + (1 - alpha) + ')', f6(pts.aql)],
      ['Indifference (Pa 0.5)', f6(pts.indifference)],
      ['LTPD point (Pa ' + beta + ')', f6(pts.ltpd)],
    ]);
    const markers = [
      { p: pts.aql, label: 'AQL point' },
      { p: pts.indifference, label: 'Indifference' },
      { p: pts.ltpd, label: 'LTPD point' },
    ];
    html += V.ocSvg(oc, { markers });
    const hasLot = plan.lotSize !== null && plan.lotSize !== undefined;
    let aoq = null;
    if (hasLot) {
      aoq = S.aoqCurve(plan, steps ? { steps } : {});
      const r = S.aoql(plan);
      html += '<p>AOQL ' + f6(r.aoql) + ' at p ' + f6(r.atP) + '</p>' + V.aoqSvg(aoq);
    }
    html += '<div class="scroll">' + table(['p', 'Pa'], oc.map((x) => [f6(x.p), f6(x.pa)])) + '</div>';
    html += '<p><a id="csv" download="oc-curve.csv">Download CSV</a></p>';
    return { html, csv: S.toCsv(oc) };
  }

  function calc() {
    const model = form.elements.model.value;
    const lot = num('lot');
    const lotSize = lot === undefined ? null : lot;
    let html = '';
    let csv = null;
    if (tab === 'c0') {
      const n = S.zeroAcceptanceN({ p: num('p'), confidence: num('confidence'), model, lotSize });
      html = table(['p', 'Confidence', 'Model', 'n (c = 0)'], [[num('p'), num('confidence'), model, n]]);
    } else if (tab === 'design') {
      const alpha = num('alpha');
      const beta = num('beta');
      const d = S.designPlan({ p1: num('p1'), p2: num('p2'), alpha, beta, model, lotSize });
      if (d === null) {
        html = '<p class="err">No plan found within n 10000 and c 50.</p>';
      } else {
        html = table(['n', 'c', 'Pa at p1', 'Pa at p2'], [[d.n, d.c, f6(d.paAtP1), f6(d.paAtP2)]]);
        const v = planView({ n: d.n, c: d.c, model, lotSize }, alpha, beta);
        html += v.html;
        csv = v.csv;
      }
    } else {
      const plan = { n: num('n'), c: num('c'), model, lotSize };
      const v = planView(plan, num('alpha') === undefined ? 0.05 : num('alpha'),
        num('beta') === undefined ? 0.10 : num('beta'), tab === 'oc' ? num('steps') : undefined);
      html = v.html;
      csv = v.csv;
    }
    out.innerHTML = html;
    const link = document.getElementById('csv');
    if (link && csv) {
      link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    }
  }

  document.getElementById('tabs').addEventListener('click', (e) => {
    if (e.target.dataset.tab) showTab(e.target.dataset.tab);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    try { calc(); } catch (err) { out.innerHTML = '<p class="err">' + esc(err.message) + '</p>'; }
  });
  showTab('c0');
})();
