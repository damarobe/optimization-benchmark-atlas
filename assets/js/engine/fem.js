// Planar truss finite-element solver (direct stiffness method).
// Pure functions, no DOM: used by the browser and by the Node test-suite.

/** Solve the dense symmetric system A x = b by Gaussian elimination with partial pivoting. */
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) throw new Error('Singular stiffness matrix');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/** In-place Cholesky solve of the symmetric positive-definite system K x = b (K flat row-major, n × n). */
export function solveSPD(K, b, n) {
  for (let j = 0; j < n; j++) {
    let d = K[j * n + j];
    for (let k = 0; k < j; k++) d -= K[j * n + k] * K[j * n + k];
    if (!(d > 0)) throw new Error('Stiffness matrix not positive definite');
    const ljj = Math.sqrt(d);
    K[j * n + j] = ljj;
    for (let i = j + 1; i < n; i++) {
      let s = K[i * n + j];
      for (let k = 0; k < j; k++) s -= K[i * n + k] * K[j * n + k];
      K[i * n + j] = s / ljj;
    }
  }
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= K[i * n + k] * y[k]; y[i] = s / K[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= K[k * n + i] * y[k]; y[i] = s / K[i * n + i]; }
  return y;
}

/**
 * Linear-elastic analysis of a pin-jointed truss in 2-D or 3-D (dimension taken from the node coordinates).
 * The reduced stiffness matrix of the free degrees of freedom is assembled directly and solved by Cholesky.
 * @param {object} model {nodes:[[x,y(,z)]], members:[[i,j]], fixed:[dofIndex], loads:{dof:value}, E}
 * @param {number[]} areas cross-sectional area of every member
 * @returns {{u:number[], stress:number[], force:number[], length:number[], residual:number}}
 */
export function solveTruss(model, areas) {
  const { nodes, members, fixed, loads, E } = model;
  const nd = nodes[0].length;
  const ndof = nodes.length * nd;
  const fixedSet = new Set(fixed);
  const map = new Int32Array(ndof).fill(-1);
  let nf = 0;
  for (let d = 0; d < ndof; d++) if (!fixedSet.has(d)) map[d] = nf++;
  const geom = members.map(([i, j]) => {
    const d = nodes[j].map((v, k) => v - nodes[i][k]);
    const L = Math.hypot(...d);
    return { i, j, L, c: d.map((v) => v / L) };
  });
  const K = new Float64Array(nf * nf);
  const dofs = new Int32Array(2 * nd), t = new Float64Array(2 * nd);
  geom.forEach((m, e) => {
    const k = (E * areas[e]) / m.L;
    for (let a = 0; a < nd; a++) { dofs[a] = map[nd * m.i + a]; dofs[nd + a] = map[nd * m.j + a]; t[a] = m.c[a]; t[nd + a] = -m.c[a]; }
    for (let a = 0; a < 2 * nd; a++) { const ra = dofs[a]; if (ra < 0) continue; for (let b = 0; b < 2 * nd; b++) { const cb = dofs[b]; if (cb >= 0) K[ra * nf + cb] += k * t[a] * t[b]; } }
  });
  const F = new Float64Array(nf);
  for (const [dof, v] of Object.entries(loads)) if (map[+dof] >= 0) F[map[+dof]] += v;
  const K0 = K.slice();
  const uf = solveSPD(K, F, nf);
  const u = new Array(ndof).fill(0);
  for (let d = 0; d < ndof; d++) if (map[d] >= 0) u[d] = uf[map[d]];
  let residual = 0;
  for (let r = 0; r < nf; r++) { let s = -F[r]; for (let c = 0; c < nf; c++) s += K0[r * nf + c] * uf[c]; residual = Math.max(residual, Math.abs(s)); }
  const stress = [], force = [], length = [];
  geom.forEach((m, e) => {
    let du = 0;
    for (let a = 0; a < nd; a++) du += (u[nd * m.j + a] - u[nd * m.i + a]) * m.c[a];
    const sig = (E * du) / m.L;
    stress.push(sig); force.push(sig * areas[e]); length.push(m.L);
  });
  return { u, stress, force, length, residual };
}
