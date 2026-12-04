// SVG chart builder. Returns strings, no DOM. The root element has no namespace
// attribute, so it works inline in HTML. Add one when you save a standalone file.
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const f = (x) => x.toFixed(2);

  // key: 'pa' or 'aoq'. yMax: top of the y axis. yLabel: axis title.
  function chart(points, opts, key, yMax, yLabel) {
    opts = opts || {};
    const width = opts.width === undefined ? 640 : opts.width;
    const height = opts.height === undefined ? 400 : opts.height;
    const markers = opts.markers || [];
    const m = { l: 64, r: 20, t: 34, b: 52 };
    const w = width - m.l - m.r;
    const h = height - m.t - m.b;
    let xMax = 0;
    for (const pt of points) if (pt.p > xMax) xMax = pt.p;
    if (!(xMax > 0)) xMax = 1;
    const X = (p) => m.l + Math.min(p, xMax) / xMax * w;
    const Y = (v) => m.t + h - v / yMax * h;

    const parts = [];
    parts.push('<svg viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img">');
    parts.push('<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="#ffffff"/>');
    // Axes and grid with ticks.
    for (let k = 0; k <= 4; k++) {
      const v = yMax * k / 4;
      const y = Y(v);
      const label = key === 'pa' ? (k * 25) + '%' : (v * 100).toFixed(2) + '%';
      parts.push('<line x1="' + m.l + '" y1="' + f(y) + '" x2="' + (m.l + w) + '" y2="' + f(y) + '" stroke="#dddddd"/>');
      parts.push('<text x="' + (m.l - 8) + '" y="' + f(y + 4) + '" text-anchor="end" font-size="11">' + label + '</text>');
      const xv = xMax * k / 4;
      const x = X(xv);
      parts.push('<line x1="' + f(x) + '" y1="' + (m.t + h) + '" x2="' + f(x) + '" y2="' + (m.t + h + 5) + '" stroke="#000000"/>');
      parts.push('<text x="' + f(x) + '" y="' + (m.t + h + 18) + '" text-anchor="middle" font-size="11">' + (xv * 100).toFixed(1) + '%</text>');
    }
    parts.push('<line x1="' + m.l + '" y1="' + m.t + '" x2="' + m.l + '" y2="' + (m.t + h) + '" stroke="#000000"/>');
    parts.push('<line x1="' + m.l + '" y1="' + (m.t + h) + '" x2="' + (m.l + w) + '" y2="' + (m.t + h) + '" stroke="#000000"/>');
    parts.push('<text x="' + (m.l + w / 2) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="12">Fraction defective p</text>');
    parts.push('<text x="14" y="' + (m.t + h / 2) + '" text-anchor="middle" font-size="12" transform="rotate(-90 14 ' + (m.t + h / 2) + ')">' + esc(yLabel) + '</text>');
    // Marker lines with labels.
    markers.forEach((mk, i) => {
      const x = X(mk.p);
      parts.push('<line x1="' + f(x) + '" y1="' + m.t + '" x2="' + f(x) + '" y2="' + (m.t + h) + '" stroke="#b03030" stroke-dasharray="4 3"/>');
      parts.push('<text x="' + f(x + 4) + '" y="' + (m.t + 12 + i * 13) + '" font-size="11" fill="#b03030">' + esc(mk.label) + '</text>');
    });
    // Data line.
    const pts = points.map((pt) => f(X(pt.p)) + ',' + f(Y(pt[key]))).join(' ');
    parts.push('<polyline points="' + pts + '" fill="none" stroke="#1f5fa8" stroke-width="2"/>');
    parts.push('</svg>');
    return parts.join('\n');
  }

  function ocSvg(points, opts) {
    return chart(points, opts, 'pa', 1, 'Probability of acceptance Pa');
  }

  function aoqSvg(points, opts) {
    let top = 0;
    for (const pt of points) if (pt.aoq > top) top = pt.aoq;
    return chart(points, opts, 'aoq', top > 0 ? top * 1.1 : 1, 'Average outgoing quality');
  }

  const api = { ocSvg, aoqSvg };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SamplingSvg = api;
})(globalThis);
