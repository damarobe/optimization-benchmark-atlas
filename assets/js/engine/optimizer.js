// Seeded optimisers with Deb's feasibility rules (Deb, 2000).
// Deterministic for a given seed, so stored reference results can be regression-tested.
import { evaluate } from './problems.js';

/** mulberry32 PRNG — small, fast, reproducible across JS engines. */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deb's rules: feasible beats infeasible; two feasible → lower f; two infeasible → lower violation. */
export function better(a, b) {
  const fa = a.cv <= 0, fb = b.cv <= 0;
  if (fa && fb) return a.f < b.f;
  if (fa !== fb) return fa;
  return a.cv < b.cv;
}

/**
 * DE/rand/1/bin (Storn & Price, 1997) with feasibility-rule selection.
 * Generator form: yields after every generation so the browser can animate progress.
 */
export function* differentialEvolution(problem, opts = {}) {
  const { seed = 1, NP = Math.max(20, 10 * Math.min(problem.dim, 6)), F = 0.6, CR = 0.9, maxEvals = 20000 } = opts;
  const rand = rng(seed);
  const D = problem.dim, lo = problem.lower, hi = problem.upper;
  let evals = 0;
  const ev = (x) => { evals++; return evaluate(problem, x); };
  let pop = Array.from({ length: NP }, () => ev(lo.map((l, j) => l + rand() * (hi[j] - l))));
  let best = pop.reduce((b, p) => (better(p, b) ? p : b));
  const history = [{ evals, f: best.f, cv: best.cv }];
  let gen = 0;
  while (evals + NP <= maxEvals) {
    const next = [];
    for (let i = 0; i < NP; i++) {
      let r1, r2, r3;
      do r1 = Math.floor(rand() * NP); while (r1 === i);
      do r2 = Math.floor(rand() * NP); while (r2 === i || r2 === r1);
      do r3 = Math.floor(rand() * NP); while (r3 === i || r3 === r1 || r3 === r2);
      const jr = Math.floor(rand() * D);
      const trial = pop[i].x.map((xi, j) => {
        if (rand() < CR || j === jr) {
          let v = pop[r1].x[j] + F * (pop[r2].x[j] - pop[r3].x[j]);
          // bounce-back repair keeps the search inside the box without piling on the bounds
          if (v < lo[j]) v = lo[j] + rand() * (xi - lo[j]);
          if (v > hi[j]) v = hi[j] - rand() * (hi[j] - xi);
          return v;
        }
        return xi;
      });
      const t = ev(trial);
      next.push(better(t, pop[i]) || (t.cv === pop[i].cv && t.f === pop[i].f) ? t : pop[i]);
      if (better(t, best)) best = t;
    }
    pop = next;
    gen++;
    history.push({ evals, f: best.f, cv: best.cv });
    yield { gen, evals, best, pop, history };
  }
  return { gen, evals, best, pop, history };
}

/** Run an optimiser generator to completion and return its final state. */
export function runToEnd(gen) {
  let state, r;
  while (!(r = gen.next()).done) state = r.value;
  return r.value ?? state;
}
