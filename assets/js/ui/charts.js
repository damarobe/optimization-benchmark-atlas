// Minimal dependency-free canvas charts: line (log/lin), box plot, heatmap.
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function setupCanvas(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}
export const fmt = (v, p = 4) => {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(p - 1).replace('e', '×10^').replace(/\^\+?(-?\d+)/, (m, e) => '^' + e).replace(/\^(-?\d+)/, (m, e) => sup(e));
  return Number(v.toPrecision(p + 2)).toLocaleString('en-US', { maximumSignificantDigits: p + 2 });
};
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (s) => [...String(s)].map((c) => SUP[c] ?? c).join('');

function niceTicks(lo, hi, n = 5) {
  const span = hi - lo || 1, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || mag * 10;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toPrecision(12)); return out;
}

/**
 * Line chart. series: [{points:[[x,y]], color, width, dash, band:[[x,lo,hi]]}]
 */
export function lineChart(cv, series, { logY = false, logX = false, xLabel = '', yLabel = '', title = '', yRef = null } = {}) {
  const { g, w, h } = setupCanvas(cv);
  const pad = { l: 62, r: 14, t: title ? 26 : 12, b: 38 };
  const tx = (v) => (logX ? Math.log10(Math.max(v, 1e-300)) : v), ty = (v) => (logY ? Math.log10(Math.max(v, 1e-300)) : v);
  const all = series.flatMap((s) => [...s.points, ...(s.band || []).flatMap((b) => [[b[0], b[1]], [b[0], b[2]]])]).filter((p) => Number.isFinite(ty(p[1])) && Number.isFinite(tx(p[0])));
  if (!all.length) return;
  let x0 = Math.min(...all.map((p) => tx(p[0]))), x1 = Math.max(...all.map((p) => tx(p[0])));
  let y0 = Math.min(...all.map((p) => ty(p[1]))), y1 = Math.max(...all.map((p) => ty(p[1])));
  if (yRef !== null) { y0 = Math.min(y0, ty(yRef)); y1 = Math.max(y1, ty(yRef)); }
  if (y1 - y0 < 1e-12) { y0 -= 1; y1 += 1; }
  const yp = (y1 - y0) * 0.06; y0 -= yp; y1 += yp;
  if (x1 === x0) x1 = x0 + 1;
  const X = (v) => pad.l + ((tx(v) - x0) / (x1 - x0)) * (w - pad.l - pad.r);
  const Y = (v) => h - pad.b - ((ty(v) - y0) / (y1 - y0)) * (h - pad.t - pad.b);
  g.clearRect(0, 0, w, h);
  g.font = '11px ' + css('--mono'); g.fillStyle = css('--muted'); g.strokeStyle = css('--line');
  const yt = logY ? niceTicks(Math.floor(y0), Math.ceil(y1), 6).filter((v) => Number.isInteger(v)) : niceTicks(y0, y1, 5);
  yt.forEach((v) => { const yy = h - pad.b - ((v - y0) / (y1 - y0)) * (h - pad.t - pad.b); if (yy < pad.t - 1 || yy > h - pad.b + 1) return; g.beginPath(); g.moveTo(pad.l, yy); g.lineTo(w - pad.r, yy); g.stroke(); g.textAlign = 'right'; g.fillText(logY ? '1e' + v : fmt(v, 3), pad.l - 6, yy + 4); });
  const xt = logX ? niceTicks(Math.floor(x0), Math.ceil(x1), 6).filter(Number.isInteger) : niceTicks(x0, x1, 5);
  xt.forEach((v) => { const xx = pad.l + ((v - x0) / (x1 - x0)) * (w - pad.l - pad.r); if (xx < pad.l - 1 || xx > w - pad.r + 1) return; g.textAlign = 'center'; g.fillText(logX ? '1e' + v : fmt(v, 3), xx, h - pad.b + 16); });
  g.fillStyle = css('--ink2'); g.font = '12px ' + css('--sans'); g.textAlign = 'center'; g.fillText(xLabel, (pad.l + w - pad.r) / 2, h - 6);
  g.save(); g.translate(13, (pad.t + h - pad.b) / 2); g.rotate(-Math.PI / 2); g.fillText(yLabel, 0, 0); g.restore();
  if (title) { g.textAlign = 'left'; g.font = '600 12.5px ' + css('--sans'); g.fillText(title, pad.l, 15); }
  g.save(); g.beginPath(); g.rect(pad.l, pad.t, w - pad.l - pad.r, h - pad.t - pad.b); g.clip();
  if (yRef !== null) { g.setLineDash([4, 4]); g.strokeStyle = css('--accent'); g.beginPath(); g.moveTo(pad.l, Y(yRef)); g.lineTo(w - pad.r, Y(yRef)); g.stroke(); g.setLineDash([]); }
  for (const s of series) {
    if (s.band?.length) {
      g.fillStyle = s.bandColor || 'rgba(86,200,220,.16)'; g.beginPath();
      s.band.forEach((b, i) => (i ? g.lineTo(X(b[0]), Y(b[2])) : g.moveTo(X(b[0]), Y(b[2]))));
      [...s.band].reverse().forEach((b) => g.lineTo(X(b[0]), Y(b[1])));
      g.closePath(); g.fill();
    }
    g.strokeStyle = s.color; g.lineWidth = s.width || 1.6; g.setLineDash(s.dash || []); g.globalAlpha = s.alpha ?? 1;
    g.beginPath(); let started = false;
    for (const [x, y] of s.points) { if (!Number.isFinite(ty(y))) continue; started ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); started = true; }
    g.stroke(); g.globalAlpha = 1; g.setLineDash([]);
  }
  g.restore();
}

/** Horizontal box-and-whisker with jittered points. */
export function boxPlot(cv, values, { label = '', ref = null, color = '#56c8dc' } = {}) {
  const { g, w, h } = setupCanvas(cv);
  g.clearRect(0, 0, w, h);
  if (!values.length) return;
  const s = [...values].sort((a, b) => a - b);
  const q = (p) => { const k = (s.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); return s[lo] + (k - lo) * (s[hi] - s[lo]); };
  let lo = s[0], hi = s[s.length - 1]; if (ref !== null) { lo = Math.min(lo, ref); hi = Math.max(hi, ref); }
  if ((hi - lo) / Math.max(1, Math.abs(hi)) < 1e-7) {
    g.fillStyle = css('--ok'); g.font = '600 15px ' + css('--sans'); g.textAlign = 'center';
    g.fillText(`All ${values.length} runs agree${ref !== null ? ' with the best known value' : ''}`, w / 2, h / 2 - 10);
    g.fillStyle = css('--ink2'); g.font = '12.5px ' + css('--mono');
    g.fillText(`spread ≤ 1e-7 relative · median ${fmt(s[Math.floor(s.length / 2)], 10)}`, w / 2, h / 2 + 14);
    g.fillStyle = css('--muted'); g.font = '12px ' + css('--sans'); g.fillText(label, w / 2, h - 6);
    return;
  }
  if (hi - lo < Math.abs(hi) * 1e-12 + 1e-300) { lo -= Math.abs(lo) * 1e-6 + 1e-9; hi += Math.abs(hi) * 1e-6 + 1e-9; }
  const pad = 60, X = (v) => pad + ((v - lo) / (hi - lo)) * (w - 2 * pad), cy = h / 2 - 8;
  g.strokeStyle = color; g.fillStyle = 'rgba(86,200,220,.14)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(X(s[0]), cy); g.lineTo(X(q(0.25)), cy); g.moveTo(X(q(0.75)), cy); g.lineTo(X(s[s.length - 1]), cy); g.stroke();
  g.fillRect(X(q(0.25)), cy - 22, X(q(0.75)) - X(q(0.25)) || 1, 44); g.strokeRect(X(q(0.25)), cy - 22, X(q(0.75)) - X(q(0.25)) || 1, 44);
  g.lineWidth = 3; g.beginPath(); g.moveTo(X(q(0.5)), cy - 22); g.lineTo(X(q(0.5)), cy + 22); g.stroke();
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#e9eef3'; values.forEach((v) => { g.globalAlpha = 0.7; g.beginPath(); g.arc(X(v), cy + (rnd() - 0.5) * 34, 2.6, 0, 7); g.fill(); }); g.globalAlpha = 1;
  if (ref !== null) { g.strokeStyle = css('--accent'); g.setLineDash([4, 3]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(ref), 8); g.lineTo(X(ref), h - 30); g.stroke(); g.setLineDash([]); g.fillStyle = css('--accent'); g.font = '11px ' + css('--sans'); g.textAlign = 'center'; g.fillText('best known', X(ref), h - 18); }
  g.fillStyle = css('--muted'); g.font = '11px ' + css('--mono'); g.textAlign = 'left'; g.fillText(fmt(lo, 6), 4, h - 4); g.textAlign = 'right'; g.fillText(fmt(hi, 6), w - 4, h - 4);
  g.textAlign = 'center'; g.fillStyle = css('--ink2'); g.font = '12px ' + css('--sans'); g.fillText(label, w / 2, h - 4);
}
