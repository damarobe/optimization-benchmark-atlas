import { spaceTrussScene } from './spacetruss.js';

// Adapter: BoCoDe's per-member trusses have a single load case; reuse the space-truss scene without its load-case switch.
export function bocodeTrussScene(stage, T, opts) {
  // loads are in lb; the shared scene sizes arrows for kips
  const T1 = { ...T, cases: [Object.fromEntries(Object.entries(T.loads).map(([d, v]) => [d, v / 1000]))] };
  const inner = spaceTrussScene(stage, T1, opts);
  return {
    ...inner,
    update(a, res) { inner.update(a, { ...res, aux: { A: a, cases: [{ u: res.aux.u, stress: res.aux.stress }] } }); },
    toolbar: inner.toolbar.slice(1),
  };
}
