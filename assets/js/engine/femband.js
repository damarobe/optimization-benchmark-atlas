// Banded (skyline-free, constant half-bandwidth) direct-stiffness solver for large trusses whose node numbering keeps the
// stiffness matrix narrow. Same mechanics as fem.js/solveTruss; added in v1.8 for the 200-bar truss, where it is ~10× faster.
export function solveTrussBanded(model, areas) {
  const { nodes, members, fixed, loads, E } = model;
  const nd = nodes[0].length, ndof = nodes.length * nd;
  const fixedSet = new Set(fixed), map = new Int32Array(ndof).fill(-1);
  let nf = 0;
  for (let d = 0; d < ndof; d++) if (!fixedSet.has(d)) map[d] = nf++;
  const geom = members.map(([i, j]) => { const d = nodes[j].map((v, k) => v - nodes[i][k]); const L = Math.hypot(...d); return { i, j, L, c: d.map((v) => v / L) }; });
  let bw = 0; // half-bandwidth in free DOFs
  for (const m of geom) { const ds = []; for (let a = 0; a < nd; a++) { const p = map[nd * m.i + a], q = map[nd * m.j + a]; if (p >= 0) ds.push(p); if (q >= 0) ds.push(q); } if (ds.length) bw = Math.max(bw, Math.max(...ds) - Math.min(...ds)); }
  const w = bw + 1, K = new Float64Array(nf * w); // K[r*w + (c − r)] for c ≥ r (upper band)
  const dofs = new Int32Array(2 * nd), t = new Float64Array(2 * nd);
  geom.forEach((m, e) => {
    const k = (E * areas[e]) / m.L;
    for (let a = 0; a < nd; a++) { dofs[a] = map[nd * m.i + a]; dofs[nd + a] = map[nd * m.j + a]; t[a] = m.c[a]; t[nd + a] = -m.c[a]; }
    for (let a = 0; a < 2 * nd; a++) { const ra = dofs[a]; if (ra < 0) continue; for (let b = 0; b < 2 * nd; b++) { const cb = dofs[b]; if (cb >= ra) K[ra * w + (cb - ra)] += k * t[a] * t[b]; } }
  });
  const F = new Float64Array(nf);
  for (const [dof, v] of Object.entries(loads)) if (map[+dof] >= 0) F[map[+dof]] += v;
  const K0 = K.slice();
  // banded Cholesky: K = Uᵀ U, U stored in the same band
  for (let r = 0; r < nf; r++) {
    let s = K[r * w];
    for (let k = Math.max(0, r - bw); k < r; k++) { const u = K[k * w + (r - k)]; s -= u * u; }
    if (!(s > 0)) throw new Error('stiffness matrix not positive definite');
    const d = Math.sqrt(s); K[r * w] = d;
    for (let c = r + 1; c <= Math.min(nf - 1, r + bw); c++) {
      let v = K[r * w + (c - r)];
      for (let k = Math.max(0, c - bw); k < r; k++) v -= K[k * w + (r - k)] * K[k * w + (c - k)];
      K[r * w + (c - r)] = v / d;
    }
  }
  const y = new Float64Array(nf);
  for (let r = 0; r < nf; r++) { let s = F[r]; for (let k = Math.max(0, r - bw); k < r; k++) s -= K[k * w + (r - k)] * y[k]; y[r] = s / K[r * w]; }
  const uf = new Float64Array(nf);
  for (let r = nf - 1; r >= 0; r--) { let s = y[r]; for (let c = r + 1; c <= Math.min(nf - 1, r + bw); c++) s -= K[r * w + (c - r)] * uf[c]; uf[r] = s / K[r * w]; }
  let residual = 0;
  for (let r = 0; r < nf; r++) {
    let s = -F[r];
    for (let c = Math.max(0, r - bw); c <= Math.min(nf - 1, r + bw); c++) s += (c >= r ? K0[r * w + (c - r)] : K0[c * w + (r - c)]) * uf[c];
    residual = Math.max(residual, Math.abs(s));
  }
  const u = new Array(ndof).fill(0);
  for (let d = 0; d < ndof; d++) if (map[d] >= 0) u[d] = uf[map[d]];
  const stress = [], force = [], length = [];
  geom.forEach((m, e) => {
    let du = 0;
    for (let a = 0; a < nd; a++) du += (u[nd * m.j + a] - u[nd * m.i + a]) * m.c[a];
    const sig = (E * du) / m.L;
    stress.push(sig); force.push(sig * areas[e]); length.push(m.L);
  });
  return { u, stress, force, length, residual, bandwidth: bw };
}
