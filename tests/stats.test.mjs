// Statistics tests. Reference values follow R / SciPy conventions (quantile type 7, tie-corrected Mann–Whitney).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mean, std, quantile, median, describe, ranks, normalCdf, mannWhitney, varghaDelaney, ecdf, successStats, relError } from '../assets/js/engine/stats.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b}, got ${a}`);

test('mean and sample standard deviation', () => {
  close(mean([2, 4, 4, 4, 5, 5, 7, 9]), 5, 1e-15);
  close(std([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7), 1e-14); // R: sd() uses n−1
  assert.equal(std([3]), 0);
});

test('type-7 quantiles match R quantile(x, type = 7)', () => {
  const x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  close(quantile(x, 0.25), 3.25, 1e-14);
  close(quantile(x, 0.75), 7.75, 1e-14);
  close(quantile(x, 0.9), 9.1, 1e-14);
  close(median([5, 1, 3]), 3, 0);
  close(median([4, 1, 3, 2]), 2.5, 0);
  const d = describe([3, 1, 2]);
  assert.deepEqual([d.min, d.q1, d.median, d.q3, d.max, d.n], [1, 1.5, 2, 2.5, 3, 3]);
});

test('mid-ranks with ties', () => {
  assert.deepEqual(ranks([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
  assert.deepEqual(ranks([5, 5, 5]), [2, 2, 2]);
});

test('normal CDF', () => {
  close(normalCdf(0), 0.5, 1e-9);
  close(normalCdf(1.959963985), 0.975, 2e-7);
  close(normalCdf(-1), 0.158655254, 2e-7);
});

test('Mann–Whitney U matches scipy.stats.mannwhitneyu (asymptotic, continuity correction)', () => {
  // scipy: mannwhitneyu([1,2,3,4,5],[6,7,8,9,10], method='asymptotic') → U=0, p=0.01219...
  const r = mannWhitney([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]);
  assert.equal(r.U, 0);
  close(r.p, 0.012185, 2e-5);
  // with ties: x=[1,2,2,3], y=[2,3,3,4] → mid-ranks give R1 = 13, U = 3; tie-corrected p = 0.1720
  const t = mannWhitney([1, 2, 2, 3], [2, 3, 3, 4]);
  assert.equal(t.U, 3);
  close(t.p, 0.1720, 5e-4);
  assert.equal(mannWhitney([1, 1], [1, 1]).p, 1);
});

test('Vargha–Delaney A12', () => {
  assert.equal(varghaDelaney([1, 2, 3], [4, 5, 6]), 0);
  assert.equal(varghaDelaney([4, 5, 6], [1, 2, 3]), 1);
  assert.equal(varghaDelaney([1, 2], [1, 2]), 0.5);
});

test('ECDF, success statistics and relative error', () => {
  assert.deepEqual(ecdf([1, 2, 3, 4], [0, 2, 4]), [0, 0.5, 1]);
  const runs = [
    { evals: 100, history: [{ evals: 10, f: 5, cv: 0 }, { evals: 40, f: 1, cv: 0 }] },
    { evals: 100, history: [{ evals: 10, f: 5, cv: 0 }, { evals: 100, f: 3, cv: 0 }] },
  ];
  const s = successStats(runs, 1);
  assert.equal(s.rate, 0.5);
  assert.equal(s.ert, 140);
  assert.equal(relError(0.5, 0), 0.5);
  close(relError(101, 100), 0.01, 1e-15);
});
