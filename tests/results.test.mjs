// Regression tests on stored reference results (fast subset; the full check runs in CI via `npm run check:results`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROBLEMS, PROBLEM_IDS, evaluate } from '../assets/js/engine/problems.js';
import { runProblem, PROTOCOL } from '../scripts/reference.mjs';

const RES = JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url), 'utf8'));

test('results.json covers every problem with the declared protocol', () => {
  assert.equal(RES.protocol.runs, PROTOCOL.runs);
  for (const id of PROBLEM_IDS) {
    assert.ok(RES.problems[id], id);
    assert.equal(RES.problems[id].runs.length, PROTOCOL.runs, id);
  }
});

test('stored best designs re-evaluate to their stored objective', () => {
  for (const id of PROBLEM_IDS) {
    for (const run of RES.problems[id].runs.slice(0, 5)) {
      const r = evaluate(PROBLEMS[id], run.x);
      const tol = Math.max(1e-9, Math.abs(run.f) * 1e-9);
      assert.ok(Math.abs(r.f - run.f) <= tol || Math.abs(r.f - run.f) < 1e-12, `${id} seed ${run.seed}: ${r.f} vs ${run.f}`);
    }
  }
});

test('no stored run beats a proven or best-known optimum (would indicate a broken constraint)', () => {
  for (const id of PROBLEM_IDS) {
    const f = PROBLEMS[id].best.f;
    // Equality-constrained problems are excluded: the CEC tolerance |h| <= 1e-4 relaxes the feasible set, so the
    // relaxed optimum can legitimately lie below the exact one (documented in the reactor-network article).
    if (f === null || PROBLEMS[id].equalityNames) continue;
    for (const run of RES.problems[id].runs) if (run.cv <= 0) assert.ok(run.f >= f - Math.max(1e-6, Math.abs(f) * 1e-6), `${id} seed ${run.seed} f=${run.f} < f*=${f}`);
  }
});

test('re-running cheap problems reproduces stored results bit-for-bit', () => {
  for (const id of ['threebartruss', 'eld3', 'geartrain', 'pressurevessel']) {
    const fresh = runProblem(id, 3);
    fresh.runs.forEach((r, k) => {
      const s = RES.problems[id].runs[k];
      assert.equal(r.f, s.f, `${id} seed ${s.seed} f`);
      assert.deepEqual(r.x, s.x, `${id} seed ${s.seed} x`);
    });
  }
});
