// Static site generator for the atlas. No dependencies beyond Node ≥ 18.
// Usage: node scripts/build.mjs           (writes HTML into the repository root)
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { PROBLEMS } from '../assets/js/engine/problems.js';
import { describe, relError } from '../assets/js/engine/stats.js';
import STRUCT from '../content/articles-structural.mjs';
import OTHER from '../content/articles-other.mjs';
import BATCH1 from '../content/articles-batch1.mjs';
import BATCH2 from '../content/articles-batch2.mjs';
import BATCH3 from '../content/articles-batch3.mjs';
import BATCH4 from '../content/articles-batch4.mjs';
import BATCH5 from '../content/articles-batch5.mjs';
import BATCH6 from '../content/articles-batch6.mjs';
import BATCH7 from '../content/articles-batch7.mjs';
import BATCH8 from '../content/articles-batch8.mjs';
import BATCH9 from '../content/articles-batch9.mjs';
import BATCH10 from '../content/articles-batch10.mjs';
import { REFS } from '../content/refs.mjs';
import { CATALOG } from '../content/catalog.mjs';
import { GLOSSARY } from '../content/glossary.mjs';

const ROOT = new URL('..', import.meta.url);
const ART = { ...STRUCT, ...OTHER, ...BATCH1, ...BATCH2, ...BATCH3, ...BATCH4, ...BATCH5, ...BATCH6, ...BATCH7, ...BATCH8, ...BATCH9, ...BATCH10 };
const ORDER = ['weldedbeam', 'pressurevessel', 'springdesign', 'threebartruss', 'speedreducer', 'geartrain', 'cantileverbeam', 'truss10', 'himmelblau', 'eld3', 'lennardjones', 'fmsynth', 'polyphase', 'antennaula', 'ik6dof',
  // v1.1 — batch 1
  'heatexchanger', 'tubularcolumn', 'ibeam', 'haverly', 'carsideimpact', 'truss25',
  // v1.2 — batch 2
  'gascycle', 'reactornetwork', 'truss17', 'truss72',
  // v1.4 — batch 3
  'discclutch', 'corrugatedbulkhead', 'rollingbearing', 'eld13',
  // v1.5 — batch 4
  'tersoffb', 'tersoffc', 'rcbeam',
  // v1.6 — batch 5: BoCoDe engineering problems
  'helicalspring', 'steppedcantilever10', 'speedreducer9', 'sellar', 'satellitedesign', 'borehole', 'wingweight', 'columnbuckling',
  // v1.7 — batch 6: BoCoDe engineering problems, part 2
  'allison', 'eulerbeam', 'eulerbeammixed', 'miniaerowing', 'car', 'pearl', 'truss25d', 'truss72d4', 'truss72d1',
  // v1.8 — batch 7: BoCoDe engineering problems, part 3
  'qpowermodel', 'reactivitymodel', 'portfolioport2', 'thinnedarray', 'truss120d', 'truss200d',
  // v1.9 — batch 8: CEC 2020 RC22–RC27, RC30 and the piston lever
  'planetarygear', 'stepconepulley', 'robotgripper', 'hydrostaticbearing', 'fourstagegearbox', 'truss10freq', 'springcec30', 'pistonlever',
  // v1.10 — batch 9: CEC 2020 process problems RC01–RC03, RC06–RC14, RC16 and topology RC33
  'hen1', 'hen2', 'alkylation', 'blendpool', 'nonsharpsep', 'processsynth1', 'processsynth2', 'flowsheet', 'tworeactor', 'processsynth7', 'processdesign', 'batchplant', 'refrigeration', 'topology',
  // v1.11 — batch 10: water distribution design (Wang et al. 2015, MOEA Framework RealWorldBenchmarks)
  'wdstrn', 'wdstln', 'wdsbak', 'wdsnyt', 'wdsbla', 'wdshan', 'wdsgoy', 'wdsfos', 'wdspes'];
const RES = JSON.parse(readFileSync(new URL('data/results.json', ROOT), 'utf8'));
const SITE = { title: 'Real-World Optimization Benchmark Atlas', short: 'Benchmark Atlas', repo: 'https://github.com/OWNER/optimization-benchmark-atlas', version: '1.11.0' };
const year = 2026;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const num = (v, p = 6) => (v === null || v === undefined ? '—' : Math.abs(v) > 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(p - 1) : String(Number(v.toPrecision(p))));
const write = (path, html) => { const u = new URL(path, ROOT); mkdirSync(new URL('.', u), { recursive: true }); writeFileSync(u, html); };
const thumb = (id) => (existsSync(new URL(`assets/img/thumbs/${id}.jpg`, ROOT)) ? `assets/img/thumbs/${id}.jpg` : null);

const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0a640"/><stop offset="1" stop-color="#56c8dc"/></linearGradient></defs><circle cx="16" cy="16" r="14.5" fill="none" stroke="url(#lg)" stroke-width="1.6"/><path d="M5 22 Q11 6 16 15 T27 10" fill="none" stroke="#e9eef3" stroke-width="1.6"/><circle cx="16.3" cy="15.4" r="2.6" fill="#f0a640"/><path d="M4 16h24M16 4v24" stroke="#56c8dc" stroke-opacity=".35" stroke-width=".8"/></svg>`;
const NAV = [['index.html', 'Atlas'], ['problems/index.html', 'Problems'], ['methodology.html', 'Methodology'], ['suites.html', 'Suites'], ['glossary.html', 'Glossary'], ['references.html', 'References'], ['about.html', 'About']];

function page({ path, title, description, body, depth = 0, current = '', scripts = '', bodyAttr = '' }) {
  const b = depth ? '../'.repeat(depth) : './';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}${title === SITE.title ? '' : ' · ' + SITE.short}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website">
<meta name="theme-color" content="#0a0e13">
<link rel="icon" href="${b}assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${b}assets/vendor/katex/katex.min.css">
<link rel="stylesheet" href="${b}assets/css/atlas.css">
<script type="importmap">{"imports":{"three":"${b}assets/vendor/three/three.module.min.js","three/addons/":"${b}assets/vendor/three/addons/"}}</script>
<script defer src="${b}assets/vendor/katex/katex.min.js"></script>
<script defer src="${b}assets/vendor/katex/contrib/auto-render.min.js"></script>
<script defer src="${b}assets/js/site.js" data-base="${b}"></script>
</head>
<body ${bodyAttr}>
<a href="#main" class="sr-only" style="position:absolute;left:-9999px">Skip to content</a>
<header class="topbar"><div class="in">
  <a class="brand" href="${b}index.html">${LOGO}<span>${SITE.short}<small>real-world optimisation</small></span></a>
  <nav class="nav" id="nav">${NAV.map(([h, t]) => `<a href="${b}${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
  <div class="search"><input id="q" type="search" placeholder="Search problems, terms…" aria-label="Search"><div class="results" id="qr"></div></div>
  <button class="menu-btn" id="menu" aria-label="Menu">☰</button>
</div></header>
<main id="main">
${body}
</main>
<footer class="site"><div class="wrap">
  <div><b style="color:var(--ink)">${SITE.title}</b><br>v${SITE.version} · ${year} · Center of Real Time Computer Systems<br>Content CC BY 4.0 · Code MIT</div>
  <div>Every number on this site is computed by the open engine in <code>assets/js/engine</code><br>and regression-tested in continuous integration.</div>
  <div><a href="${b}about.html#cite">How to cite</a> · <a href="${b}methodology.html">Protocol</a> · <a href="${b}references.html">Bibliography</a></div>
</div></footer>
${scripts}
</body></html>`;
}

// ---------------------------------------------------------------- citations
function cite(html, order) {
  return html.replace(/\[(@[\w]+(?:;\s*@[\w]+)*)\]/g, (_, keys) => {
    const ks = keys.split(';').map((k) => k.trim().slice(1));
    const ns = ks.map((k) => { if (!REFS[k]) throw new Error('Unknown ref ' + k); if (!order.includes(k)) order.push(k); return order.indexOf(k) + 1; });
    return `<sup class="cite">[${ks.map((k, i) => `<a href="#ref-${k}">${ns[i]}</a>`).join(', ')}]</sup>`;
  });
}
const refList = (order) => `<ol class="refs">${order.map((k) => `<li id="ref-${k}">${REFS[k]}</li>`).join('')}</ol>`;

// ---------------------------------------------------------------- problem articles
function fill(html, id) {
  const s = RES.problems[id].summary;
  return html.replace(/\{\{ref\.(\w+)\}\}/g, (_, k) => num(s[k], 6)).replace(/\{\{cheb\.sll\}\}/g, num(RES.chebyshev.sll, 4));
}
function problemPage(id, idx) {
  const p = PROBLEMS[id], a = ART[id], R = RES.problems[id];
  const order = [];
  const T = (h) => cite(fill(h || '', id), order);
  const nG = p.constraintNames.length;
  const nDisc = Object.keys(p.discrete || {}).length + Object.keys(p.choices || {}).length;
  const types = nDisc ? (nDisc === p.dim ? 'integer' : 'mixed discrete–continuous') : 'continuous';
  const feas = R.runs.filter((r) => r.cv <= 0);
  const bestRun = [...feas].sort((x, y) => x.f - y.f)[0];
  const fstar = p.best.f;
  const varRows = p.vars.map(([s, n, u], i) => `<tr><td>\\(${s}\\)</td><td>${n}</td><td>${u}</td><td class="num">[${num(p.lower[i], 4)}, ${num(p.upper[i], 4)}]</td><td>${p.discrete?.[i] ? (p.discrete[i] === 1 ? 'integer' : `step ${p.discrete[i]}`) : p.choices?.[i] ? `{${p.choices[i].join(', ')}}` : 'continuous'}</td><td class="num">${p.best.x ? num(p.best.x[i], 7) : bestRun ? num(bestRun.x[i], 6) : '—'}</td></tr>`);
  const varTable = p.dim <= 20 ? `<div class="tablewrap"><table class="data"><thead><tr><th>Symbol</th><th>Meaning</th><th>Unit</th><th class="num">Bounds</th><th>Type</th><th class="num">${p.best.x ? 'Best known' : 'Best atlas run'}</th></tr></thead><tbody>${varRows.join('')}</tbody></table></div>`
    : `<p>The ${p.dim} variables are the Cartesian coordinates \\((x_k, y_k, z_k)\\) of the 13 atoms, each bounded to \\([-2, 2]\\) in units of \\(\\sigma\\). The Mackay icosahedron is available from the <em>Best known</em> button.</p>`;
  const prev = ORDER[(idx + ORDER.length - 1) % ORDER.length], next = ORDER[(idx + 1) % ORDER.length];
  const known = (a.known || []).map(([src, f, x]) => `<tr><td>${src}</td><td class="num">${f}</td><td class="num" style="white-space:normal">${x}</td></tr>`).join('');
  const sections = [
    ['overview', 'Engineering context', T(a.context)],
    ['formulation', 'Mathematical formulation', `<div class="eq">${T(a.formulation)}</div>${a.table ? T(a.table) : ''}<h3>Design variables</h3>${varTable}`],
    ['constraints', nG ? 'Constraints at the optimum' : 'Structure of the problem', T(a.constraints)],
    ['landscape', 'Why it is hard', `${T(a.hard)}<figure><div class="frame heatwrap"><div class="heatbox"><canvas id="heat" aria-label="Objective landscape slice"></canvas></div><div class="ctl"><label>Horizontal axis<select id="heat-i"></select></label><label>Vertical axis<select id="heat-j"></select></label><button class="btn" id="heat-redraw">Redraw at current design</button><p class="gap" style="margin-top:14px">Colour: objective (log-scaled, blue = low). Darkened, striped cells are infeasible. White ring: current design; amber triangle: best known. Click to move the design.</p></div></div><figcaption><b>Figure ${idx + 1}.2.</b> Two-dimensional slice of the objective through the current design. All other variables are held at their values in the lab panel.</figcaption></figure>`],
    ['results', 'Reference results', `<p>Every problem in the atlas is solved by the same reference algorithm, DE/rand/1/bin with Deb's feasibility rules, using ${RES.protocol.runs} independent seeds (${RES.protocol.seeds}) and a budget of ${R.maxEvals.toLocaleString('en-US')} evaluations. The protocol is described in <a href="../methodology.html">Methodology</a>. These runs are not tuned and are not meant as a competitive result: they are a fixed, reproducible baseline that continuous integration re-checks whenever the engine changes.</p>
      <figure><div class="frame plots"><canvas id="res-conv"></canvas><canvas id="res-box"></canvas></div><figcaption><b>Figure ${idx + 1}.3.</b> Left: median ${fstar !== null ? 'error to the best known value' : 'objective'} against evaluations, with the inter-quartile band. Right: distribution of final feasible values${fstar !== null ? '; the dashed line marks the best known value' : ''}.</figcaption></figure>
      <div id="res-table"></div><p class="note cyan" id="res-note">${fstar !== null ? `Best known value \\(f^\\star = ${num(fstar, 10)}\\). Source: ${p.best.source}.` : ''}</p>`],
    ['solutions', 'Best known solutions', `<div class="tablewrap"><table class="data"><thead><tr><th>Source</th><th class="num">f</th><th class="num">x</th></tr></thead><tbody>
      ${fstar !== null ? `<tr><td>${p.best.source}</td><td class="num">${num(fstar, 10)}</td><td class="num" style="white-space:normal">${p.best.x && p.dim <= 20 ? '(' + p.best.x.map((v) => num(v, 7)).join(', ') + ')' : p.best.x ? 'icosahedral coordinates (see lab)' : '—'}</td></tr>` : ''}
      ${known}
      <tr><td>Atlas reference DE, best of ${RES.protocol.runs} (seed ${bestRun?.seed})</td><td class="num">${bestRun ? num(bestRun.f, 10) : '—'}</td><td class="num" style="white-space:normal">${bestRun && p.dim <= 20 ? '(' + bestRun.x.map((v) => num(v, 6)).join(', ') + ')' : '—'}</td></tr></tbody></table></div>
      <p>All values in this table were <strong>re-evaluated with the atlas engine</strong>, not copied. Where a published design vector, when re-evaluated, gives a value different from the one printed in its source, the computed value is shown.</p>`],
    ['variants', 'Variants and pitfalls', T(a.variants)],
    ['implementation', 'Implementation', `<p>The reference implementation is a pure function in <a href="${SITE.repo}/blob/main/assets/js/engine/problems.js"><code>assets/js/engine/problems.js</code></a>. It returns the objective, the inequality vector \\(\\mathbf g\\) (feasible when \\(\\mathbf g \\le 0\\)) and the auxiliary physical quantities used by the visualisation:</p>
<pre class="eq" style="font:13.5px/1.55 var(--mono)">import { PROBLEMS, evaluate } from './assets/js/engine/problems.js';
const p = PROBLEMS['${id}'];
const r = evaluate(p, ${p.best.x && p.dim <= 7 ? '[' + p.best.x.map((v) => num(v, 6)).join(', ') + ']' : 'x'});
// r.f, r.g, r.cv (total violation), r.aux</pre>`],
    ['references', 'References', ''],
  ];
  (a.refs || []).forEach((k) => { if (!order.includes(k)) order.push(k); });
  const html = sections.map(([sid, t, h], k) => `<section id="${sid}"><h2><span class="n">${String(k + 1).padStart(2, '0')}</span>${t}</h2>${h}</section>`).join('\n');
  const body = `
<div class="wrap" style="padding-top:34px">
  <div class="kicker">${p.category} · Problem ${String(idx + 1).padStart(2, '0')} of ${ORDER.length}</div>
  <h1>${p.name}</h1>
  <p class="lede">${a.tagline}</p>
  <div class="chips"><span class="chip"><b>${p.dim}</b> variables</span><span class="chip"><b>${nG}</b> inequality constraints</span>${p.equalityNames ? `<span class="chip"><b>${p.equalityNames.length}</b> equality constraints</span>` : ''}<span class="chip">${types}</span>${fstar !== null ? `<span class="chip accent">f* = ${num(fstar, 8)}</span>` : '<span class="chip">optimum unknown</span>'}<span class="chip">id <b>${id}</b></span></div>
  <div class="lab" id="lab" aria-label="Interactive 3-D lab"></div>
  <p class="gap" style="margin-top:10px">Drag to orbit · scroll to zoom · right-drag to pan. Sliders change the design; choose one of eight optimisers and press <b>Optimise</b>, or <b>Compare all</b> to race them on the same seed and budget.</p>
</div>
<div class="layout wrap">
  <nav class="toc" aria-label="Contents">${sections.map(([sid, t]) => `<a href="#${sid}">${t}</a>`).join('')}</nav>
  <article class="article">${html.replace('<h2><span class="n">09</span>References</h2>', '<h2><span class="n">09</span>References</h2>' + refList(order))}
  <p style="margin-top:50px;display:flex;justify-content:space-between;font:15px var(--sans)"><a href="${prev}.html">← ${PROBLEMS[prev].name}</a><a href="${next}.html">${PROBLEMS[next].name} →</a></p></article>
</div>`;
  return page({ path: `problems/${id}.html`, title: p.name, description: a.tagline, body, depth: 1, current: 'problems/index.html', bodyAttr: `data-problem="${id}"`, scripts: `<script type="module" src="../assets/js/ui/problem-page.js"></script>` });
}

// ---------------------------------------------------------------- cards & catalog
const card = (id, depth) => {
  const p = PROBLEMS[id], a = ART[id], b = depth ? '../'.repeat(depth) : '';
  const t = thumb(id);
  return `<a class="card" href="${b}problems/${id}.html">${t ? `<img class="thumb" src="${b}${t}" alt="3-D model: ${esc(p.name)}" loading="lazy">` : '<span class="thumb"></span>'}<div class="body"><div class="kicker" style="font-size:11px">${p.category}</div><h3>${p.name}</h3><p>${a.tagline}</p><div class="meta"><span>D = ${p.dim}</span><span>m = ${p.constraintNames.length}</span><span>${p.best.f !== null ? 'f* known' : 'open'}</span></div></div></a>`;
};

function catalogPage() {
  const domains = [...new Set(CATALOG.map((c) => c.domain))];
  const rows = CATALOG.map((c) => `<tr data-domain="${c.domain}"><td>${c.article ? `<a href="${c.id}.html"><b>${c.name}</b></a>` : `<b>${c.name}</b>`}<br><span class="gap">${c.blurb}</span></td><td><code>${c.id}</code></td><td>${c.domain}</td><td>${c.suite}</td><td class="num">${c.dim}</td><td class="num">${c.cons}</td><td>${c.article ? '<span class="badge art">article</span>' : '<span class="badge plan">catalogued</span>'}</td></tr>`).join('');
  const body = `<div class="wrap" style="padding-top:40px"><div class="kicker">Catalogue</div><h1>Problems</h1>
  <p class="lede">${ORDER.length} problems have full illustrated articles with an interactive 3-D lab. A further ${CATALOG.length - ORDER.length} real-world problems from the major suites are catalogued and scheduled for future releases.</p>
  <h2 style="margin-top:40px">Illustrated articles</h2><div class="grid">${ORDER.map((id) => card(id, 1)).join('')}</div>
  <h2>Full catalogue</h2><div class="filters" id="filters"><button class="on" data-d="">All</button>${domains.map((d) => `<button data-d="${d}">${d}</button>`).join('')}</div>
  <div class="tablewrap"><table class="data" id="cat"><thead><tr><th>Problem</th><th>id</th><th>Domain</th><th>Suites</th><th class="num">D</th><th class="num">m</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="gap">D = number of decision variables, m = number of constraints in the most common formulation; "—" means the count depends on the instance. Suite membership follows ENOPPY, BoCoDe, CEC 2011, CEC 2020 and ESA GTOP documentation.</p></div>
  <script>document.querySelectorAll('#filters button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#filters button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('#cat tbody tr').forEach(r=>r.style.display=!b.dataset.d||r.dataset.domain===b.dataset.d?'':'none')})</script>`;
  return page({ path: 'problems/index.html', title: 'Problems', description: 'Catalogue of real-world benchmark optimisation problems.', body, depth: 1, current: 'problems/index.html' });
}

// ---------------------------------------------------------------- home
function home() {
  const solved = ORDER.filter((id) => PROBLEMS[id].best.f !== null).length;
  const totalRuns = ORDER.length * RES.protocol.runs;
  const body = `
<section class="wrap hero">
  <div class="copy">
    <div class="kicker">Open atlas · v${SITE.version}</div>
    <h1>Real-world optimisation problems, rebuilt to be seen.</h1>
    <p class="lede">The engineering problems used to test optimisation algorithms (welded beams, pressure vessels, trusses, gearboxes, power dispatch, radar codes, robot arms) with their physics explained, their formulations verified, and every design shown in an interactive 3-D model you can optimise in the browser.</p>
    <div class="actions" style="margin-top:26px"><a class="btn primary" href="problems/index.html">Explore the problems →</a><a class="btn" href="methodology.html">Read the protocol</a></div>
    <div class="stats"><div><b>${ORDER.length}</b><span>illustrated problem articles</span></div><div><b>${CATALOG.length}</b><span>problems catalogued</span></div><div><b>${totalRuns}</b><span>seeded reference runs</span></div><div><b>${solved}</b><span>re-verified best-known values</span></div></div>
  </div>
  <div class="stage" id="hero3d" aria-label="Animated compound gear train"></div>
</section>
<section class="wrap"><div class="kicker">Featured</div><h2 style="margin-top:8px">${ORDER.length} problems, each with a working model</h2>
<p class="lede" style="font-size:18px">Every article combines engineering context, a typeset formulation, a live constraint dashboard, a landscape slice and reproducible reference statistics.</p>
<div class="grid" style="margin-top:26px">${ORDER.map((id) => card(id, 0)).join('')}</div></section>
<section class="narrow article" style="margin-top:40px"><h2>What makes this atlas different</h2>
<p><strong>Verified, not copied.</strong> Benchmark papers often reproduce formulations with typos, inconsistent bounds or optima that, when re-evaluated, are infeasible. Every best-known design quoted here has been re-evaluated by the atlas engine; the unit tests check that each reproduces its published value, and CI fails if one stops doing so.</p>
<p><strong>Physics first.</strong> The 3-D models are not decorations. Beam deflection follows the problem's own formula, truss displacements come from the finite-element solve, gears turn at the speeds their tooth counts imply, and the antenna pattern is the true array factor. If you move a slider, you see what the constraint means.</p>
<p><strong>One protocol everywhere.</strong> All problems use the same conventions (\\(\\min f\\) subject to \\(g_i \\le 0\\)), the same constraint-handling rules and the same seeded reference algorithm, so results across problems can be compared and audited. See <a href="methodology.html">Methodology</a>.</p>
<p><strong>Fully static and self-contained.</strong> Three.js and KaTeX are bundled in the repository. The site runs from GitHub Pages with no build step, no trackers and no external requests.</p></section>`;
  return page({ path: 'index.html', title: SITE.title, description: 'An interactive, scientifically rigorous atlas of real-world benchmark optimisation problems with 3-D simulations.', body, current: 'index.html', scripts: `<script type="module" src="assets/js/ui/hero.js"></script>` });
}

// ---------------------------------------------------------------- methodology
function methodology() {
  const order = [];
  const rows = ORDER.map((id) => {
    const p = PROBLEMS[id], R = RES.problems[id], s = R.summary;
    const ref = p.best.f;
    const succ = ref !== null ? R.runs.filter((r) => r.cv <= 0 && relError(r.f, ref) <= 1e-4).length : null;
    return `<tr><td><a href="problems/${id}.html">${p.name}</a></td><td class="num">${p.dim}</td><td class="num">${R.maxEvals.toLocaleString('en-US')}</td><td class="num">${ref !== null ? num(ref, 8) : '—'}</td><td class="num">${num(s.min, 8)}</td><td class="num">${num(s.median, 8)}</td><td class="num">${(s.feasibleRate * 100).toFixed(0)} %</td><td class="num">${succ !== null ? `${succ}/${R.runs.length}` : 'n/a'}</td></tr>`;
  }).join('');
  // success-rate bar chart (SVG, generated at build time)
  const bars = ORDER.map((id, k) => {
    const p = PROBLEMS[id], R = RES.problems[id];
    const rate = p.best.f !== null ? R.runs.filter((r) => r.cv <= 0 && relError(r.f, p.best.f) <= 1e-4).length / R.runs.length : null;
    const y = 18 + k * 26;
    return `<text x="0" y="${y + 13}" fill="#c3ced9" font-size="12.5">${esc(p.name.replace(/ \(.*\)/, ''))}</text><rect x="270" y="${y}" width="420" height="17" rx="3" fill="#18222d"/>${rate !== null ? `<rect x="270" y="${y}" width="${420 * rate}" height="17" rx="3" fill="${rate === 1 ? '#5fd394' : rate >= 0.5 ? '#f3c34f' : '#ff6f6f'}"/><text x="700" y="${y + 13}" fill="#e9eef3" font-size="12" font-family="monospace">${(rate * 100).toFixed(0)} %</text>` : `<text x="280" y="${y + 13}" fill="#8798a8" font-size="12">no proven optimum: see article</text>`}`;
  }).join('');
  const svg = `<svg viewBox="0 0 760 ${30 + ORDER.length * 26}" role="img" aria-label="Success rate per problem" style="width:100%;font-family:system-ui">${bars}</svg>`;
  const body = `<div class="layout wrap"><nav class="toc"><a href="#conventions">Conventions</a><a href="#variables">Variables and bounds</a><a href="#constraints">Constraint handling</a><a href="#algorithm">Reference algorithm</a><a href="#methods">Interactive methods</a><a href="#protocol">Experimental protocol</a><a href="#statistics">Statistics</a><a href="#summary">Atlas-wide results</a><a href="#reproducibility">Reproducibility</a><a href="#refs">References</a></nav>
<article class="article" style="padding-top:40px"><div class="kicker">Methodology</div><h1>Benchmarking protocol</h1><p class="lede">How the atlas defines problems, handles constraints, runs its reference algorithm and summarises results. Each rule is implemented in the open engine and checked by unit tests.</p>
<section id="conventions"><h2><span class="n">01</span>Problem conventions</h2><p>Every problem is stated as</p><div class="eq">$$\\min_{\\mathbf x \\in [\\mathbf l, \\mathbf u]} f(\\mathbf x)\\quad\\text{s.t.}\\quad g_i(\\mathbf x) \\le 0,\\ i = 1..m;\\qquad |h_j(\\mathbf x)| \\le \\varepsilon,\\ j = 1..p$$
$$\\mathrm{CV}(\\mathbf x) = \\sum_{i=1}^{m}\\max\\{0, g_i(\\mathbf x)\\} + \\sum_{j=1}^{p}\\max\\{0, |h_j(\\mathbf x)| - \\varepsilon\\},\\qquad \\varepsilon = 10^{-4}$$</div>
<p>A point is <strong>feasible</strong> if and only if \\(\\mathrm{CV}(\\mathbf x) = 0\\); optimisers and statistics use this strict definition. Published designs are printed with a limited number of digits and often violate an active constraint by 10⁻⁸ to 10⁻⁷ after rounding. They are labelled <em>feasible ≤ 10⁻⁶</em> when every scaled constraint satisfies \\(g_i/s_i \\le 10^{-6}\\). This reporting tolerance is never used to rank or select solutions. Maximisation problems are negated. Where a problem has an equality that can be eliminated exactly, such as the power balance in economic dispatch, it is eliminated, and the article says so. Constraints are kept in the form and scaling of the source publication, so that published designs can be re-evaluated without conversion. For display only, the lab shows the utilisation \\(1 + g_i/s_i\\) with a characteristic scale \\(s_i\\).</p></section>
<section id="variables"><h2><span class="n">02</span>Variables and bounds</h2><p>Integer and discrete variables are handled by <em>snapping</em>: before every evaluation, each such coordinate is clipped to its bounds and rounded to its grid (for example \\(T_s \\in 0.0625\\,\\mathbb Z\\)). The optimiser therefore works in continuous coordinates, but every evaluated and reported design is admissible. Continuous coordinates outside the box are repaired by bounce-back: a coordinate \\(v < l\\) is replaced by \\(l + r(x - l)\\), with \\(r \\sim U(0,1)\\) and \\(x\\) the parent's coordinate, and symmetrically at the upper bound.</p></section>
<section id="constraints"><h2><span class="n">03</span>Constraint handling</h2><p>Selection uses Deb's feasibility rules [@deb2000], a parameter-free tournament that needs no penalty coefficient:</p><ol><li>a feasible solution is preferred to an infeasible one;</li><li>between two feasible solutions, the one with the lower \\(f\\) is preferred;</li><li>between two infeasible solutions, the one with the lower \\(\\mathrm{CV}\\) is preferred.</li></ol><p>The rules are invariant to the scale of \\(f\\), which matters for problems such as the spring, where \\(f \\approx 10^{-2}\\) while some constraint terms are of order \\(10^4\\). See Mezura-Montes and Coello Coello [@mezura2011] for a survey of alternatives.</p></section>
<section id="algorithm"><h2><span class="n">04</span>Reference algorithm</h2><p>The atlas baseline is classic differential evolution, DE/rand/1/bin [@storn1997]. For each target \\(\\mathbf x_i\\), three distinct indices \\(r_1, r_2, r_3 \\ne i\\) are drawn and a trial vector is formed:</p><div class="eq">$$u_{i,k} = \\begin{cases} x_{r_1,k} + F\\,(x_{r_2,k} - x_{r_3,k}) & \\text{if } \\mathrm{rand}_k < \\mathrm{CR} \\text{ or } k = k_{\\text{rand}}\\\\ x_{i,k} & \\text{otherwise}\\end{cases},\\qquad F = 0.6,\\ \\mathrm{CR} = 0.9$$</div><p>The population size is \\(N_P = \\max(20, 10\\min(D, 6))\\). The trial replaces its parent if it is preferred under the feasibility rules, or ties with it. The algorithm is deliberately untuned. Its purpose is to give a fixed, reproducible reference point, not a state-of-the-art result.</p></section>
<section id="methods"><h2><span class="n">05</span>Interactive methods</h2><p>The lab panel of every problem page offers eight optimisers. All use the same building blocks: seeded mulberry32 random streams, clipping to the box, and ranking by Deb's feasibility rules only, so none of them needs a penalty coefficient. <em>Compare all</em> runs every method with the same seed and the same evaluation budget, then ranks the results. The reference statistics on each problem page come from DE alone, using the protocol below; the other methods are for exploration and teaching, with default parameters and no tuning.</p>
<div class="tablewrap"><table class="data"><thead><tr><th>Method</th><th>Configuration in the atlas</th><th>Source</th></tr></thead><tbody>
<tr><td>Differential evolution (DE)</td><td>DE/rand/1/bin, F = 0.6, CR = 0.9, N<sub>P</sub> = max(20, 10 min(D, 6))</td><td>[@storn1997]</td></tr>
<tr><td>SHADE</td><td>current-to-pbest/1 (p = 0.11) with external archive; success-history memories (H = 6) for F (Cauchy) and CR (normal); N<sub>P</sub> = min(100, max(30, 10D))</td><td>[@tanabe2013]</td></tr>
<tr><td>CMA-ES with IPOP restarts</td><td>(μ/μ<sub>w</sub>, λ) with default weights and learning rates; σ₀ = 0.3 in the normalised box; restart with doubled λ on stagnation or σ collapse</td><td>[@hansen2016; @auger2005]</td></tr>
<tr><td>Particle swarm (PSO)</td><td>40 particles, global best, constriction w = 0.7298, c₁ = c₂ = 1.49618, velocity clamp 20 % of the range</td><td>[@clerc2002]</td></tr>
<tr><td>Genetic algorithm (GA)</td><td>Binary tournament with feasibility rules, SBX (p<sub>c</sub> = 0.9, η<sub>c</sub> = 15), polynomial mutation (p<sub>m</sub> = 1/D, η<sub>m</sub> = 20), (μ + λ) survival, N = 60</td><td>[@deb2000; @deb1995]</td></tr>
<tr><td>Simulated annealing (SA)</td><td>Gaussian moves with step size steered to 30 % acceptance; separate temperatures for objective and violation; geometric cooling by 10⁻⁶ over the budget</td><td>[@kirkpatrick1983]</td></tr>
<tr><td>Nelder–Mead (NM)</td><td>Standard reflection, expansion, contraction and shrink coefficients (1, 2, ½, ½); vertices ordered by feasibility rules; restarts near the incumbent or at random</td><td>[@nelder1965]</td></tr>
<tr><td>Random search (RS)</td><td>Uniform sampling of the box: the baseline</td><td>—</td></tr></tbody></table></div>
<p>Two caveats apply to any comparison made in the browser. First, a single seed says little: rank methods only over many independent runs, using the statistics in section 07. Second, default parameters favour some methods over others on particular problems. For example, CMA-ES ranked only by feasibility rules has no gradient-like signal across an active constraint, so it often stops slightly inside the feasible region of problems such as the three-bar truss. That reflects the method's design, not a defect of the problem.</p></section>
<section id="protocol"><h2><span class="n">06</span>Experimental protocol</h2><ul><li><strong>Runs:</strong> ${RES.protocol.runs} independent runs per problem with seeds ${RES.protocol.seeds} (mulberry32 PRNG, bit-reproducible across JavaScript engines).</li><li><strong>Budget</strong> (function evaluations) by dimension \\(D\\): 5 000 for \\(D \\le 2\\); 20 000 for \\(D \\le 5\\); 50 000 for \\(D \\le 10\\); 100 000 for \\(D \\le 20\\); 150 000 otherwise.</li><li><strong>Recorded:</strong> best design, its \\(f\\) and \\(\\mathrm{CV}\\), and the best-so-far trajectory, thinned to 60 checkpoints.</li><li><strong>Success:</strong> a feasible final design within relative error \\(|f - f^\\star| / \\max(1, |f^\\star|) \\le 10^{-4}\\) of the best known value.</li></ul></section>
<section id="statistics"><h2><span class="n">07</span>Statistics</h2><p>Quantiles use linear interpolation between order statistics (Hyndman–Fan type 7 [@hyndman1996]), and standard deviations use the \\(n-1\\) denominator. When comparing two algorithms, the atlas recommends non-parametric tests [@derrac2011]. The engine implements the Wilcoxon rank-sum (Mann–Whitney) test with mid-ranks and tie correction:</p><div class="eq">$$U = R_1 - \\frac{n_1(n_1+1)}{2},\\qquad z = \\frac{U - n_1 n_2/2 \\mp \\tfrac12}{\\sqrt{\\frac{n_1 n_2}{12}\\left(N + 1 - \\frac{\\sum_k (t_k^3 - t_k)}{N(N-1)}\\right)}}$$</div><p>together with the Vargha–Delaney effect size \\(A_{12} = P(X > Y) + \\tfrac12 P(X = Y)\\) [@vargha2000]. A p-value alone says nothing about the size of an improvement, so always report the effect size alongside it. For budget-to-target analyses the engine computes the expected running time [@hansen2021]</p><div class="eq">$$\\mathrm{ERT} = \\frac{\\sum_{\\text{runs}} \\#\\text{evaluations to success or budget}}{\\#\\text{successful runs}},$$</div><p>and recommends performance profiles [@dolan2002] for multi-problem comparisons.</p></section>
<section id="summary"><h2><span class="n">08</span>Atlas-wide results</h2><figure><div class="frame">${svg}</div><figcaption><b>Figure M.1.</b> Fraction of the ${RES.protocol.runs} reference runs that reach the best known value within 10⁻⁴ relative error. Green: all runs; amber: at least half; red: fewer than half.</figcaption></figure>
<div class="tablewrap"><table class="data"><thead><tr><th>Problem</th><th class="num">D</th><th class="num">Budget</th><th class="num">f*</th><th class="num">Best</th><th class="num">Median</th><th class="num">Feasible</th><th class="num">Success</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>The pattern is informative. Classic engineering-design problems are solved reliably by an untuned DE once its constraint handling is sound. Rugged multimodal problems (valve-point dispatch, atomic clusters) and minimax problems (radar codes) separate algorithms, and these are where new methods should be evaluated.</p></section>
<section id="reproducibility"><h2><span class="n">09</span>Reproducibility and regression testing</h2><p>All reference results are generated by <code>node scripts/reference.mjs</code> and stored in <code>data/results.json</code>. Every push and pull request runs three GitHub Actions jobs:</p><ol><li><strong>Unit tests</strong> (<code>node --test</code>): the FEM solver against an analytic two-bar truss and global equilibrium; every best-known design against its published value; the icosahedral LJ<sub>13</sub> minimum to six decimals; Dolph–Chebyshev sidelobe equality; UR5 forward kinematics against independent geometric checks; the statistics module against values computed with R/SciPy conventions; and PRNG/DE determinism.</li><li><strong>Reference check</strong> (<code>node scripts/reference.mjs --check</code>): regenerates all ${ORDER.length * RES.protocol.runs} runs and fails if any stored result changes.</li><li><strong>Pages check</strong> (<code>npm run check:build</code>): rebuilds the site and fails if the committed HTML differs from what the content and results produce.</li></ol><p>A change to a formula, a constant or the optimiser therefore cannot silently alter published numbers. Either the change is reverted, or the results file is regenerated and the diff is reviewed in the pull request.</p></section>
<section id="refs"><h2><span class="n">10</span>References</h2>@@REFS@@</section></article></div>`;
  const b = cite(body, order).replace('@@REFS@@', refList(order));
  return page({ path: 'methodology.html', title: 'Methodology', description: 'Benchmarking protocol: conventions, constraint handling, reference algorithm, statistics and reproducibility.', body: b, current: 'methodology.html' });
}

// ---------------------------------------------------------------- suites
function suites() {
  const order = [];
  const enoppy = [['truss', 4, 'Static 10-, 17-, 25- and 72-bar sizing'], ['real_world_2011', 9, 'Radar, antennas, silicon clusters, reactor control, transmission pricing'], ['dispatch_2011', 3, 'Economic dispatch, daily generation and reservoir scheduling'], ['trajectory_2011', 2, 'Messenger Full and Cassini 2 interplanetary trajectories'], ['design_2020', 16, 'Process design, gearbox, structural topology, wind farm, inverters, cattle feed'], ['power_systems', 8, 'Phase balancing, generators, AC power flow, microgrids, environmental dispatch'], ['rwcmop_2021', 16, 'Train crash, process design, beam trade-offs and inverters'], ['fsm_cmo_2026', 14, 'Two-bar truss, disc brake, front rail, two reactors'], ['pv_2024', 3, 'Single-, double- and triple-diode models on five measured curves'], ['ihaoavoa_2022', 5, 'Cantilever beam, speed reducer, rolling bearing'], ['moeosma_2023', 8, 'Multi-objective spring, bulk carrier, batch plant'], ['pdo_2022', 12, 'Welded beam, pressure vessel, gear train'], ['rwco_2020', 24, 'Heat exchanger, planetary gear, robot gripper']];
  const bocode = [['Engineering (standalone)', 65, 'Allison, Borehole, car side impact, cantilever beam, compression spring, disc brake, gear train, heat exchanger, Mazda, pressure vessel, RE21–RE91, speed reducer, trusses (10 to 200 variables), welded beam, wing …'], ['CEC 2020 RW-Constrained', 57, 'The full CEC 2020 real-world constrained suite, 2 to 158 variables'], ['CRE (Tanabe–Ishibuchi)', 8, 'Constrained multi-objective real-world problems'], ['MODAct', 20, 'Electro-mechanical actuator design, 20 variables, 7–10 constraints'], ['EngiBench', 1, 'Power electronics (20 variables)'], ['MuJoCo control', 16, 'Ant, HalfCheetah, Hopper, Humanoid, Swimmer, Walker2D and policy-search variants'], ['Materials (PV-Lab)', 6, 'AgNP, AutoAM, CrossedBarrel, HOIP, P3HT, Perovskite']];
  const tbl = (rows, h) => `<div class="tablewrap"><table class="data"><thead><tr>${h.map((x, i) => `<th${i === 1 ? ' class="num"' : ''}>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td><code>${r[0]}</code></td><td class="num">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>`;
  const body = `<div class="narrow article" style="padding-top:40px"><div class="kicker">Context</div><h1>Benchmark suites</h1><p class="lede">Where the atlas problems come from, and how they map onto the suites used in the literature. Results are comparable only within one suite version: the same name can denote different bounds, constants or constraint sets.</p>
<h2>CEC 2011 real-world problems</h2><p>Das and Suganthan [@das2010] collected 22 problems (with sub-instances, 26 functions) from signal processing, chemistry, power systems and spacecraft trajectory design for the CEC 2011 competition. In the atlas: FM synthesis (P1), the Lennard-Jones cluster (P2, here with 13 atoms) and polyphase code design (P7) have full articles; the dispatch, transmission, Tersoff and trajectory problems are catalogued.</p>
<h2>CEC 2020 real-world constrained suite</h2><p>Kumar et al. [@kumar2020] assembled 57 constrained problems: industrial chemical processes, process synthesis, mechanical design, power systems, power electronics and livestock-feed optimisation, with 2 to 158 variables. Several classic mechanical problems in this atlas also appear there, sometimes with different bounds; each article notes the differences.</p>
<h2>ENOPPY</h2><p>The ENOPPY Python library [@enoppy] packages engineering problems in thematic groups:</p>${tbl(enoppy, ['Group', 'Problems', 'Contents'])}
<h2>BoCoDe</h2><p>The BoCoDe collection [@bocode] categorises 284 problems for (constrained) Bayesian and black-box optimisation. Its engineering-related categories:</p>${tbl(bocode, ['Category', 'Problems', 'Examples'])}
<h2>RE / CRE multi-objective suites</h2><p>Tanabe and Ishibuchi [@tanabe2020] distilled real-world multi-objective problems into an easy-to-use suite (RE21–RE91 unconstrained, CRE21–CRE51 constrained). Several are multi-objective versions of problems in this atlas, for example the four-bar truss, the welded beam, the disc brake and the speed reducer.</p>
<h2>ESA GTOP trajectory database</h2><p>The European Space Agency's Global Trajectory Optimisation Problems database [@gtop] provides box-constrained interplanetary trajectory problems (Cassini 1 and 2, GTOC 1, Messenger, Rosetta, SAGAS, TandEM). They combine Lambert solvers, gravity-assist models and deep-space manoeuvres. They are catalogued here and scheduled for a future release with orbit visualisations.</p>
<h2>Classic engineering-design problems</h2><p>The welded beam [@ragsdell1976], pressure vessel [@kannan1994], spring [@arora1989], gear train [@sandgren1990], speed reducer [@golinski1973] and three-bar truss [@ray2001] predate the competition suites and are reused in almost every metaheuristic paper. Coello Coello [@coello2000] and Mezura-Montes and Coello Coello [@mezura2005] standardised the forms most often quoted today.</p>
<h2>References</h2>@@REFS@@</div>`;
  return page({ path: 'suites.html', title: 'Benchmark suites', description: 'How atlas problems map onto CEC 2011, CEC 2020, ENOPPY, BoCoDe, RE/CRE and ESA GTOP.', body: cite(body, order).replace('@@REFS@@', refList(order)), current: 'suites.html' });
}

// ---------------------------------------------------------------- glossary / references / about / 404
function glossary() {
  const items = [...GLOSSARY].sort((a, b) => a[0].localeCompare(b[0]));
  const letters = [...new Set(items.map((i) => i[0][0].toUpperCase()))];
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const body = `<div class="narrow" style="padding-top:40px"><div class="kicker">Reference</div><h1>Glossary</h1><p class="lede">${items.length} terms used across the atlas, from optimisation, statistics and the engineering domains of the problems.</p>
<div class="letters">${letters.map((l) => `<a href="#L-${l}">${l}</a>`).join('')}</div>
<dl class="glossary">${items.map(([t, d, link], k) => `${k === 0 || items[k - 1][0][0].toUpperCase() !== t[0].toUpperCase() ? `<span id="L-${t[0].toUpperCase()}"></span>` : ''}<dt id="${slug(t)}">${t}</dt><dd>${d}${link ? ` <a href="${link}">→</a>` : ''}</dd>`).join('')}</dl></div>`;
  return page({ path: 'glossary.html', title: 'Glossary', description: 'Glossary of optimisation and engineering terms used in the atlas.', body, current: 'glossary.html' });
}
function references() {
  const keys = Object.keys(REFS).sort((a, b) => REFS[a].localeCompare(REFS[b]));
  const body = `<div class="narrow" style="padding-top:40px"><div class="kicker">Reference</div><h1>Bibliography</h1><p class="lede">All works cited in the atlas, in alphabetical order.</p><ul class="refs" style="list-style:none;padding:0">${keys.map((k) => `<li id="ref-${k}" style="padding:10px 0;border-bottom:1px solid var(--line)">${REFS[k]}</li>`).join('')}</ul></div>`;
  return page({ path: 'references.html', title: 'References', description: 'Bibliography of the atlas.', body, current: 'references.html' });
}
function about() {
  const body = `<div class="narrow article" style="padding-top:40px"><div class="kicker">About</div><h1>About the atlas</h1>
<p class="lede">An open, static, interactive reference for the real-world problems used to evaluate optimisation algorithms.</p>
<h2>Scope</h2><p>Version ${SITE.version} contains ${ORDER.length} fully illustrated problem articles (version 1.1 added the heat exchanger network, tubular column, I-beam, Haverly pooling, car side impact and 25-bar truss; version 1.2 added the gas transmission compressor, reactor network, 17-bar truss and 72-bar truss; version 1.4 added the multiple-disc clutch brake, corrugated bulkhead, rolling-element bearing and 13-unit economic dispatch; version 1.5 added the Tersoff Si(B) and Si(C) silicon clusters and the reinforced concrete beam; version 1.6 added eight engineering problems ported from the BoCoDe collection: the mixed helical compression spring, the 10-variable stepped cantilever, BoCoDe's 9-constraint speed reducer, the Sellar MDO problem, satellite conceptual design, the borehole function, light-aircraft wing weight and categorical column buckling; version 1.7 added nine more: the Allison coupled system, two Euler–Bernoulli beams, the geometric-programming wing, BoCoDe's car side-impact variant, the PEARL ocean platform and BoCoDe's per-member 25- and 72-bar trusses; version 1.8 added six more: two microreactor control-drum problems, the DAX 100 cardinality-constrained portfolio, a thinned and phased antenna array, and BoCoDe's per-member 120-bar dome and 200-bar plane truss; version 1.9 added CEC 2020 problems RC22–RC27 and RC30 and the piston lever; version 1.10 added the CEC 2020 process problems RC01–RC03, RC06–RC14 and RC16 and the topology problem RC33; version 1.11 added nine water distribution design problems of Wang et al. with the atlas's own hydraulic solver) and a catalogue of ${CATALOG.length} problems from the major real-world suites. Later releases will add articles for the catalogued problems, prioritising interplanetary trajectories, CEC 2011 dispatch instances, and the CEC 2020 mechanical problems.</p>
<h2>How it is built</h2><ul><li><strong>Engine</strong> (<code>assets/js/engine</code>): pure ES modules for problem definitions, a truss FEM solver, UR5 kinematics, seeded DE and statistics. The same modules run in the browser and in Node.</li><li><strong>Visualisation</strong> (<code>assets/js/scenes</code>, <code>assets/js/ui</code>): Three.js with physically based materials, image-based lighting and soft shadows; canvas charts with no dependencies.</li><li><strong>Typesetting:</strong> KaTeX, bundled in <code>assets/vendor/katex</code>.</li><li><strong>Pages:</strong> generated by <code>node scripts/build.mjs</code> from <code>content/</code>; the generated HTML is committed, so GitHub Pages needs no build step.</li></ul>
<h2 id="cite">How to cite</h2><div class="eq" style="font:14px/1.6 var(--mono)">Center of Real Time Computer Systems (${year}). Real-World Optimization Benchmark Atlas, version ${SITE.version}. ${SITE.repo}</div><p>A machine-readable <code>CITATION.cff</code> is included in the repository.</p>
<h2>Licence</h2><p>Text and figures: CC BY 4.0. Code: MIT. Bundled libraries keep their own licences (Three.js: MIT; KaTeX: MIT); the licence files are in <code>assets/vendor</code>.</p>
<h2>Contributing</h2><p>To add a problem: implement it in <code>problems.js</code> with a verified best-known design; add a test that reproduces the published value; write a scene module; add the article text in <code>content/</code>; then run <code>node scripts/reference.mjs</code> and <code>node scripts/build.mjs</code>. Pull requests that change results must include the regenerated <code>data/results.json</code>.</p></div>`;
  return page({ path: 'about.html', title: 'About', description: 'About the Real-World Optimization Benchmark Atlas.', body, current: 'about.html' });
}
const notFound = () => page({ path: '404.html', title: 'Page not found', description: 'Not found', body: `<div class="narrow" style="padding:120px 28px;text-align:center"><div class="kicker">404</div><h1>Infeasible region</h1><p class="lede" style="margin:0 auto">This page violates at least one constraint. Try the <a href="index.html">atlas home</a> or the <a href="problems/index.html">problem catalogue</a>.</p></div>` });

// ---------------------------------------------------------------- search index
function search() {
  const s = [
    ...ORDER.map((id) => ({ t: PROBLEMS[id].name, d: ART[id].tagline, u: `problems/${id}.html`, k: `${id} ${PROBLEMS[id].category}` })),
    ...CATALOG.filter((c) => !c.article).map((c) => ({ t: c.name, d: `${c.domain} · ${c.suite} (catalogued)`, u: 'problems/index.html', k: c.id })),
    ...GLOSSARY.map(([t, d]) => ({ t, d: d.replace(/<[^>]+>|\\\(|\\\)/g, '').slice(0, 110) + '…', u: `glossary.html#${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, k: 'glossary' })),
    ...[['Methodology', 'Benchmarking protocol and statistics', 'methodology.html'], ['Benchmark suites', 'CEC 2011, CEC 2020, ENOPPY, BoCoDe, GTOP', 'suites.html']].map(([t, d, u]) => ({ t, d, u, k: '' })),
  ];
  writeFileSync(new URL('data/search.json', ROOT), JSON.stringify(s));
}

write('index.html', home());
write('problems/index.html', catalogPage());
ORDER.forEach((id, i) => write(`problems/${id}.html`, problemPage(id, i)));
write('methodology.html', methodology());
write('suites.html', suites());
write('glossary.html', glossary());
write('references.html', references());
write('about.html', about());
write('404.html', notFound());
search();
console.log(`built ${ORDER.length + 8} pages`);
