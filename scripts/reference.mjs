// Regenerates data/results.json: seeded DE reference runs for every problem.
// Usage: node scripts/reference.mjs [--check]   (--check fails if stored results differ)
import { writeFileSync, readFileSync } from 'node:fs';
import { PROBLEMS, PROBLEM_IDS, dolphChebyshev, arrayFactor, peakSidelobeDb, ULA } from '../assets/js/engine/problems.js';
import { differentialEvolution, runToEnd } from '../assets/js/engine/optimizer.js';
import { describe } from '../assets/js/engine/stats.js';

export const PROTOCOL = { runs: 25, algorithm: 'DE/rand/1/bin, F=0.6, CR=0.9, Deb feasibility rules', seeds: '1..25' };
export const budget = (dim) => (dim <= 2 ? 5000 : dim <= 5 ? 20000 : dim <= 10 ? 50000 : dim <= 20 ? 100000 : 150000);

const thin = (h, k = 60) => {
  if (h.length <= k) return h;
  const out = [];
  for (let i = 0; i < k; i++) out.push(h[Math.round((i * (h.length - 1)) / (k - 1))]);
  return out;
};
const r6 = (v) => (v === null || !Number.isFinite(v) ? v : Number(v.toPrecision(12)));

/** Dolph–Chebyshev comparator for the antenna variant: SLL whose first null sits at uSide. */
export function chebyshevComparator() {
  const firstNull = (w) => { let u = 0; while (arrayFactor(w, u + 1e-4) < arrayFactor(w, u)) u += 1e-4; return u; };
  let lo = 10, hi = 60;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (firstNull(dolphChebyshev(ULA.N, m)) < ULA.uSide) lo = m; else hi = m; }
  const w = dolphChebyshev(ULA.N, lo);
  return { RdB: lo, weights: w, sll: peakSidelobeDb(w) };
}

export function runProblem(id, runs = PROTOCOL.runs) {
  const p = PROBLEMS[id];
  const maxEvals = budget(p.dim);
  const out = [];
  for (let s = 1; s <= runs; s++) {
    const r = runToEnd(differentialEvolution(p, { seed: s, maxEvals }));
    out.push({ seed: s, f: r6(r.best.f), cv: r6(r.best.cv), x: r.best.x.map(r6), evals: r.evals, history: thin(r.history).map((h) => [h.evals, r6(h.f), r6(h.cv)]) });
  }
  const feas = out.filter((r) => r.cv <= 0).map((r) => r.f);
  return { id, maxEvals, runs: out, summary: feas.length ? { ...describe(feas), feasibleRate: feas.length / runs } : { feasibleRate: 0 } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const add = process.argv.includes('--add'); // compute only problems missing from data/results.json (runs are independent per problem)
  const results = { protocol: PROTOCOL, generatedWith: 'scripts/reference.mjs', chebyshev: chebyshevComparator(), problems: {} };
  const old = add ? JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url), 'utf8')) : null;
  for (const id of PROBLEM_IDS) {
    if (add && old.problems[id]) { results.problems[id] = old.problems[id]; continue; }
    const t0 = Date.now();
    results.problems[id] = runProblem(id);
    const s = results.problems[id].summary;
    console.log(id.padEnd(16), 'best', s.min, 'median', s.median, 'feasible', s.feasibleRate, `${Date.now() - t0} ms`);
  }
  const json = JSON.stringify(results);
  if (check) {
    const old = readFileSync(new URL('../data/results.json', import.meta.url), 'utf8');
    if (old !== json) { console.error('data/results.json is stale: rerun node scripts/reference.mjs'); process.exit(1); }
    console.log('results.json up to date');
  } else writeFileSync(new URL('../data/results.json', import.meta.url), json);
}
