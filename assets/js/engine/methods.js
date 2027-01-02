// Alternative optimisers for the interactive lab. Every method:
//  • is a generator yielding { gen, evals, best, history } after each iteration (so the browser can animate it);
//  • ranks candidates with Deb's feasibility rules only (no penalty coefficients);
//  • is deterministic for a given seed and never exceeds maxEvals evaluations.
// The atlas reference results are produced by DE alone (optimizer.js); these methods are for exploration.
import { evaluate } from './problems.js';
import { rng, better, differentialEvolution } from './optimizer.js';

// ------------------------------------------------------------------ shared helpers
function setup(problem, opts) {
  const rand = rng(opts.seed ?? 1);
  const D = problem.dim, lo = problem.lower, hi = problem.upper, span = hi.map((h, j) => h - lo[j]);
  const maxEvals = opts.maxEvals ?? 20000;
  const st = { evals: 0, best: null, history: [] };
  const ev = (x) => {
    st.evals++;
    const r = evaluate(problem, x.map((v, j) => Math.min(hi[j], Math.max(lo[j], v))));
    if (!st.best || better(r, st.best)) st.best = r;
    return r;
  };
  const log = () => { if (st.best) st.history.push({ evals: st.evals, f: st.best.f, cv: st.best.cv }); };
  const gauss = () => { let u = 0, v = 0; while (u === 0) u = rand(); v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const uniformX = () => lo.map((l, j) => l + rand() * span[j]);
  const left = () => maxEvals - st.evals;
  const out = (gen) => ({ gen, evals: st.evals, best: st.best, history: st.history });
  return { rand, D, lo, hi, span, maxEvals, st, ev, log, gauss, uniformX, left, out };
}
const sortDeb = (arr, key = (a) => a) => arr.sort((a, b) => (better(key(a), key(b)) ? -1 : better(key(b), key(a)) ? 1 : 0));
const cauchy = (rand, loc, scale) => loc + scale * Math.tan(Math.PI * (rand() - 0.5));

// ------------------------------------------------------------------ Random search (baseline)
export function* randomSearch(problem, opts = {}) {
  const S = setup(problem, opts);
  let gen = 0;
  while (S.left() >= 1) {
    const n = Math.min(50, S.left());
    for (let k = 0; k < n; k++) S.ev(S.uniformX());
    S.log(); yield S.out(++gen);
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ Particle swarm optimisation (constriction, Clerc & Kennedy 2002)
export function* particleSwarm(problem, opts = {}) {
  const S = setup(problem, opts);
  const N = opts.N ?? 40, w = 0.7298, c1 = 1.49618, c2 = 1.49618;
  const vmax = S.span.map((s) => 0.2 * s);
  const X = Array.from({ length: N }, () => S.uniformX());
  const V = Array.from({ length: N }, () => S.span.map((s) => (S.rand() - 0.5) * 0.1 * s));
  const P = X.map((x) => S.ev(x));
  let g = P.reduce((b, p) => (better(p, b) ? p : b));
  S.log();
  let gen = 0;
  while (S.left() >= N) {
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < S.D; j++) {
        let v = w * V[i][j] + c1 * S.rand() * (P[i].x[j] - X[i][j]) + c2 * S.rand() * (g.x[j] - X[i][j]);
        v = Math.max(-vmax[j], Math.min(vmax[j], v));
        let x = X[i][j] + v;
        if (x < S.lo[j]) { x = S.lo[j]; v = -0.5 * v; } else if (x > S.hi[j]) { x = S.hi[j]; v = -0.5 * v; }
        V[i][j] = v; X[i][j] = x;
      }
      const r = S.ev(X[i]);
      if (better(r, P[i])) P[i] = r;
      if (better(r, g)) g = r;
    }
    S.log(); yield S.out(++gen);
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ Real-coded genetic algorithm (Deb 2000: tournament + SBX + polynomial mutation)
export function* geneticAlgorithm(problem, opts = {}) {
  const S = setup(problem, opts);
  const N = opts.N ?? 60, pc = 0.9, etaC = 15, etaM = 20, pm = 1 / S.D;
  let pop = Array.from({ length: N }, () => S.ev(S.uniformX()));
  S.log();
  const tour = () => { const a = pop[Math.floor(S.rand() * N)], b = pop[Math.floor(S.rand() * N)]; return better(a, b) ? a : b; };
  const sbx = (p1, p2) => {
    const c1 = [...p1], c2 = [...p2];
    if (S.rand() > pc) return [c1, c2];
    for (let j = 0; j < S.D; j++) {
      if (S.rand() > 0.5 || Math.abs(p1[j] - p2[j]) < 1e-14) continue;
      const u = S.rand(), beta = u <= 0.5 ? (2 * u) ** (1 / (etaC + 1)) : (1 / (2 * (1 - u))) ** (1 / (etaC + 1));
      c1[j] = 0.5 * ((1 + beta) * p1[j] + (1 - beta) * p2[j]);
      c2[j] = 0.5 * ((1 - beta) * p1[j] + (1 + beta) * p2[j]);
    }
    return [c1, c2];
  };
  const mutate = (x) => x.map((v, j) => {
    if (S.rand() >= pm) return v;
    const u = S.rand(), d = u < 0.5 ? (2 * u) ** (1 / (etaM + 1)) - 1 : 1 - (2 * (1 - u)) ** (1 / (etaM + 1));
    return Math.min(S.hi[j], Math.max(S.lo[j], v + d * S.span[j]));
  });
  let gen = 0;
  while (S.left() >= N) {
    const kids = [];
    while (kids.length < N) { const [a, b] = sbx(tour().x, tour().x); kids.push(S.ev(mutate(a))); if (kids.length < N) kids.push(S.ev(mutate(b))); }
    // (μ + λ) survival keeps the best N of parents and offspring
    pop = sortDeb([...pop, ...kids]).slice(0, N);
    S.log(); yield S.out(++gen);
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ Simulated annealing (Gaussian moves, geometric cooling, feasibility-aware acceptance)
export function* simulatedAnnealing(problem, opts = {}) {
  const S = setup(problem, opts);
  let cur = S.ev(S.uniformX());
  const batch = 50;
  // initial temperature from the spread of a small random sample
  const sample = Array.from({ length: 20 }, () => S.ev(S.uniformX()));
  const feas = sample.filter((r) => r.cv <= 0).map((r) => r.f);
  let T = feas.length > 1 ? Math.max(...feas) - Math.min(...feas) : Math.abs(cur.f) + 1;
  const viol = sample.map((r) => r.cv).filter((v) => v > 0);
  let Tc = viol.length ? viol.reduce((a, b) => a + b, 0) / viol.length : 1;
  const steps = Math.max(1, Math.floor(S.left() / batch));
  const alpha = Math.pow(1e-6, 1 / steps); // temperature falls by 10⁻⁶ over the run
  let sigma = 0.15;
  S.log();
  let gen = 0;
  while (S.left() >= 1) {
    let acc = 0;
    const n = Math.min(batch, S.left());
    for (let k = 0; k < n; k++) {
      const y = cur.x.map((v, j) => (S.rand() < Math.max(0.3, 2 / S.D) ? v + sigma * S.span[j] * S.gauss() : v));
      const r = S.ev(y);
      let ok = better(r, cur);
      if (!ok) {
        if (r.cv <= 0 && cur.cv <= 0) ok = S.rand() < Math.exp(-(r.f - cur.f) / Math.max(T, 1e-300));
        else if (r.cv > 0 && cur.cv > 0) ok = S.rand() < Math.exp(-(r.cv - cur.cv) / Math.max(Tc, 1e-300));
      }
      if (ok) { cur = r; acc++; }
    }
    // keep the acceptance rate near 30 % by adapting the step size
    sigma *= acc / n > 0.3 ? 1.15 : 0.87;
    sigma = Math.min(0.5, Math.max(1e-9, sigma));
    T *= alpha; Tc *= alpha;
    S.log(); yield S.out(++gen);
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ CMA-ES (Hansen 2016 tutorial defaults), ranking by Deb's rules, with IPOP restarts
function symEig(A, n) {
  // cyclic Jacobi: returns eigenvalues d and eigenvectors (columns of B, row-major)
  const a = A.map((r) => [...r]), B = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const bkp = B[k][p], bkq = B[k][q]; B[k][p] = c * bkp - s * bkq; B[k][q] = s * bkp + c * bkq; }
    }
  }
  return { d: a.map((r, i) => Math.max(1e-30, r[i])), B };
}
export function* cmaes(problem, opts = {}) {
  const S = setup(problem, opts);
  const n = S.D;
  const toX = (z) => z.map((v, j) => S.lo[j] + Math.min(1, Math.max(0, v)) * S.span[j]); // work in the unit cube
  let lambda0 = 4 + Math.floor(3 * Math.log(n)), lambda = lambda0;
  let gen = 0;
  S.log();
  while (S.left() >= lambda) {
    // ---- (re)start
    const mu = Math.floor(lambda / 2);
    const wRaw = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1));
    const wSum = wRaw.reduce((a, b) => a + b, 0), w = wRaw.map((v) => v / wSum);
    const mueff = 1 / w.reduce((s, v) => s + v * v, 0);
    const cc = (4 + mueff / n) / (n + 4 + (2 * mueff) / n), cs = (mueff + 2) / (n + mueff + 5);
    const c1 = 2 / ((n + 1.3) ** 2 + mueff), cmu = Math.min(1 - c1, (2 * (mueff - 2 + 1 / mueff)) / ((n + 2) ** 2 + mueff));
    const damps = 1 + 2 * Math.max(0, Math.sqrt((mueff - 1) / (n + 1)) - 1) + cs, chiN = Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n));
    let m = Array.from({ length: n }, () => S.rand()), sigma = 0.3;
    let pc = new Array(n).fill(0), ps = new Array(n).fill(0);
    let C = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
    let eig = { d: new Array(n).fill(1), B: C.map((r) => [...r]) }, eigAge = 0, stall = 0, lastBest = Infinity;
    for (;;) {
      if (S.left() < lambda) break;
      if (eigAge++ > Math.max(1, Math.floor(1 / ((c1 + cmu) * n * 10)))) { eig = symEig(C, n); eigAge = 0; }
      const sd = eig.d.map(Math.sqrt);
      const pop = [];
      for (let k = 0; k < lambda; k++) {
        const z = Array.from({ length: n }, () => S.gauss());
        const y = Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j < n; j++) s += eig.B[i][j] * sd[j] * z[j]; return s; });
        const u = m.map((v, i) => v + sigma * y[i]);
        pop.push({ u, y, r: S.ev(toX(u)) });
      }
      sortDeb(pop, (p) => p.r);
      const old = m;
      m = m.map((_, i) => old[i] + sigma * pop.slice(0, mu).reduce((s, p, k) => s + w[k] * p.y[i], 0));
      const yw = m.map((v, i) => (v - old[i]) / sigma);
      // C^{-1/2} yw
      const tmp = eig.B[0].map((_, j) => eig.B.reduce((s, row, i) => s + row[j] * yw[i], 0) / Math.sqrt(eig.d[j]));
      const invsq = Array.from({ length: n }, (_, i) => eig.B[i].reduce((s, b, j) => s + b * tmp[j], 0));
      ps = ps.map((v, i) => (1 - cs) * v + Math.sqrt(cs * (2 - cs) * mueff) * invsq[i]);
      const psn = Math.hypot(...ps);
      const hsig = psn / Math.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) / chiN < 1.4 + 2 / (n + 1) ? 1 : 0;
      pc = pc.map((v, i) => (1 - cc) * v + hsig * Math.sqrt(cc * (2 - cc) * mueff) * yw[i]);
      for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
        let rank = 0; for (let k = 0; k < mu; k++) rank += w[k] * pop[k].y[i] * pop[k].y[j];
        const v = (1 - c1 - cmu) * C[i][j] + c1 * (pc[i] * pc[j] + (1 - hsig) * cc * (2 - cc) * C[i][j]) + cmu * rank;
        C[i][j] = v; C[j][i] = v;
      }
      sigma *= Math.exp((cs / damps) * (psn / chiN - 1));
      sigma = Math.min(sigma, 1);
      S.log(); yield S.out(++gen);
      // restart when the step size collapses or progress stalls (IPOP: double λ)
      const b = S.st.best.cv > 0 ? 1e300 + S.st.best.cv : S.st.best.f;
      stall = b < lastBest - 1e-12 * Math.abs(lastBest) ? 0 : stall + 1; lastBest = Math.min(lastBest, b);
      if (sigma * Math.sqrt(Math.max(...eig.d)) < 1e-12 || stall > 30 + 10 * n) break;
    }
    lambda *= 2;
    if (lambda > 40 * lambda0) lambda = lambda0;
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ SHADE (Tanabe & Fukunaga 2013): current-to-pbest/1 with archive and success-history adaptation
export function* shade(problem, opts = {}) {
  const S = setup(problem, opts);
  const NP = opts.NP ?? Math.min(100, Math.max(30, 10 * S.D)), H = 6, pBest = 0.11;
  const MF = new Array(H).fill(0.5), MCR = new Array(H).fill(0.5);
  let hk = 0;
  let pop = Array.from({ length: NP }, () => S.ev(S.uniformX()));
  const archive = [];
  S.log();
  let gen = 0;
  while (S.left() >= NP) {
    sortDeb(pop);
    const SF = [], SCR = [], dW = [];
    const next = pop.slice();
    for (let i = 0; i < NP; i++) {
      const r = Math.floor(S.rand() * H);
      let CR = MCR[r] < 0 ? 0 : Math.min(1, Math.max(0, MCR[r] + 0.1 * S.gauss()));
      let F; do F = cauchy(S.rand, MF[r], 0.1); while (F <= 0); F = Math.min(1, F);
      const pb = pop[Math.floor(S.rand() * Math.max(2, Math.round(pBest * NP)))];
      let r1; do r1 = Math.floor(S.rand() * NP); while (r1 === i);
      const pool = pop.length + archive.length;
      let r2; do r2 = Math.floor(S.rand() * pool); while (r2 === i || r2 === r1);
      const x2 = r2 < NP ? pop[r2].x : archive[r2 - NP];
      const xi = pop[i].x, jr = Math.floor(S.rand() * S.D);
      const u = xi.map((v, j) => {
        if (!(S.rand() < CR || j === jr)) return v;
        let t = v + F * (pb.x[j] - v) + F * (pop[r1].x[j] - x2[j]);
        if (t < S.lo[j]) t = (S.lo[j] + v) / 2; else if (t > S.hi[j]) t = (S.hi[j] + v) / 2;
        return t;
      });
      const tr = S.ev(u);
      if (better(tr, pop[i])) {
        archive.push(pop[i].x); if (archive.length > NP) archive.splice(Math.floor(S.rand() * archive.length), 1);
        SF.push(F); SCR.push(CR);
        dW.push(pop[i].cv > 0 ? 1 : Math.abs(pop[i].f - tr.f) || 1e-300);
        next[i] = tr;
      } else if (!better(pop[i], tr)) next[i] = tr;
    }
    pop = next;
    if (SF.length) {
      const ws = dW.reduce((a, b) => a + b, 0), wv = dW.map((v) => v / ws);
      MF[hk] = wv.reduce((s, w, k) => s + w * SF[k] ** 2, 0) / wv.reduce((s, w, k) => s + w * SF[k], 0);
      MCR[hk] = wv.reduce((s, w, k) => s + w * SCR[k], 0);
      hk = (hk + 1) % H;
    }
    S.log(); yield S.out(++gen);
  }
  return S.out(gen);
}

// ------------------------------------------------------------------ Nelder–Mead simplex with restarts (comparisons only, so Deb's rules apply directly)
export function* nelderMead(problem, opts = {}) {
  const S = setup(problem, opts);
  const n = S.D;
  let gen = 0;
  S.log();
  let start = S.uniformX(), size = 0.1;
  while (S.left() > n + 2) {
    let simplex = [S.ev(start)];
    for (let i = 0; i < n; i++) { const y = [...start]; y[i] += size * S.span[i] * (S.rand() < 0.5 ? -1 : 1); simplex.push(S.ev(y)); }
    for (let it = 0; it < 200 * n && S.left() > n + 2; it++) {
      sortDeb(simplex);
      const c = Array.from({ length: n }, (_, j) => simplex.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n);
      const W = simplex[n];
      const pt = (t) => c.map((v, j) => v + t * (v - W.x[j]));
      const R = S.ev(pt(1));
      if (better(R, simplex[0])) { const E = S.ev(pt(2)); simplex[n] = better(E, R) ? E : R; }
      else if (better(R, simplex[n - 1])) simplex[n] = R;
      else {
        const K = better(R, W) ? S.ev(pt(0.5)) : S.ev(pt(-0.5));
        if (better(K, W) && better(K, R) || better(K, W)) simplex[n] = K;
        else { const b = simplex[0].x; simplex = [simplex[0], ...simplex.slice(1).map((p) => S.ev(p.x.map((v, j) => b[j] + 0.5 * (v - b[j]))))]; }
      }
      if (it % 5 === 0) { S.log(); yield S.out(++gen); }
      // collapse test in normalised coordinates
      let diam = 0; for (const p of simplex) for (let j = 0; j < n; j++) diam = Math.max(diam, Math.abs(p.x[j] - simplex[0].x[j]) / S.span[j]);
      if (diam < 1e-10) break;
    }
    // restart: half the time around the incumbent, otherwise from a random point
    start = S.rand() < 0.5 ? S.st.best.x : S.uniformX();
    size = start === S.st.best.x ? 0.05 : 0.1;
  }
  S.log();
  return S.out(gen);
}

// ------------------------------------------------------------------ registry for the UI
export const METHODS = [
  { id: 'de', name: 'Differential evolution', short: 'DE', color: '#f0a640', run: differentialEvolution, info: 'DE/rand/1/bin, F = 0.6, CR = 0.9 (Storn & Price 1997). The atlas reference algorithm.' },
  { id: 'shade', name: 'SHADE (adaptive DE)', short: 'SHADE', color: '#ff6f6f', run: shade, info: 'current-to-pbest/1 with archive and success-history F/CR adaptation (Tanabe & Fukunaga 2013).' },
  { id: 'cmaes', name: 'CMA-ES with IPOP restarts', short: 'CMA-ES', color: '#a993ff', run: cmaes, info: '(μ/μ_w, λ)-CMA-ES in the normalised box, ranking by feasibility rules, population doubled at each restart (Hansen 2016; Auger & Hansen 2005).' },
  { id: 'pso', name: 'Particle swarm optimisation', short: 'PSO', color: '#56c8dc', run: particleSwarm, info: '40 particles, global-best topology, constriction coefficients w = 0.7298, c₁ = c₂ = 1.49618 (Clerc & Kennedy 2002).' },
  { id: 'ga', name: 'Real-coded genetic algorithm', short: 'GA', color: '#5fd394', run: geneticAlgorithm, info: 'Binary tournament with feasibility rules, SBX (η = 15) and polynomial mutation (η = 20), (μ+λ) survival (Deb 2000).' },
  { id: 'sa', name: 'Simulated annealing', short: 'SA', color: '#f3c34f', run: simulatedAnnealing, info: 'Gaussian moves with acceptance-rate step control, geometric cooling by 10⁻⁶ over the budget (Kirkpatrick et al. 1983).' },
  { id: 'nm', name: 'Nelder–Mead with restarts', short: 'NM', color: '#e9eef3', run: nelderMead, info: 'Downhill simplex (Nelder & Mead 1965) ordered by feasibility rules; restarts near the incumbent or at random.' },
  { id: 'rs', name: 'Random search', short: 'RS', color: '#8798a8', run: randomSearch, info: 'Uniform sampling of the box: the baseline every method should beat.' },
];
export const methodById = (id) => METHODS.find((m) => m.id === id) ?? METHODS[0];
