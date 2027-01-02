// Descriptive and inferential statistics for benchmarking studies.
// Pure functions; validated by tests/stats.test.mjs.

export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

/** Unbiased sample standard deviation (n − 1). */
export function std(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
}

/** Quantile, linear interpolation between order statistics (Hyndman & Fan type 7, as in R and NumPy). */
export function quantile(a, p) {
  const s = [...a].sort((x, y) => x - y);
  const h = (s.length - 1) * p;
  const lo = Math.floor(h), hi = Math.ceil(h);
  return s[lo] + (h - lo) * (s[hi] - s[lo]);
}
export const median = (a) => quantile(a, 0.5);

export function describe(a) {
  return {
    n: a.length, min: Math.min(...a), q1: quantile(a, 0.25), median: median(a),
    q3: quantile(a, 0.75), max: Math.max(...a), mean: mean(a), std: std(a),
  };
}

/** Mid-ranks (ties share the average rank), 1-based. */
export function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26 erf approximation, |error| < 1.5e-7). */
export function normalCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/**
 * Wilcoxon rank-sum / Mann–Whitney U test, two-sided, normal approximation with tie
 * correction and continuity correction. Returns U for sample a, z and p.
 */
export function mannWhitney(a, b) {
  const n1 = a.length, n2 = b.length, N = n1 + n2;
  const r = ranks([...a, ...b]);
  const R1 = r.slice(0, n1).reduce((s, v) => s + v, 0);
  const U = R1 - (n1 * (n1 + 1)) / 2;
  const mu = (n1 * n2) / 2;
  const counts = new Map();
  [...a, ...b].forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  let tie = 0;
  counts.forEach((t) => (tie += t ** 3 - t));
  const sigma = Math.sqrt(((n1 * n2) / 12) * (N + 1 - tie / (N * (N - 1))));
  if (sigma === 0) return { U, z: 0, p: 1 };
  const z = (U - mu - Math.sign(U - mu) * 0.5) / sigma;
  return { U, z, p: Math.min(1, 2 * (1 - normalCdf(Math.abs(z)))) };
}

/** Vargha–Delaney A12 effect size: P(X > Y) + 0.5 P(X = Y). For minimisation, A12 < 0.5 favours a. */
export function varghaDelaney(a, b) {
  let s = 0;
  for (const x of a) for (const y of b) s += x > y ? 1 : x === y ? 0.5 : 0;
  return s / (a.length * b.length);
}

/** Empirical CDF evaluated at each x in `grid`. */
export const ecdf = (a, grid) => grid.map((x) => a.filter((v) => v <= x).length / a.length);

/** Fraction of runs reaching f ≤ target (success rate) and expected running time (ERT, Hansen et al.). */
export function successStats(runs, target) {
  // runs: [{ history:[{evals,f,cv}], evals }]
  let succ = 0, spent = 0;
  for (const r of runs) {
    const hit = r.history.find((h) => h.cv <= 0 && h.f <= target);
    if (hit) { succ++; spent += hit.evals; } else spent += r.evals;
  }
  return { rate: succ / runs.length, ert: succ ? spent / succ : Infinity };
}

/** Relative error to a reference value, safe at zero. */
export const relError = (f, ref) => Math.abs(f - ref) / Math.max(1, Math.abs(ref));
