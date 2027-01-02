// Problem article runtime: 3-D lab, sliders, constraint gauges, live DE, landscape slice, reference statistics.
import { PROBLEMS, evaluate } from '../engine/problems.js';
import { METHODS, methodById } from '../engine/methods.js';
import { describe, relError } from '../engine/stats.js';
import { Stage } from './stage.js';
import { lineChart, boxPlot, fmt, setupCanvas } from './charts.js';

const id = document.body.dataset.problem;
const P = PROBLEMS[id];
const $ = (s, r = document) => r.querySelector(s);
const tex = (s) => (window.katex ? window.katex.renderToString(s, { throwOnError: false }) : s);

const results = await fetch(new URL('../../../data/results.json', import.meta.url)).then((r) => r.json()).catch(() => null);
const R = results?.problems?.[id];
const bestRun = R ? R.runs.filter((r) => r.cv <= 0).sort((a, b) => a.f - b.f)[0] : null;
const ref = P.best.f ?? bestRun?.f ?? null;
const refX = P.best.x ?? bestRun?.x ?? P.lower.map((l, i) => (l + P.upper[i]) / 2);

// ------------------------------------------------------------ lab layout
const lab = $('#lab');
lab.innerHTML = `
  <div class="viewport" id="vp"><div class="hud"><span class="pill" id="hud-f"></span><span class="pill" id="hud-cv"></span></div><div class="toolbar" id="tb"></div><div class="legend" id="lg" hidden></div></div>
  <aside class="side">
    <div class="sec"><h4>Objective</h4><div class="readout"><span class="f" id="fval">—</span><span class="status" id="feas"></span></div><div class="gap" id="gap"></div></div>
    <div class="sec"><h4>Experiment</h4>
      <label class="method"><span>Method</span><select id="method">${METHODS.map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></label>
      <div class="actions">
      <button class="btn primary" id="run">▶ Optimise</button><button class="btn" id="cmp" title="Run every method with the same seed and budget">Compare all</button><button class="btn" id="best">Best known</button><button class="btn" id="rand">Random</button></div>
      <canvas class="conv" id="conv" style="margin-top:12px"></canvas><div class="convlegend" id="convleg"></div><div class="gap" id="runinfo"></div><div id="cmptable"></div></div>
    <div class="scroll"><div class="sec" id="vars"><h4>Design variables</h4></div><div class="sec" id="cons"></div></div>
  </aside>`;
const stage = new Stage($('#vp'));
const sceneMod = (await import(`../scenes/${id}.js`)).default;
const scene = sceneMod(stage, P);

// toolbar from the scene
(scene.toolbar || []).forEach((t) => {
  const b = document.createElement('button');
  b.textContent = t.label;
  if (t.toggle) { b.classList.toggle('on', t.on); b.onclick = () => { t.on = !t.on; b.classList.toggle('on', t.on); t.set(t.on); }; }
  else if (t.cycle) { let k = t.cycle.indexOf(+t.label.match(/[\d.]+/)?.[0]); if (k < 0) k = 0; b.onclick = () => { k = (k + 1) % t.cycle.length; t.set(t.cycle[k]); b.textContent = t.fmt(t.cycle[k]); render(); }; }
  else b.onclick = () => t.action();
  $('#tb').append(b);
});
if (scene.legend) { $('#lg').innerHTML = scene.legend; $('#lg').hidden = false; }

// ------------------------------------------------------------ variables
let x = [...refX];
const sliders = [];
const showSliders = P.dim <= 12;
if (showSliders) {
  P.vars.forEach(([sym, name, unit], i) => {
    const step = P.discrete?.[i] ?? (P.upper[i] - P.lower[i]) / 1000;
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `<label title="${name}">${tex(sym)}</label><input type="range" min="${P.lower[i]}" max="${P.upper[i]}" step="${step}" aria-label="${name}"><output></output>`;
    const inp = $('input', row);
    inp.oninput = () => { x[i] = +inp.value; render(); };
    sliders.push({ inp, out: $('output', row), unit });
    $('#vars').append(row);
  });
} else {
  $('#vars').insertAdjacentHTML('beforeend', `<p class="gap">${P.dim} variables — too many for sliders. Use the experiment buttons, or click the landscape slice below to move two coordinates at a time.</p>`);
}

// ------------------------------------------------------------ constraints
const consEl = $('#cons');
const nShow = P.constraintNames.length > 20 ? 12 : P.constraintNames.length;
const barHtml = (k) => `<div class="cbar" data-k="${k}"><div class="t"><span>${P.constraintNames[k]}</span><span></span></div><div class="track"><div class="fill"></div><div class="limit" style="left:${100 / 1.25}%"></div></div></div>`;
if (P.constraintNames.length) {
  consEl.innerHTML = `<h4>Constraint utilisation 1 + g/s${nShow < P.constraintNames.length ? ` · ${nShow} most critical of ${P.constraintNames.length}` : ''}</h4><div id="cblist"></div>` +
    (P.equalityNames ? `<h4 style="margin-top:16px">Equality residuals |h| (tolerance 10⁻⁴)</h4>` + P.equalityNames.map((n, k) => `<div class="cbar heq" data-k="${k}"><div class="t"><span>${n}</span><span></span></div></div>`).join('') : '');
} else consEl.innerHTML = `<h4>Constraints</h4><p class="gap">Box-bounded only.</p>`;
const cblist = $('#cblist');
const hbars = [...consEl.querySelectorAll('.heq')];

function render() {
  const res = evaluate(P, x);
  x = res.x;
  scene.update(x, res);
  sliders.forEach((s, i) => { s.inp.value = x[i]; s.out.textContent = `${fmt(x[i], 4)}${s.unit && s.unit !== '–' ? ' ' + s.unit : ''}`; });
  $('#fval').textContent = fmt(res.f, 6);
  $('#feas').className = 'status ' + (res.status === 'infeasible' ? 'bad' : 'ok');
  $('#feas').textContent = res.status === 'tolerance' ? 'feasible ≤ 10⁻⁶' : res.status;
  $('#feas').title = res.status === 'tolerance' ? 'Published design: every scaled constraint g/s ≤ 1e-6 (rounding of the published digits)' : '';
  $('#gap').textContent = ref !== null ? `gap to reference ${fmt(res.f - ref, 3)} · rel. ${fmt(relError(res.f, ref), 3)}` : '';
  $('#hud-f').textContent = `f = ${fmt(res.f, 6)}`;
  $('#hud-cv').textContent = `Σ violation = ${fmt(res.cv, 3)}`;
  const util = res.g.map((g, k) => 1 + g / (P.gScale?.[k] ?? 1));
  const order = nShow < util.length ? util.map((u, k) => [u, k]).sort((a, b) => b[0] - a[0]).slice(0, nShow).map((p) => p[1]) : util.map((_, k) => k);
  if (cblist && cblist.dataset.order !== order.join()) { cblist.innerHTML = order.map(barHtml).join(''); cblist.dataset.order = order.join(); }
  hbars.forEach((el, k) => { const v = Math.abs(res.h[k]); const sp = $('.t span:last-child', el); sp.textContent = fmt(v, 3); sp.style.color = v <= 1e-4 ? 'var(--ok)' : 'var(--bad)'; });
  (cblist ? [...cblist.querySelectorAll('.cbar')] : []).forEach((el) => {
    const k = +el.dataset.k;
    const u = util[k];
    const w = Math.max(0, Math.min(1.25, u)) / 1.25;
    const f = $('.fill', el);
    f.style.width = `${w * 100}%`;
    f.style.background = u > 1 + 1e-9 ? 'var(--bad)' : u > 0.97 ? 'var(--warn)' : 'var(--ok)';
    $('.t span:last-child', el).textContent = fmt(u, 4);
  });
  drawMarker();
  return res;
}

// ------------------------------------------------------------ live optimisation (any method, or a race of all methods)
let running = null;           // token of the active job; set to null to stop it
let curves = [];              // [{ id, history }] drawn on the convergence chart
const conv = $('#conv'), sel = $('#method');
const BUDGET = Math.min(R?.maxEvals ?? 20000, P.dim > 20 ? 150000 : 60000);
const CMP_BUDGET = Math.min(BUDGET, P.dim > 10 ? 30000 : 20000);
const placeholder = (msg) => { const { g, w, h } = setupCanvas(conv); g.fillStyle = '#8798a8'; g.font = '12px system-ui'; g.textAlign = 'center'; g.fillText(msg, w / 2, h / 2 + 4); };
placeholder('Press Optimise to watch convergence');
const showInfo = () => { const m = methodById(sel.value); $('#runinfo').innerHTML = `${m.info} · Deb's feasibility rules · budget ${BUDGET.toLocaleString()} evaluations`; };
sel.onchange = showInfo; showInfo();
function drawConv() {
  // measure the error from the lower of f* and the best value seen, so runs that end a rounding error below a
  // published optimum do not produce a spurious upward spike on the log scale
  let floorF = ref;
  if (ref !== null) curves.forEach(({ history }) => history.forEach((h) => { if (h.cv <= 0 && h.f < floorF) floorF = h.f; }));
  const series = curves.map(({ id, history }) => ({
    points: history.filter((h) => h.cv <= 0).map((h) => [Math.max(1, h.evals), ref !== null ? Math.max(h.f - floorF, 1e-16 * Math.max(1, Math.abs(ref))) : h.f]),
    color: methodById(id).color, width: 1.8,
  })).filter((s) => s.points.length);
  if (series.length) lineChart(conv, series, { logY: ref !== null, xLabel: '', yLabel: ref !== null ? 'f − f*' : 'f' });
  else placeholder('no feasible point yet');
  $('#convleg').innerHTML = curves.map(({ id }) => `<span><i style="background:${methodById(id).color}"></i>${methodById(id).short}</span>`).join('');
}
function stopAll() { running = null; $('#run').textContent = '▶ Optimise'; $('#cmp').textContent = 'Compare all'; }
// drive one or more generators inside the animation frame budget
function drive(jobs, onFrame, onDone) {
  const token = {}; running = token;
  const step = () => {
    if (running !== token) return;
    const t0 = performance.now();
    let active = jobs.filter((j) => !j.done);
    while (active.length && performance.now() - t0 < 14) {
      for (const j of active) { const r = j.gen.next(); if (r.done) { j.done = true; if (r.value) j.last = r.value; } else j.last = r.value; }
      active = jobs.filter((j) => !j.done);
    }
    onFrame();
    if (!active.length) { onDone(); return; }
    requestAnimationFrame(step);
  };
  step();
}
$('#run').onclick = () => {
  if (running) { stopAll(); return; }
  const m = methodById(sel.value);
  const seed = (Math.random() * 1e9) | 0;
  const job = { gen: m.run(P, { seed, maxEvals: BUDGET }), last: null, done: false };
  // keep earlier single runs of other methods on the chart for comparison (max 4 curves)
  curves = [...curves.filter((c) => c.id !== m.id).slice(-3), { id: m.id, history: [] }];
  const cur = curves[curves.length - 1];
  $('#run').textContent = '■ Stop'; $('#cmptable').innerHTML = '';
  $('#runinfo').innerHTML = `<b>${m.name}</b> · seed ${seed} · budget ${BUDGET.toLocaleString()} evaluations`;
  drive([job], () => { if (job.last) { cur.history = job.last.history; x = [...job.last.best.x]; render(); drawConv(); } }, stopAll);
};
$('#cmp').onclick = () => {
  if (running) { stopAll(); return; }
  const seed = (Math.random() * 1e9) | 0;
  const jobs = METHODS.map((m) => ({ m, gen: m.run(P, { seed, maxEvals: CMP_BUDGET }), last: null, done: false }));
  curves = jobs.map((j) => ({ id: j.m.id, history: [] }));
  $('#cmp').textContent = '■ Stop'; $('#run').textContent = '▶ Optimise';
  $('#runinfo').innerHTML = `All ${jobs.length} methods · same seed ${seed} · ${CMP_BUDGET.toLocaleString()} evaluations each`;
  const table = () => {
    const rows = jobs.filter((j) => j.last).map((j) => ({ j, b: j.last.best })).sort((a, b) => (a.b.cv <= 0) !== (b.b.cv <= 0) ? (a.b.cv <= 0 ? -1 : 1) : a.b.cv > 0 ? a.b.cv - b.b.cv : a.b.f - b.b.f);
    $('#cmptable').innerHTML = `<table class="data mini"><thead><tr><th>#</th><th>Method</th><th class="num">best f</th><th class="num">evals</th></tr></thead><tbody>${rows.map(({ j, b }, k) => `<tr><td>${k + 1}</td><td><i class="dot" style="background:${j.m.color}"></i>${j.m.short}</td><td class="num">${b.cv > 0 ? `<span style="color:var(--bad)">CV ${fmt(b.cv, 2)}</span>` : fmt(b.f, 7)}</td><td class="num">${j.last.evals.toLocaleString()}</td></tr>`).join('')}</tbody></table>`;
    return rows;
  };
  drive(jobs, () => {
    jobs.forEach((j, k) => { if (j.last) curves[k].history = j.last.history; });
    const rows = table();
    if (rows.length) { x = [...rows[0].b.x]; render(); }
    drawConv();
  }, stopAll);
};
$('#best').onclick = () => { stopAll(); x = [...refX]; render(); };
$('#rand').onclick = () => { stopAll(); x = P.lower.map((l, i) => l + Math.random() * (P.upper[i] - l)); render(); };

// ------------------------------------------------------------ landscape slice (2-D heat map)
const hm = $('#heat'), si = $('#heat-i'), sj = $('#heat-j');
let heat = null;
if (hm) {
  const opts = P.vars.map(([s, n], i) => `<option value="${i}">${s.replace(/[\\{}]/g, '')} — ${n}</option>`).join('');
  si.innerHTML = opts; sj.innerHTML = opts;
  const pair = { weldedbeam: [0, 1], pressurevessel: [2, 3], himmelblau: [2, 4], ik6dof: [1, 2], fmsynth: [0, 1] }[id] || [0, 1];
  si.value = pair[0]; sj.value = pair[1];
  const draw = () => {
    const i = +si.value, j = +sj.value, n = 110;
    const { g, w, h } = setupCanvas(hm);
    const vals = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const y = [...x];
      y[i] = P.lower[i] + ((a + 0.5) / n) * (P.upper[i] - P.lower[i]);
      y[j] = P.lower[j] + (1 - (b + 0.5) / n) * (P.upper[j] - P.lower[j]);
      const r = evaluate(P, y); vals.push(r);
    }
    const fs = vals.map((r) => r.f).filter(Number.isFinite).sort((p, q) => p - q);
    const lo = fs[0], hi = fs[Math.floor(fs.length * 0.98)];
    const sc = (f) => Math.log1p(Math.max(0, f - lo)) / Math.log1p(Math.max(1e-12, hi - lo));
    const img = g.createImageData(n, n);
    vals.forEach((r, k) => {
      const t = Math.min(1, Math.max(0, sc(r.f)));
      const c = cmap(t), dark = r.cv > 0 ? 0.32 : 1;
      const stripe = r.cv > 0 && ((k % n) + Math.floor(k / n)) % 6 < 2 ? 0.75 : 1;
      img.data.set([c[0] * dark * stripe, c[1] * dark * stripe, c[2] * dark * stripe, 255], k * 4);
    });
    const off = new OffscreenCanvas(n, n); off.getContext('2d').putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, w, h);
    heat = { i, j, w, h };
    drawMarker();
  };
  const cmap = (t) => { const s = [[15, 41, 115], [0, 140, 191], [89, 204, 115], [250, 212, 64], [242, 77, 51]]; const u = t * 4, k = Math.min(3, Math.floor(u)), f = u - k; return s[k].map((v, q) => v + (s[k + 1][q] - v) * f); };
  si.onchange = sj.onchange = draw;
  $('#heat-redraw').onclick = draw;
  hm.onclick = (e) => {
    const r = hm.getBoundingClientRect(), i = +si.value, j = +sj.value;
    x[i] = P.lower[i] + ((e.clientX - r.left) / r.width) * (P.upper[i] - P.lower[i]);
    x[j] = P.lower[j] + (1 - (e.clientY - r.top) / r.height) * (P.upper[j] - P.lower[j]);
    render();
  };
  heat = { draw };
  setTimeout(draw, 50);
}
let markerCanvas = null;
function drawMarker() {
  if (!hm || !heat?.w) return;
  if (!markerCanvas) { markerCanvas = document.createElement('canvas'); markerCanvas.className = 'ov'; hm.parentElement.append(markerCanvas); }
  const { g, w, h } = setupCanvas(markerCanvas);
  const { i, j } = heat;
  const px = ((x[i] - P.lower[i]) / (P.upper[i] - P.lower[i])) * w, py = (1 - (x[j] - P.lower[j]) / (P.upper[j] - P.lower[j])) * h;
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 7, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, h); g.moveTo(0, py); g.lineTo(w, py); g.stroke();
  if (P.best.x) { const bx = ((P.best.x[i] - P.lower[i]) / (P.upper[i] - P.lower[i])) * w, by = (1 - (P.best.x[j] - P.lower[j]) / (P.upper[j] - P.lower[j])) * h; g.fillStyle = '#f0a640'; g.beginPath(); g.moveTo(bx, by - 8); g.lineTo(bx + 7, by + 5); g.lineTo(bx - 7, by + 5); g.closePath(); g.fill(); }
}

// ------------------------------------------------------------ reference statistics
if (R && $('#res-box')) {
  const feas = R.runs.filter((r) => r.cv <= 0).map((r) => r.f);
  boxPlot($('#res-box'), feas, { label: `final f over ${R.runs.length} seeded runs`, ref: P.best.f ?? null });
  // median and inter-quartile band on a common evaluation grid
  const grid = R.runs[0].history.map((h) => h[0]);
  const at = (run, e) => { let v = null; for (const h of run.history) { if (h[0] <= e && h[2] <= 0) v = h[1]; } return v; };
  const band = [], med = [];
  const floorRef = ref !== null ? Math.min(ref, ...R.runs.filter((r) => r.cv <= 0).map((r) => r.f)) : null;
  const tr = (v) => (ref !== null ? Math.max(v - floorRef, 1e-16) : v);
  grid.forEach((e) => {
    const vs = R.runs.map((r) => at(r, e)).filter((v) => v !== null).map(tr);
    if (vs.length < R.runs.length / 2) return;
    const d = describe(vs); band.push([e, d.q1, d.q3]); med.push([e, d.median]);
  });
  lineChart($('#res-conv'), [{ points: med, color: '#56c8dc', width: 2, band }], { logY: ref !== null, xLabel: 'function evaluations', yLabel: ref !== null ? '|f − f*| (median, IQR)' : 'f (median, IQR)' });
  const d = feas.length ? describe(feas) : null;
  const succ = ref !== null ? R.runs.filter((r) => r.cv <= 0 && relError(r.f, ref) <= 1e-4).length : null;
  $('#res-table').innerHTML = `<table class="data"><thead><tr><th>Statistic</th><th class="num">Value</th></tr></thead><tbody>
    ${d ? `<tr><td>Best</td><td class="num">${fmt(d.min, 10)}</td></tr><tr><td>Median</td><td class="num">${fmt(d.median, 10)}</td></tr><tr><td>Mean ± s.d.</td><td class="num">${fmt(d.mean, 8)} ± ${fmt(d.std, 3)}</td></tr><tr><td>Worst</td><td class="num">${fmt(d.max, 10)}</td></tr>` : ''}
    <tr><td>Feasible runs</td><td class="num">${feas.length} / ${R.runs.length}</td></tr>
    ${succ !== null ? `<tr><td>Runs within 10⁻⁴ relative error of f*</td><td class="num">${succ} / ${R.runs.length}</td></tr>` : ''}
    <tr><td>Budget per run</td><td class="num">${R.maxEvals.toLocaleString()} evaluations</td></tr></tbody></table>`;
  if (!P.best.f && bestRun) $('#res-note') && ($('#res-note').innerHTML = `No proven optimum exists for this instance; the best atlas run (seed ${bestRun.seed}) reached <b>${fmt(bestRun.f, 8)}</b> and is loaded as the default design above.`);
}

render();
window.addEventListener('resize', () => heat?.draw && heat.draw());
