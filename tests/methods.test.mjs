// Tests for the interactive optimisers: determinism, budget discipline, constraint handling and basic competence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROBLEMS } from '../assets/js/engine/problems.js';
import { METHODS, cmaes } from '../assets/js/engine/methods.js';
import { runToEnd } from '../assets/js/engine/optimizer.js';

test('every method is deterministic per seed and respects the evaluation budget', () => {
  for (const m of METHODS) {
    for (const [id, B] of [['springdesign', 3000], ['geartrain', 2000], ['eld3', 2500]]) {
      const a = runToEnd(m.run(PROBLEMS[id], { seed: 5, maxEvals: B }));
      const b = runToEnd(m.run(PROBLEMS[id], { seed: 5, maxEvals: B }));
      assert.ok(a.evals <= B, `${m.id} on ${id}: ${a.evals} > ${B}`);
      assert.deepEqual(a.best.x, b.best.x, `${m.id} deterministic on ${id}`);
      assert.ok(a.history.length > 0, `${m.id} records history`);
      for (let k = 1; k < a.history.length; k++) {
        const p = a.history[k - 1], q = a.history[k];
        assert.ok(q.evals >= p.evals, `${m.id} history monotone in evaluations`);
        assert.ok(!(p.cv <= 0 && (q.cv > 0 || q.f > p.f)), `${m.id} best-so-far never gets worse`);
      }
    }
  }
});

test('every method finds a feasible three-bar truss design within 2 % of the optimum', () => {
  for (const m of METHODS) {
    const r = runToEnd(m.run(PROBLEMS.threebartruss, { seed: 3, maxEvals: 5000 }));
    assert.equal(r.best.cv, 0, `${m.id} feasible`);
    assert.ok(r.best.f <= 263.8958434 * 1.02, `${m.id}: ${r.best.f}`);
  }
});

test('population methods beat random search on the welded beam', () => {
  const rs = runToEnd(METHODS.find((m) => m.id === 'rs').run(PROBLEMS.weldedbeam, { seed: 2, maxEvals: 20000 })).best.f;
  for (const id of ['de', 'shade', 'cmaes', 'pso', 'ga']) {
    const f = runToEnd(METHODS.find((m) => m.id === id).run(PROBLEMS.weldedbeam, { seed: 2, maxEvals: 20000 })).best.f;
    assert.ok(f < rs, `${id} (${f}) should beat random search (${rs})`);
  }
});

test('CMA-ES converges on a smooth unconstrained quadratic', () => {
  const sph = { id: 'sph', dim: 10, lower: new Array(10).fill(-5), upper: new Array(10).fill(5), constraintNames: [], evaluate: (x) => ({ f: x.reduce((s, v) => s + (v - 1) ** 2, 0), g: [], h: [], aux: {} }) };
  const r = runToEnd(cmaes(sph, { seed: 1, maxEvals: 6000 }));
  assert.ok(r.best.f < 1e-12, `CMA-ES reached ${r.best.f}`);
});
