// Steady-state hydraulic solver for looped water distribution networks (global gradient algorithm of
// Todini & Pilati, 1988, as used by EPANET 2). Written for the atlas; EPANET 2.00.12 served only as an
// offline test oracle. Internally, like EPANET, it works in feet and cubic feet per second.
//
// Network format: { units, nodes: [[id, type, elevation, demand, head, x, y]], links: [[id, type, a, b, L, D, C]] }
//   node type 0 = junction, 1 = reservoir (fixed head); link type 1 = pipe, 2 = constant-power pump (pumpKW).
//   Units follow the EPANET input file: SI (LPS, CMH, …) → m and mm; US (CFS, GPM, …) → ft and in.

const CFS = { 0: 1, 1: 448.831, 2: 0.64632, 3: 0.5382, 4: 1.9837, 5: 28.317, 6: 1699.0, 7: 2.4466, 8: 101.94, 9: 2446.6 };
const M_PER_FT = 0.3048, PSI_PER_FT = 0.4333, KW_PER_HP = 0.7457;
const RQTOL = 1e-7, HEXP = 1.852;

export const isSI = (net) => net.units >= 5;

/**
 * Solve the network for the given link diameters and statuses.
 * opts: { D: Float64Array|array of diameters (user units) or null, open: array of booleans (false = closed),
 *         C: roughness per link or null, demand: demand per node or null, tol, maxIter }
 * Returns heads, pressures, flows, velocities in user units, reservoir outflows, pump power (kW) and convergence data.
 */
export function solveNetwork(net, opts = {}) {
  const si = isSI(net), qf = CFS[net.units], lf = si ? M_PER_FT : 1, df = si ? 1000 * M_PER_FT : 12;
  const N = net.nodes.length, L = net.links.length;
  const junc = [], jIndex = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (net.nodes[i][1] === 0) { jIndex[i] = junc.length; junc.push(i); }
  const nj = junc.length;
  const Hn = new Float64Array(N), dem = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const nd = net.nodes[i];
    Hn[i] = (nd[1] === 0 ? nd[2] : nd[4]) / lf;
    dem[i] = nd[1] === 0 ? (opts.demand ? opts.demand[i] : nd[3]) / qf : 0;
  }
  // link data
  const a = new Int32Array(L), b = new Int32Array(L), R = new Float64Array(L), open = new Uint8Array(L), pump = new Uint8Array(L), dft = new Float64Array(L);
  const php = (net.pumpKW ?? 0) / KW_PER_HP;
  const Q = new Float64Array(L);
  for (let k = 0; k < L; k++) {
    const ln = net.links[k];
    a[k] = ln[2]; b[k] = ln[3];
    open[k] = opts.open ? (opts.open[k] ? 1 : 0) : 1;
    if (ln[1] === 2) { pump[k] = 1; Q[k] = 1; continue; } // EPANET initial pump flow: 1 cfs
    const D = (opts.D ? opts.D[k] : ln[5]) / df, len = ln[4] / lf, C = opts.C ? opts.C[k] : ln[6];
    dft[k] = D;
    R[k] = (4.727 * len) / C ** HEXP / D ** 4.871;
    Q[k] = (Math.PI * D * D) / 4; // EPANET initial flow: velocity of 1 ft/s
    if (!open[k]) Q[k] = 0;
  }
  const P = new Float64Array(L), Y = new Float64Array(L), A = new Float64Array(nj * nj), F = new Float64Array(nj);
  const maxIter = opts.maxIter ?? 100, tol = opts.tol ?? 1e-8;
  let iter = 0, rel = Infinity;
  for (; iter < maxIter; iter++) {
    A.fill(0); F.fill(0);
    for (let j = 0; j < nj; j++) F[j] = -dem[junc[j]];
    for (let k = 0; k < L; k++) {
      if (!open[k]) continue;
      const q = Math.abs(Q[k]);
      if (pump[k]) { // constant-power pump: head gain 8.814·hp/q
        const qq = Math.max(q, 1e-6), r = (8.814 * php) / (qq * qq);
        P[k] = 1 / Math.max(r, RQTOL); Y[k] = -Q[k];
      } else if (R[k] * q < RQTOL) { P[k] = 1 / RQTOL; Y[k] = Q[k] / HEXP; }
      else { const hp = R[k] * q ** HEXP, p = HEXP * hp / q; P[k] = 1 / p; Y[k] = Math.sign(Q[k]) * hp * P[k]; }
      const i1 = jIndex[a[k]], i2 = jIndex[b[k]], c = Q[k] - Y[k];
      if (i1 >= 0) { A[i1 * nj + i1] += P[k]; F[i1] -= c; if (i2 < 0) F[i1] += P[k] * Hn[b[k]]; }
      if (i2 >= 0) { A[i2 * nj + i2] += P[k]; F[i2] += c; if (i1 < 0) F[i2] += P[k] * Hn[a[k]]; }
      if (i1 >= 0 && i2 >= 0) { A[i1 * nj + i2] -= P[k]; A[i2 * nj + i1] -= P[k]; }
    }
    const H = cholSolve(A, F, nj);
    if (!H) return { ok: false, iter };
    for (let j = 0; j < nj; j++) Hn[junc[j]] = H[j];
    let qsum = 0, dqsum = 0;
    for (let k = 0; k < L; k++) {
      if (!open[k]) continue;
      let dq = Y[k] - P[k] * (Hn[a[k]] - Hn[b[k]]);
      if (pump[k] && dq > Q[k]) dq = Q[k] / 2;
      Q[k] -= dq; qsum += Math.abs(Q[k]); dqsum += Math.abs(dq);
    }
    rel = dqsum / Math.max(qsum, 1e-30);
    if (rel < tol || (iter >= 30 && rel < 1e-6)) { iter++; break; } // relative flow change; near-zero loop flows can stall at ~1e-9
  }
  // results in user units
  const head = new Float64Array(N), pressure = new Float64Array(N), demand = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    head[i] = Hn[i] * lf;
    pressure[i] = net.nodes[i][1] === 0 ? (si ? (Hn[i] - net.nodes[i][2] / lf) * lf : (Hn[i] - net.nodes[i][2]) * PSI_PER_FT) : 0;
    demand[i] = dem[i] * qf;
  }
  for (let k = 0; k < L; k++) if (open[k]) { demand[a[k]] += net.nodes[a[k]][1] ? -Q[k] * qf : 0; demand[b[k]] += net.nodes[b[k]][1] ? Q[k] * qf : 0; }
  const flow = Float64Array.from(Q, (q) => q * qf);
  const velocity = new Float64Array(L);
  let pumpKW = 0;
  for (let k = 0; k < L; k++) {
    if (!open[k]) continue;
    if (pump[k]) { pumpKW += (Math.abs(Hn[a[k]] - Hn[b[k]]) * Math.abs(Q[k]) / 8.814 / 0.75) * KW_PER_HP; continue; } // global efficiency 75 %
    velocity[k] = (Math.abs(Q[k]) / ((Math.PI * dft[k] * dft[k]) / 4)) * lf;
  }
  return { ok: rel < 1e-6, iter, rel, head, pressure, demand, flow, velocity, pumpKW };
}

function cholSolve(A, b, n) {
  const L = A; // in place
  for (let j = 0; j < n; j++) {
    let s = L[j * n + j];
    for (let k = 0; k < j; k++) s -= L[j * n + k] * L[j * n + k];
    if (!(s > 0)) return null;
    const d = Math.sqrt(s); L[j * n + j] = d;
    for (let i = j + 1; i < n; i++) {
      let t = L[i * n + j];
      for (let k = 0; k < j; k++) t -= L[i * n + k] * L[j * n + k];
      L[i * n + j] = t / d;
    }
  }
  const x = Float64Array.from(b);
  for (let i = 0; i < n; i++) { let s = x[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * x[k]; x[i] = s / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * x[k]; x[i] = s / L[i * n + i]; }
  return x;
}

/**
 * Network resilience of Prasad & Park (2004) as coded in the Exeter benchmark (Wang et al. 2015):
 * I_n = Σ U_j q_j (H_j − H_j^min) / (Σ Q_r H_r + P_pump/γ − Σ q_j H_j^min), with nodal uniformity
 * U_j = Σ D_i / (n_j max D_i) over the open pipes (D > 0.01) incident to junction j.
 */
export function resilience(net, sol, Dlink, minHead, pumpTerm = 0) {
  const N = net.nodes.length, sum = new Float64Array(N), cnt = new Int32Array(N), mx = new Float64Array(N);
  net.links.forEach((ln, k) => {
    const d = Dlink[k];
    if (!(d > 0.01)) return;
    for (const n of [ln[2], ln[3]]) { sum[n] += d; cnt[n]++; if (d > mx[n]) mx[n] = d; }
  });
  let X = 0, Xmax = 0;
  for (let i = 0; i < N; i++) {
    const nd = net.nodes[i];
    if (nd[1] === 0) { const U = sum[i] / (cnt[i] * mx[i]); X += U * sol.demand[i] * (sol.head[i] - minHead[i]); Xmax -= sol.demand[i] * minHead[i]; }
    else Xmax -= sol.demand[i] * sol.head[i];
  }
  return X / (Xmax + pumpTerm);
}
