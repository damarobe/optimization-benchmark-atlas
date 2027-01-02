// Real-world benchmark problems — reference implementations.
// Convention: minimise f(x) subject to g_i(x) <= 0 and |h_j(x)| <= eps.
// Every evaluate() returns {f, g, h, aux}; `aux` carries physical quantities for visualisation.
import { solveTruss } from './fem.js';
import { forwardKinematics, position, rotation } from './kinematics.js';
import { solveTrussBanded } from './femband.js';
import { WDS_MODELS, WDS_OPTIONS, TRN_SPEC, BLA_SPEC } from './wds.js';
import { QPOWER_LAYERS } from './data/qpower-weights.js';
import { REACTIVITY_DATA } from './data/reactivity-data.js';
import { PORT2 } from './data/portfolio-port2.js';
import { TRUSS120D_RAW, TRUSS200D_RAW } from './data/bigtruss-geometry.js';

const sq = (v) => v * v;
const SQRT2 = Math.SQRT2;

// ---------------------------------------------------------------- Welded beam
const WB = { P: 6000, L: 14, E: 30e6, G: 12e6, tauMax: 13600, sigMax: 30000, dMax: 0.25 };
export function weldedBeamMechanics([h, l, t, b]) {
  const { P, L, E, G } = WB;
  const tau1 = P / (SQRT2 * h * l);
  const M = P * (L + l / 2);
  const R = Math.sqrt(sq(l) / 4 + sq((h + t) / 2));
  const J = 2 * (SQRT2 * h * l * (sq(l) / 12 + sq((h + t) / 2)));
  const tau2 = (M * R) / J;
  const tau = Math.sqrt(sq(tau1) + (2 * tau1 * tau2 * l) / (2 * R) + sq(tau2));
  const sigma = (6 * P * L) / (b * sq(t));
  const delta = (4 * P * L ** 3) / (E * t ** 3 * b);
  const Pc = ((4.013 * E * Math.sqrt((sq(t) * b ** 6) / 36)) / sq(L)) * (1 - (t / (2 * L)) * Math.sqrt(E / (4 * G)));
  return { tau1, tau2, tau, sigma, delta, Pc, M, R, J };
}

// ---------------------------------------------------------------- 10-bar truss model (in, kip, ksi)
export const TRUSS10 = {
  nodes: [[720, 360], [720, 0], [360, 360], [360, 0], [0, 360], [0, 0]],
  // Haftka & Gürdal numbering (0-based node indices)
  members: [[4, 2], [2, 0], [5, 3], [3, 1], [2, 3], [0, 1], [4, 3], [5, 2], [2, 1], [3, 0]],
  fixed: [8, 9, 10, 11],
  loads: { 3: -100, 7: -100 },
  E: 1e4,
  rho: 0.1, // lb/in^3
  sigmaMax: 25,
  dispMax: 2,
};

// ---------------------------------------------------------------- Economic load dispatch, 3 units with valve-point effect
export const ELD3 = {
  demand: 850,
  units: [
    { a: 561, b: 7.92, c: 0.001562, e: 300, f: 0.0315, pmin: 100, pmax: 600 },
    { a: 310, b: 7.85, c: 0.00194, e: 200, f: 0.042, pmin: 100, pmax: 400 },
    { a: 78, b: 7.97, c: 0.00482, e: 150, f: 0.063, pmin: 50, pmax: 200 },
  ],
};
export const unitCost = (u, P) => u.a + u.b * P + u.c * P * P + Math.abs(u.e * Math.sin(u.f * (u.pmin - P)));

// ---------------------------------------------------------------- Lennard-Jones
export function ljEnergy(x) {
  const n = x.length / 3;
  let E = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const r2 = sq(x[3 * i] - x[3 * j]) + sq(x[3 * i + 1] - x[3 * j + 1]) + sq(x[3 * i + 2] - x[3 * j + 2]);
      const ir6 = 1 / (r2 * r2 * r2);
      E += 4 * (ir6 * ir6 - ir6);
    }
  return E;
}
export function ljGradient(x) {
  const n = x.length / 3;
  const g = new Array(x.length).fill(0);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const d = [x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]];
      const r2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      const ir2 = 1 / r2, ir6 = ir2 * ir2 * ir2;
      const s = 4 * (-12 * ir6 * ir6 + 6 * ir6) * ir2; // dE/dr * 1/r
      for (let k = 0; k < 3; k++) { g[3 * i + k] += s * d[k]; g[3 * j + k] -= s * d[k]; }
    }
  return g;
}

// ---------------------------------------------------------------- FM sound synthesis (CEC 2011 P1)
export const FM_TARGET = [1.0, 5.0, -1.5, 4.8, 2.0, 4.9];
export function fmWave([a1, w1, a2, w2, a3, w3], t) {
  const th = (2 * Math.PI) / 100;
  return a1 * Math.sin(w1 * t * th + a2 * Math.sin(w2 * t * th + a3 * Math.sin(w3 * t * th)));
}

// ---------------------------------------------------------------- Polyphase radar code (CEC 2011 P5)
export function polyphasePhi(x) {
  const n = x.length, m = 2 * n - 1;
  const phi = new Array(2 * m).fill(0);
  const S = (lo, hi) => { let s = 0; for (let k = lo; k <= hi; k++) s += x[k - 1]; return s; };
  for (let i = 1; i <= n; i++) {
    let s = 0;
    for (let j = i; j <= n; j++) s += Math.cos(S(Math.abs(2 * i - j - 1) + 1, j));
    phi[2 * i - 2] = s;
  }
  for (let i = 1; i <= n - 1; i++) {
    let s = 0.5;
    for (let j = i + 1; j <= n; j++) s += Math.cos(S(Math.abs(2 * i - j) + 1, j));
    phi[2 * i - 1] = s;
  }
  for (let i = 0; i < m; i++) phi[m + i] = -phi[i];
  return phi;
}

// ---------------------------------------------------------------- Uniform linear antenna array, symmetric amplitude taper
export const ULA = { N: 16, d: 0.5, uSide: 0.2, samples: 801 };
/** Array factor magnitude for normalised direction u = sin(theta), symmetric weights w[0..N/2-1] (centre outwards). */
export function arrayFactor(w, u, d = ULA.d) {
  let s = 0;
  const kd = 2 * Math.PI * d * u;
  for (let n = 0; n < w.length; n++) s += 2 * w[n] * Math.cos((n + 0.5) * kd);
  return Math.abs(s);
}
export function peakSidelobeDb(w, uSide = ULA.uSide, samples = ULA.samples) {
  const a0 = arrayFactor(w, 0);
  if (a0 < 1e-12) return 0;
  let peak = 0;
  for (let k = 0; k < samples; k++) {
    const u = uSide + ((1 - uSide) * k) / (samples - 1);
    peak = Math.max(peak, arrayFactor(w, u));
  }
  return 20 * Math.log10(Math.max(peak / a0, 1e-12));
}
/** Dolph–Chebyshev weights for an even N-element array with sidelobe level R (dB), returned centre-outwards & normalised. */
export function dolphChebyshev(N, RdB) {
  const R = 10 ** (RdB / 20), m = N - 1;
  const x0 = Math.cosh(Math.acosh(R) / m);
  const T = (x) => (Math.abs(x) <= 1 ? Math.cos(m * Math.acos(x)) : Math.sign(x) ** m * Math.cosh(m * Math.acosh(Math.abs(x))));
  const w = [];
  for (let n = 0; n < N; n++) {
    let re = 0;
    for (let k = 0; k < N; k++) {
      const psi = (2 * Math.PI * k) / N;
      const P = T(x0 * Math.cos(psi / 2));
      const ang = ((N - 1) * psi) / 2 - n * psi;
      re += P * Math.cos(ang);
    }
    w.push(re / N);
  }
  const half = w.slice(N / 2); // centre outwards
  const mx = Math.max(...half.map(Math.abs));
  return half.map((v) => v / mx);
}

// ---------------------------------------------------------------- IK target (UR5)
export const IK_TARGET_Q = [0.4, -1.1, 1.3, -0.9, -1.4, 0.6];
const IK_T = forwardKinematics(IK_TARGET_Q)[6];
export const IK_TARGET = { p: position(IK_T), R: rotation(IK_T), lc: 0.1 };

// ============================================================================ Registry
const P = {};
const def = (o) => { P[o.id] = o; return o; };

def({
  id: 'weldedbeam', name: 'Welded beam design', category: 'Structural', dim: 4,
  vars: [['h', 'weld thickness', 'in'], ['l', 'weld length', 'in'], ['t', 'bar height', 'in'], ['b', 'bar thickness', 'in']],
  lower: [0.1, 0.1, 0.1, 0.1], upper: [2, 10, 10, 2],
  best: { x: [0.20572964, 3.47048867, 9.03662391, 0.20572964], f: 1.72485231, source: 'Coello Coello (2000); widely reproduced' },
  evaluate(x) {
    const [h, l, t, b] = x;
    const m = weldedBeamMechanics(x);
    const f = 1.10471 * h * h * l + 0.04811 * t * b * (14 + l);
    const g = [
      m.tau - WB.tauMax, m.sigma - WB.sigMax, h - b,
      0.10471 * h * h + 0.04811 * t * b * (14 + l) - 5, 0.125 - h,
      m.delta - WB.dMax, WB.P - m.Pc,
    ];
    return { f, g, h: [], aux: { ...m, ratios: { tau: m.tau / WB.tauMax, sigma: m.sigma / WB.sigMax, delta: m.delta / WB.dMax, buckling: WB.P / m.Pc } } };
  },
  gScale: [13600, 30000, 1, 5, 0.125, 0.25, 6000],
  constraintNames: ['shear stress', 'bending stress', 'h ≤ b', 'cost cap', 'h ≥ 0.125', 'end deflection', 'buckling load'],
});

def({
  id: 'pressurevessel', name: 'Pressure vessel design', category: 'Structural', dim: 4,
  vars: [['T_s', 'shell thickness', 'in'], ['T_h', 'head thickness', 'in'], ['R', 'inner radius', 'in'], ['L', 'cylinder length', 'in']],
  lower: [0.0625, 0.0625, 10, 10], upper: [6.1875, 6.1875, 200, 200],
  discrete: { 0: 0.0625, 1: 0.0625 },
  best: { x: [0.8125, 0.4375, 42.0984456, 176.6365958], f: 6059.714335, source: 'Kannan & Kramer (1994) formulation; best value reported by Coello Coello & Mezura-Montes (2002)' },
  evaluate(x) {
    const [Ts, Th, R, L] = x;
    const f = 0.6224 * Ts * R * L + 1.7781 * Th * R * R + 3.1661 * Ts * Ts * L + 19.84 * Ts * Ts * R;
    const V = Math.PI * R * R * L + (4 / 3) * Math.PI * R ** 3;
    const g = [-Ts + 0.0193 * R, -Th + 0.00954 * R, -V + 1296000, L - 240];
    return { f, g, h: [], aux: { volume: V, costParts: [0.6224 * Ts * R * L, 1.7781 * Th * R * R, 3.1661 * Ts * Ts * L, 19.84 * Ts * Ts * R] } };
  },
  gScale: [1, 0.5, 1296000, 240],
  constraintNames: ['shell hoop stress (ASME)', 'head stress (ASME)', 'volume ≥ 1 296 000 in³', 'length ≤ 240 in'],
});

def({
  id: 'springdesign', name: 'Tension/compression spring design', category: 'Structural', dim: 3,
  vars: [['d', 'wire diameter', 'in'], ['D', 'mean coil diameter', 'in'], ['N', 'active coils', '–']],
  lower: [0.05, 0.25, 2], upper: [2, 1.3, 15],
  best: { x: [0.05168906, 0.35671773, 11.28896595], f: 0.012665233, source: 'Arora (1989); Coello Coello (2000)' },
  evaluate([d, D, N]) {
    const f = (N + 2) * D * d * d;
    const g = [
      1 - (D ** 3 * N) / (71785 * d ** 4),
      (4 * D * D - d * D) / (12566 * (D * d ** 3 - d ** 4)) + 1 / (5108 * d * d) - 1,
      1 - (140.45 * d) / (D * D * N),
      (D + d) / 1.5 - 1,
    ];
    return { f, g, h: [], aux: { index: D / d } };
  },
  constraintNames: ['minimum deflection', 'shear stress', 'surge frequency', 'outside diameter'],
});

def({
  id: 'threebartruss', name: 'Three-bar truss design', category: 'Structural', dim: 2,
  vars: [['A_1', 'outer bar area', 'cm²'], ['A_2', 'centre bar area', 'cm²']],
  lower: [0, 0], upper: [1, 1],
  best: { x: [0.78867513, 0.40824829], f: 263.8958434, source: 'Ray & Saini (2001); analytic optimum' },
  evaluate([A1, A2]) {
    const l = 100, Pl = 2, s = 2;
    const den = SQRT2 * A1 * A1 + 2 * A1 * A2;
    const f = (2 * SQRT2 * A1 + A2) * l;
    const s1 = ((SQRT2 * A1 + A2) / den) * Pl, s2 = (A2 / den) * Pl, s3 = (1 / (A1 + SQRT2 * A2)) * Pl;
    return { f, g: [s1 - s, s2 - s, s3 - s], h: [], aux: { stress: [s1, s2, s3] } };
  },
  gScale: [2, 2, 2],
  constraintNames: ['stress bar 1', 'stress bar 2', 'stress bar 3'],
});

def({
  id: 'speedreducer', name: 'Speed reducer (Golinski) design', category: 'Mechanical', dim: 7,
  vars: [['b', 'face width', 'cm'], ['m', 'tooth module', 'cm'], ['z', 'pinion teeth', '–'], ['l_1', 'shaft 1 bearing span', 'cm'], ['l_2', 'shaft 2 bearing span', 'cm'], ['d_1', 'shaft 1 diameter', 'cm'], ['d_2', 'shaft 2 diameter', 'cm']],
  lower: [2.6, 0.7, 17, 7.3, 7.3, 2.9, 5.0], upper: [3.6, 0.8, 28, 8.3, 8.3, 3.9, 5.5],
  discrete: { 2: 1 },
  best: { x: [3.5, 0.7, 17, 7.3, 7.71531991, 3.35021467, 5.28665446], f: 2994.4710639, source: 'Golinski (1973) model; design reported by Mezura-Montes & Coello Coello (2005)' },
  evaluate([x1, x2, x3, x4, x5, x6, x7]) {
    const f = 0.7854 * x1 * x2 * x2 * (3.3333 * x3 * x3 + 14.9334 * x3 - 43.0934) - 1.508 * x1 * (x6 * x6 + x7 * x7) + 7.4777 * (x6 ** 3 + x7 ** 3) + 0.7854 * (x4 * x6 * x6 + x5 * x7 * x7);
    const g = [
      27 / (x1 * x2 * x2 * x3) - 1,
      397.5 / (x1 * x2 * x2 * x3 * x3) - 1,
      (1.93 * x4 ** 3) / (x2 * x3 * x6 ** 4) - 1,
      (1.93 * x5 ** 3) / (x2 * x3 * x7 ** 4) - 1,
      Math.sqrt(sq((745 * x4) / (x2 * x3)) + 16.9e6) / (110 * x6 ** 3) - 1,
      Math.sqrt(sq((745 * x5) / (x2 * x3)) + 157.5e6) / (85 * x7 ** 3) - 1,
      (x2 * x3) / 40 - 1, (5 * x2) / x1 - 1, x1 / (12 * x2) - 1,
      (1.5 * x6 + 1.9) / x4 - 1, (1.1 * x7 + 1.9) / x5 - 1,
    ];
    return { f, g, h: [], aux: {} };
  },
  constraintNames: ['tooth bending', 'surface (contact) stress', 'shaft 1 deflection', 'shaft 2 deflection', 'shaft 1 stress', 'shaft 2 stress', 'space: m·z ≤ 40', 'width/module ≥ 5', 'width/module ≤ 12', 'shaft 1 design rule', 'shaft 2 design rule'],
});

def({
  id: 'geartrain', name: 'Gear train design', category: 'Mechanical', dim: 4,
  vars: [['T_a', 'teeth, gear A', '–'], ['T_b', 'teeth, gear B', '–'], ['T_d', 'teeth, gear D', '–'], ['T_f', 'teeth, gear F', '–']],
  lower: [12, 12, 12, 12], upper: [60, 60, 60, 60],
  discrete: { 0: 1, 1: 1, 2: 1, 3: 1 },
  best: { x: [43, 16, 19, 49], f: 2.700857148e-12, source: 'Sandgren (1990)' },
  evaluate([Ta, Tb, Td, Tf]) {
    const ratio = (Tb * Td) / (Ta * Tf);
    return { f: sq(1 / 6.931 - ratio), g: [], h: [], aux: { ratio, target: 1 / 6.931 } };
  },
  constraintNames: [],
});

def({
  id: 'cantileverbeam', name: 'Stepped cantilever beam', category: 'Structural', dim: 5,
  vars: [['x_1', 'section 1 width', 'cm'], ['x_2', 'section 2 width', 'cm'], ['x_3', 'section 3 width', 'cm'], ['x_4', 'section 4 width', 'cm'], ['x_5', 'section 5 width', 'cm']],
  lower: [0.01, 0.01, 0.01, 0.01, 0.01], upper: [100, 100, 100, 100, 100],
  best: { x: [6.01601587, 5.30917384, 4.49432889, 3.50147491, 2.15266528], f: 1.33995636, source: 'Fleury & Braibant (1986); Chickermane & Gea (1996)' },
  evaluate(x) {
    const c = [61, 37, 19, 7, 1];
    const f = 0.0624 * x.reduce((a, v) => a + v, 0);
    const terms = c.map((ci, i) => ci / x[i] ** 3);
    return { f, g: [terms.reduce((a, v) => a + v, 0) - 1], h: [], aux: { terms } };
  },
  constraintNames: ['tip deflection'],
});

def({
  id: 'truss10', name: '10-bar planar truss sizing', category: 'Structural', dim: 10,
  vars: Array.from({ length: 10 }, (_, i) => [`A_{${i + 1}}`, `area, member ${i + 1}`, 'in²']),
  lower: new Array(10).fill(0.1), upper: new Array(10).fill(35),
  best: { x: [30.5218, 0.1, 23.1999, 15.2229, 0.1, 0.5514, 7.4572, 21.0364, 21.5284, 0.1], f: 5060.85, source: 'Haftka & Gürdal (1992), case 1 (continuous)' },
  evaluate(A) {
    const T = TRUSS10;
    const r = solveTruss(T, A);
    const f = r.length.reduce((s, L, e) => s + T.rho * L * A[e], 0);
    const g = [
      ...r.stress.map((s) => Math.abs(s) / T.sigmaMax - 1),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.abs(r.u[k]) / T.dispMax - 1),
    ];
    return { f, g, h: [], aux: r };
  },
  constraintNames: [...Array.from({ length: 10 }, (_, i) => `stress, member ${i + 1}`), ...['u1', 'v1', 'u2', 'v2', 'u3', 'v3', 'u4', 'v4'].map((s) => `displacement ${s}`)],
});

def({
  id: 'himmelblau', name: "Himmelblau's nonlinear problem", category: 'Process', dim: 5,
  vars: [['x_1', 'process variable 1', '–'], ['x_2', 'process variable 2', '–'], ['x_3', 'process variable 3', '–'], ['x_4', 'process variable 4', '–'], ['x_5', 'process variable 5', '–']],
  lower: [78, 33, 27, 27, 27], upper: [102, 45, 45, 45, 45],
  best: { x: [78, 33, 29.9952560256815985, 45, 36.7758129057882073], f: -30665.538671783317, source: 'Himmelblau (1972); CEC 2006 g04' },
  evaluate([x1, x2, x3, x4, x5]) {
    const f = 5.3578547 * x3 * x3 + 0.8356891 * x1 * x5 + 37.293239 * x1 - 40792.141;
    const G1 = 85.334407 + 0.0056858 * x2 * x5 + 0.0006262 * x1 * x4 - 0.0022053 * x3 * x5;
    const G2 = 80.51249 + 0.0071317 * x2 * x5 + 0.0029955 * x1 * x2 + 0.0021813 * x3 * x3;
    const G3 = 9.300961 + 0.0047026 * x3 * x5 + 0.0012547 * x1 * x3 + 0.0019085 * x3 * x4;
    return { f, g: [G1 - 92, -G1, 90 - G2, G2 - 110, 20 - G3, G3 - 25], h: [], aux: { G: [G1, G2, G3] } };
  },
  gScale: [92, 92, 90, 110, 20, 25],
  constraintNames: ['G₁ ≤ 92', 'G₁ ≥ 0', 'G₂ ≥ 90', 'G₂ ≤ 110', 'G₃ ≥ 20', 'G₃ ≤ 25'],
});

def({
  id: 'eld3', name: 'Economic load dispatch (3 units, valve-point)', category: 'Power systems', dim: 2,
  vars: [['P_1', 'output, unit 1', 'MW'], ['P_2', 'output, unit 2', 'MW']],
  lower: [100, 100], upper: [600, 400],
  best: { x: [300.2669, 400.0], f: 8234.07, source: 'Walters & Sheble (1993); best value widely reported in later work' },
  evaluate([P1, P2]) {
    const U = ELD3.units;
    const P3 = ELD3.demand - P1 - P2; // slack (reference) unit closes the power balance exactly
    const P = [P1, P2, P3];
    const cost = P.map((p, i) => unitCost(U[i], p));
    return { f: cost[0] + cost[1] + cost[2], g: [U[2].pmin - P3, P3 - U[2].pmax], h: [], aux: { P, cost } };
  },
  gScale: [50, 200],
  constraintNames: ['slack unit P₃ ≥ 50 MW', 'slack unit P₃ ≤ 200 MW'],
});

def({
  id: 'lennardjones', name: 'Lennard-Jones atomic cluster (13 atoms)', category: 'Chemistry', dim: 39,
  vars: Array.from({ length: 39 }, (_, i) => [`${'xyz'[i % 3]}_{${Math.floor(i / 3) + 1}}`, `atom ${Math.floor(i / 3) + 1}, ${'xyz'[i % 3]}`, 'σ']),
  lower: new Array(39).fill(-2), upper: new Array(39).fill(2),
  best: { x: null, f: -44.326801, source: 'Wales & Doye (1997), Cambridge Cluster Database' },
  evaluate(x) { return { f: ljEnergy(x), g: [], h: [], aux: {} }; },
  constraintNames: [],
});

def({
  id: 'fmsynth', name: 'FM sound-wave parameter estimation', category: 'Signal processing', dim: 6,
  vars: [['a_1', 'carrier amplitude', '–'], ['\\omega_1', 'carrier frequency', '–'], ['a_2', 'modulation index 1', '–'], ['\\omega_2', 'modulator 1 frequency', '–'], ['a_3', 'modulation index 2', '–'], ['\\omega_3', 'modulator 2 frequency', '–']],
  lower: new Array(6).fill(-6.4), upper: new Array(6).fill(6.35),
  best: { x: FM_TARGET, f: 0, source: 'Das & Suganthan (2010), CEC 2011 problem 1' },
  evaluate(x) {
    let f = 0;
    for (let t = 0; t <= 100; t++) f += sq(fmWave(x, t) - fmWave(FM_TARGET, t));
    return { f, g: [], h: [], aux: {} };
  },
  constraintNames: [],
});

def({
  id: 'polyphase', name: 'Spread-spectrum radar polyphase code design', category: 'Signal processing', dim: 20,
  vars: Array.from({ length: 20 }, (_, i) => [`x_{${i + 1}}`, `phase difference ${i + 1}`, 'rad']),
  lower: new Array(20).fill(0), upper: new Array(20).fill(2 * Math.PI),
  best: { x: null, f: null, source: 'Das & Suganthan (2010), CEC 2011 problem 7; no proven optimum' },
  evaluate(x) { const phi = polyphasePhi(x); return { f: Math.max(...phi), g: [], h: [], aux: { phi } }; },
  constraintNames: [],
});

def({
  id: 'antennaula', name: 'Linear antenna array sidelobe suppression', category: 'Electromagnetics', dim: 8,
  vars: Array.from({ length: 8 }, (_, i) => [`w_{${i + 1}}`, `excitation, element pair ${i + 1}`, '–']),
  lower: new Array(8).fill(0), upper: new Array(8).fill(1),
  best: { x: null, f: null, source: 'Atlas variant; Dolph (1946) gives the equiripple comparator' },
  evaluate(w) { return { f: peakSidelobeDb(w), g: [], h: [], aux: {} }; },
  constraintNames: [],
});

def({
  id: 'ik6dof', name: 'Inverse kinematics of a 6-DOF arm (UR5)', category: 'Robotics', dim: 6,
  vars: Array.from({ length: 6 }, (_, i) => [`q_${i + 1}`, `joint ${i + 1} angle`, 'rad']),
  lower: new Array(6).fill(-Math.PI), upper: new Array(6).fill(Math.PI),
  best: { x: IK_TARGET_Q, f: 0, source: 'Atlas instance; target pose generated from a known configuration' },
  evaluate(q) {
    const frames = forwardKinematics(q);
    const T = frames[6];
    const p = position(T), R = rotation(T);
    const ep = sq(p[0] - IK_TARGET.p[0]) + sq(p[1] - IK_TARGET.p[1]) + sq(p[2] - IK_TARGET.p[2]);
    let eR = 0;
    for (let k = 0; k < 9; k++) eR += sq(R[k] - IK_TARGET.R[k]);
    return { f: ep + IK_TARGET.lc ** 2 * eR, g: [], h: [], aux: { frames, posErr: Math.sqrt(ep), rotErr: Math.sqrt(eR) } };
  },
  constraintNames: [],
});

// ============================================================================ Batch 1 (v1.1)

// ---------------------------------------------------------------- 25-bar space truss (in, kip, ksi)
export const TRUSS25 = {
  nodes: [[-37.5, 0, 200], [37.5, 0, 200], [-37.5, 37.5, 100], [37.5, 37.5, 100], [37.5, -37.5, 100], [-37.5, -37.5, 100], [-100, 100, 0], [100, 100, 0], [100, -100, 0], [-100, -100, 0]],
  members: [[1, 2], [1, 4], [2, 3], [1, 5], [2, 6], [2, 4], [2, 5], [1, 3], [1, 6], [3, 6], [4, 5], [3, 4], [5, 6], [3, 10], [6, 7], [4, 9], [5, 8], [3, 8], [4, 7], [6, 9], [5, 10], [3, 7], [4, 8], [5, 9], [6, 10]].map(([a, b]) => [a - 1, b - 1]),
  group: [0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7],
  fixed: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  cases: [
    { 0: 1, 1: 10, 2: -5, 4: 10, 5: -5, 6: 0.5, 15: 0.5 },
    { 1: 20, 2: -5, 4: -20, 5: -5 },
  ],
  E: 1e4, rho: 0.1, sigmaT: 40, dispMax: 0.35,
  sigmaC: [35.092, 11.59, 17.305, 35.092, 35.092, 6.759, 6.959, 11.082],
};

// ---------------------------------------------------------------- Haverly pooling problem
export const HAVERLY = { sulfur: { A: 3, B: 1, C: 2 }, limits: { X: 2.5, Y: 1.5 }, price: { A: 6, B: 16, C: 10, X: 9, Y: 15 }, demand: { X: 100, Y: 200 } };

def({
  id: 'heatexchanger', name: 'Heat exchanger network design', category: 'Process', dim: 8,
  vars: [['x_1', 'area, exchanger 1', 'ft²'], ['x_2', 'area, exchanger 2', 'ft²'], ['x_3', 'area, exchanger 3', 'ft²'], ['x_4', 'cold stream temperature after exchanger 1', '°F'], ['x_5', 'cold stream temperature after exchanger 2', '°F'], ['x_6', 'hot stream 1 outlet temperature', '°F'], ['x_7', 'hot stream 2 outlet temperature', '°F'], ['x_8', 'hot stream 3 outlet temperature', '°F']],
  lower: [100, 1000, 1000, 10, 10, 10, 10, 10], upper: [10000, 10000, 10000, 1000, 1000, 1000, 1000, 1000],
  best: { x: [579.306377869, 1359.97093752, 5109.97070514, 182.017673978, 295.601171794, 217.982326022, 286.416502183, 395.601171794], f: 7049.24802052867, source: 'Avriel & Williams (1971); CEC 2006 g10 (Liang et al., 2006)' },
  evaluate(x) {
    const [x1, x2, x3, x4, x5, x6, x7, x8] = x;
    const g = [
      -1 + 0.0025 * (x4 + x6), -1 + 0.0025 * (x5 + x7 - x4), -1 + 0.01 * (x8 - x5),
      -x1 * x6 + 833.33252 * x4 + 100 * x1 - 83333.333, -x2 * x7 + 1250 * x5 + x2 * x4 - 1250 * x4, -x3 * x8 + 1250000 + x3 * x5 - 2500 * x5,
    ];
    return { f: x1 + x2 + x3, g, h: [], aux: { T: [100, x4, x5, 500] } };
  },
  gScale: [1, 1, 1, 83333.333, 1250000, 1250000],
  constraintNames: ['balance, hot stream 1', 'balance, hot stream 2', 'balance, hot stream 3', 'duty, exchanger 1', 'duty, exchanger 2', 'duty, exchanger 3'],
});

def({
  id: 'tubularcolumn', name: 'Tubular column design', category: 'Structural', dim: 2,
  vars: [['d', 'mean diameter', 'cm'], ['t', 'wall thickness', 'cm']],
  lower: [2, 0.2], upper: [14, 0.8],
  best: { x: [5.45115623425, 0.291965477139], f: 26.5313278799, source: 'Rao (2009), Example 1.1; optimum (both stress constraints active) computed by the atlas with SQP' },
  evaluate([d, t]) {
    const P = 2500, sy = 500, E = 0.85e6, L = 250;
    const sigma = P / (Math.PI * d * t);
    const sigmaCr = (Math.PI ** 2 * E * (d * d + t * t)) / (8 * L * L);
    return { f: 9.82 * d * t + 2 * d, g: [sigma / sy - 1, sigma / sigmaCr - 1], h: [], aux: { sigma, sigmaCr, sy } };
  },
  constraintNames: ['yield stress', 'Euler buckling stress'],
});

def({
  id: 'ibeam', name: 'I-beam vertical deflection', category: 'Structural', dim: 4,
  vars: [['b', 'flange width', 'cm'], ['h', 'section height', 'cm'], ['t_w', 'web thickness', 'cm'], ['t_f', 'flange thickness', 'cm']],
  lower: [10, 10, 0.9, 0.9], upper: [50, 80, 5, 5],
  best: { x: [50, 80, 0.9, 2.32179226069], f: 0.0130741189052, source: 'Gandomi, Yang & Alavi (2013)' },
  evaluate([b, h, tw, tf]) {
    const I = (tw * (h - 2 * tf) ** 3) / 12 + (b * tf ** 3) / 6 + 2 * b * tf * ((h - tf) / 2) ** 2;
    const area = 2 * b * tf + tw * (h - 2 * tf);
    const s1 = (18 * h * 1e4) / (tw * (h - 2 * tf) ** 3 + 2 * b * tf * (4 * tf * tf + 3 * h * (h - 2 * tf)));
    const s2 = (15 * b * 1e3) / ((h - 2 * tf) * tw ** 3 + 2 * tf * b ** 3);
    return { f: 5000 / I, g: [area - 300, s1 + s2 - 6], h: [], aux: { I, area, s1, s2 } };
  },
  gScale: [300, 6],
  constraintNames: ['cross-section area ≤ 300 cm²', 'bending stress ≤ 6 kN/cm²'],
});

def({
  id: 'haverly', name: "Haverly's pooling problem", category: 'Process', dim: 10,
  vars: [['x_1', 'flow of crude A to the pool', 'bbl/d'], ['x_2', 'flow of crude B to the pool', 'bbl/d'], ['x_3', 'pool → product X', 'bbl/d'], ['x_4', 'pool → product Y', 'bbl/d'], ['x_5', 'product X total', 'bbl/d'], ['x_6', 'flow of crude C (bypass)', 'bbl/d'], ['x_7', 'crude C → product X', 'bbl/d'], ['x_8', 'crude C → product Y', 'bbl/d'], ['x_9', 'product Y total', 'bbl/d'], ['x_{10}', 'sulfur quality in the pool', '%']],
  lower: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], upper: [300, 300, 300, 300, 100, 300, 100, 200, 200, 3],
  best: { x: [0, 100, 0, 100, 0, 100, 0, 100, 200, 1], f: -400, source: 'Haverly (1978); Floudas et al. (1999)' },
  evaluate(x) {
    const [x1, x2, x3, x4, x5, x6, x7, x8, x9, q] = x;
    const f = 6 * x1 + 16 * x2 + 10 * x6 - 9 * x5 - 15 * x9;
    const h = [x1 + x2 - x3 - x4, x3 + x7 - x5, x4 + x8 - x9, x7 + x8 - x6, q * (x3 + x4) - 3 * x1 - x2];
    const g = [q * x3 + 2 * x7 - 2.5 * x5, q * x4 + 2 * x8 - 1.5 * x9];
    return { f, g, h, aux: { q } };
  },
  gScale: [100, 100],
  constraintNames: ['sulfur in product X ≤ 2.5 %', 'sulfur in product Y ≤ 1.5 %'],
  equalityNames: ['pool mass balance', 'product X balance', 'product Y balance', 'crude C split', 'pool sulfur balance'],
});

def({
  id: 'carsideimpact', name: 'Car side-impact design', category: 'Automotive', dim: 11,
  vars: [['x_1', 'B-pillar inner thickness', 'mm'], ['x_2', 'B-pillar reinforcement thickness', 'mm'], ['x_3', 'floor side inner thickness', 'mm'], ['x_4', 'cross-member thickness', 'mm'], ['x_5', 'door beam thickness', 'mm'], ['x_6', 'door belt-line reinforcement thickness', 'mm'], ['x_7', 'roof rail thickness', 'mm'], ['x_8', 'B-pillar inner material', 'GPa·10⁻³'], ['x_9', 'floor side inner material', 'GPa·10⁻³'], ['x_{10}', 'barrier height', 'mm'], ['x_{11}', 'barrier hitting position', 'mm']],
  lower: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.192, 0.192, -30, -30], upper: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 0.345, 0.345, 30, 30],
  choices: { 7: [0.192, 0.345], 8: [0.192, 0.345] },
  best: { x: [0.5, 1.11636560818, 0.5, 1.30219715525, 0.5, 1.5, 0.5, 0.345, 0.345, -19.5615262686, 2.8e-5], f: 22.8429691991, source: 'Gu et al. (2001) model; optimum as reported by Gandomi, Yang & Alavi (2013), re-verified by the atlas with SQP' },
  evaluate(x) {
    const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11] = x;
    const f = 1.98 + 4.9 * x1 + 6.67 * x2 + 6.98 * x3 + 4.01 * x4 + 1.78 * x5 + 2.73 * x7;
    const r = [
      1.16 - 0.3717 * x2 * x4 - 0.00931 * x2 * x10 - 0.484 * x3 * x9 + 0.01343 * x6 * x10,
      0.261 - 0.0159 * x1 * x2 - 0.188 * x1 * x8 - 0.019 * x2 * x7 + 0.0144 * x3 * x5 + 0.0008757 * x5 * x10 + 0.08045 * x6 * x9 + 0.00139 * x8 * x11 + 0.00001575 * x10 * x11,
      0.214 + 0.00817 * x5 - 0.131 * x1 * x8 - 0.0704 * x1 * x9 + 0.03099 * x2 * x6 - 0.018 * x2 * x7 + 0.0208 * x3 * x8 + 0.121 * x3 * x9 - 0.00364 * x5 * x6 + 0.0007715 * x5 * x10 - 0.0005354 * x6 * x10 + 0.00121 * x8 * x11,
      0.074 - 0.061 * x2 - 0.163 * x3 * x8 + 0.001232 * x3 * x10 - 0.166 * x7 * x9 + 0.227 * x2 * x2,
      28.98 + 3.818 * x3 - 4.2 * x1 * x2 + 0.0207 * x5 * x10 + 6.63 * x6 * x9 - 7.7 * x7 * x8 + 0.32 * x9 * x10,
      33.86 + 2.95 * x3 + 0.1792 * x10 - 5.057 * x1 * x2 - 11.0 * x2 * x8 - 0.0215 * x5 * x10 - 9.98 * x7 * x8 + 22.0 * x8 * x9,
      46.36 - 9.9 * x2 - 12.9 * x1 * x8 + 0.1107 * x3 * x10,
      4.72 - 0.5 * x4 - 0.19 * x2 * x3 - 0.0122 * x4 * x10 + 0.009325 * x6 * x10 + 0.000191 * x11 * x11,
      10.58 - 0.674 * x1 * x2 - 1.95 * x2 * x8 + 0.02054 * x3 * x10 - 0.0198 * x4 * x10 + 0.028 * x6 * x10,
      16.45 - 0.489 * x3 * x7 - 0.843 * x5 * x6 + 0.0432 * x9 * x10 - 0.0556 * x9 * x11 - 0.000786 * x11 * x11,
    ];
    const lim = [1, 0.32, 0.32, 0.32, 32, 32, 32, 4, 9.9, 15.7];
    return { f, g: r.map((v, k) => v - lim[k]), h: [], aux: { responses: r, limits: lim } };
  },
  gScale: [1, 0.32, 0.32, 0.32, 32, 32, 32, 4, 9.9, 15.7],
  constraintNames: ['abdomen load ≤ 1 kN', 'viscous criterion, upper rib ≤ 0.32 m/s', 'viscous criterion, middle rib ≤ 0.32 m/s', 'viscous criterion, lower rib ≤ 0.32 m/s', 'upper rib deflection ≤ 32 mm', 'middle rib deflection ≤ 32 mm', 'lower rib deflection ≤ 32 mm', 'pubic symphysis force ≤ 4 kN', 'B-pillar velocity ≤ 9.9 m/s', 'front-door velocity ≤ 15.7 m/s'],
});

def({
  id: 'truss25', name: '25-bar space truss (transmission tower)', category: 'Structural', dim: 8,
  vars: Array.from({ length: 8 }, (_, i) => [`A_{${i + 1}}`, `area, member group ${i + 1}`, 'in²']),
  lower: new Array(8).fill(0.01), upper: new Array(8).fill(3.4),
  best: { x: [0.01, 1.98704257401, 2.99348124703, 0.01, 0.01, 0.683961921445, 1.6768911365, 2.66214050016], f: 545.162710241, source: 'Atlas DE, 120 000 evaluations; Schutte & Groenwold (2003) report 545.21 lb for the same model' },
  evaluate(a) {
    const T = TRUSS25;
    const A = T.group.map((k) => a[k]);
    const g = [];
    let f = 0, sols = [];
    for (const loads of T.cases) {
      const r = solveTruss({ nodes: T.nodes, members: T.members, fixed: T.fixed, loads, E: T.E }, A);
      f = r.length.reduce((s, L, e) => s + T.rho * L * A[e], 0);
      g.push(...r.stress.map((s, e) => (s >= 0 ? s / T.sigmaT : -s / T.sigmaC[T.group[e]]) - 1), ...r.u.slice(0, 18).map((u) => Math.abs(u) / T.dispMax - 1));
      sols.push(r);
    }
    return { f, g, h: [], aux: { cases: sols, A } };
  },
  constraintNames: [1, 2].flatMap((c) => [...Array.from({ length: 25 }, (_, e) => `case ${c}: stress, member ${e + 1}`), ...Array.from({ length: 18 }, (_, k) => `case ${c}: node ${Math.floor(k / 3) + 1} ${'xyz'[k % 3]}-displacement`)]),
});

// ============================================================================ Batch 2 (v1.2)

// ---------------------------------------------------------------- 72-bar space truss (in, kip, ksi)
export const TRUSS72 = (() => {
  const sq = [[0, 0], [120, 0], [120, 120], [0, 120]];
  const nodes = [];
  for (let lv = 0; lv < 5; lv++) for (const [x, y] of sq) nodes.push([x, y, 240 - 60 * lv]);
  const members = [], group = [];
  for (let s = 0; s < 4; s++) {
    const a = 4 * s, b = 4 * s + 4, G = 4 * s;
    for (let k = 0; k < 4; k++) { members.push([a + k, b + k]); group.push(G); }
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; members.push([a + k, b + k2]); group.push(G + 1); members.push([a + k2, b + k]); group.push(G + 1); }
    for (let k = 0; k < 4; k++) { members.push([a + k, a + ((k + 1) % 4)]); group.push(G + 2); }
    members.push([a, a + 2]); group.push(G + 3); members.push([a + 1, a + 3]); group.push(G + 3);
  }
  const fixed = [];
  for (let n = 16; n < 20; n++) fixed.push(3 * n, 3 * n + 1, 3 * n + 2);
  return { nodes, members, group, fixed, cases: [{ 0: 5, 1: 5, 2: -5 }, { 2: -5, 5: -5, 8: -5, 11: -5 }], E: 1e4, rho: 0.1, sigmaMax: 25, dispMax: 0.25 };
})();

def({
  id: 'gascycle', name: 'Gas transmission compressor design', category: 'Process', dim: 4,
  vars: [['x_1', 'distance between compressor stations', 'mi'], ['x_2', 'compression ratio', '–'], ['x_3', 'pipe inside diameter', 'in'], ['x_4', 'flow-related design variable', '–']],
  lower: [20, 1, 20, 0.1], upper: [50, 10, 50, 60],
  best: { x: [50, 1.17828395226, 24.5925899134, 0.388353072154], f: 2964895.41734, source: 'Beightler & Phillips (1976); CEC 2020 RC29 (Kumar et al., 2020)' },
  evaluate([x1, x2, x3, x4]) {
    const parts = [8.61e5 * Math.sqrt(x1) * x2 * x3 ** (-2 / 3) / Math.sqrt(x4), 3.69e4 * x3, (7.72e8 / x1) * x2 ** 0.219, -765.43e6 / x1];
    return { f: parts[0] + parts[1] + parts[2] + parts[3], g: [x4 / (x2 * x2) + 1 / (x2 * x2) - 1], h: [], aux: { parts } };
  },
  constraintNames: ['compression-ratio / flow limit'],
});

def({
  id: 'reactornetwork', name: 'Reactor network design', category: 'Process', dim: 6,
  vars: [['x_1', 'concentration of A, reactor 1 outlet', 'mol/L'], ['x_2', 'concentration of A, reactor 2 outlet', 'mol/L'], ['x_3', 'concentration of B, reactor 1 outlet', 'mol/L'], ['x_4', 'concentration of B, reactor 2 outlet', 'mol/L'], ['x_5', 'residence time, reactor 1', 's'], ['x_6', 'residence time, reactor 2', 's']],
  lower: [0, 0, 0, 0, 1e-5, 1e-5], upper: [1, 1, 1, 1, 16, 16],
  best: null,
  evaluate(x) {
    const [x1, x2, x3, x4, x5, x6] = x;
    const k1 = 0.09755988, k2 = 0.99 * k1, k3 = 0.0391908, k4 = 0.9 * k3;
    const h = [x1 + k1 * x1 * x5 - 1, x2 - x1 + k2 * x2 * x6, x3 + x1 + k3 * x3 * x5 - 1, x4 - x3 + x2 - x1 + k4 * x4 * x6];
    return { f: -x4, g: [Math.sqrt(x5) + Math.sqrt(x6) - 4], h, aux: {} };
  },
  gScale: [4],
  constraintNames: ['volume budget √τ₁ + √τ₂ ≤ 4'],
  equalityNames: ['A balance, reactor 1', 'A balance, reactor 2', 'B balance, reactor 1', 'B balance, reactor 2'],
});

// ---------------------------------------------------------------- 17-bar planar cantilever truss (in, kip, ksi)
export const TRUSS17 = {
  nodes: [[0, 0], [0, 100], [100, 0], [100, 100], [200, 0], [200, 100], [300, 0], [300, 100], [400, 0]],
  members: [[0, 2], [2, 4], [4, 6], [6, 8], [1, 3], [3, 5], [5, 7], [2, 3], [4, 5], [6, 7], [0, 3], [1, 2], [2, 5], [3, 4], [4, 7], [5, 6], [7, 8]],
  fixed: [0, 1, 2, 3],
  loads: { 17: -100 },
  E: 3e4, rho: 0.268, sigmaMax: 50, dispMax: 2,
};

def({
  id: 'truss17', name: '17-bar planar truss', category: 'Structural', dim: 17,
  vars: Array.from({ length: 17 }, (_, i) => [`A_{${i + 1}}`, `area, member ${i + 1}`, 'in²']),
  lower: new Array(17).fill(0.1), upper: new Array(17).fill(50),
  best: { x: [12.0696748747,11.9329177842,4.05529422248,4.00014668409,15.9302684613,8.06641399087,7.94542100174,0.100000055295,0.100000061127,0.100000272122,5.55827428822,0.100002921492,0.100000202207,5.56167727651,5.57834599965,0.100000065253,5.65670480806], f: 2581.88931456, source: 'Atlas DE, 200 000 evaluations; Khot & Berke (1984) and Adeli & Kumar (1995) report 2581.89 lb' },
  evaluate(A) {
    const T = TRUSS17;
    const r = solveTruss(T, A);
    const f = r.length.reduce((s, L, e) => s + T.rho * L * A[e], 0);
    return { f, g: [...r.stress.map((s) => Math.abs(s) / T.sigmaMax - 1), ...r.u.slice(4).map((u) => Math.abs(u) / T.dispMax - 1)], h: [], aux: r };
  },
  constraintNames: [...Array.from({ length: 17 }, (_, i) => `stress, member ${i + 1}`), ...Array.from({ length: 14 }, (_, k) => `node ${Math.floor(k / 2) + 3} ${'uv'[k % 2]}-displacement`)],
});

/** Exact global optimum of the reactor network: eliminate the four balances, then a 1-D search on the active volume budget. */
export function reactorNetworkReference() {
  const k1 = 0.09755988, k2 = 0.99 * k1, k3 = 0.0391908, k4 = 0.9 * k3;
  const state = (x5, x6) => { const x1 = 1 / (1 + k1 * x5), x2 = x1 / (1 + k2 * x6), x3 = (1 - x1) / (1 + k3 * x5), x4 = (x3 - x2 + x1) / (1 + k4 * x6); return [x1, x2, x3, x4, x5, x6]; };
  const val = (s) => state(s * s, (4 - s) ** 2)[3];
  let a = 0, b = 4;
  for (let i = 0; i < 200; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (val(m1) < val(m2)) a = m1; else b = m2; }
  const s = (a + b) / 2;
  return state(s * s, (4 - s) ** 2);
}

def({
  id: 'truss72', name: '72-bar space truss (four-storey tower)', category: 'Structural', dim: 16,
  vars: Array.from({ length: 16 }, (_, i) => [`A_{${i + 1}}`, `area, storey ${Math.floor(i / 4) + 1} ${['columns', 'face diagonals', 'horizontals', 'floor diagonals'][i % 4]}`, 'in²']),
  lower: new Array(16).fill(0.1), upper: new Array(16).fill(4),
  best: { x: [0.156460016183,0.545597615909,0.410386306821,0.569746025583,0.523684527677,0.517102395632,0.100000000009,0.100000000002,1.26835749986,0.511650335208,0.100000000015,0.10000000001,1.88618726341,0.512306897879,0.100000000005,0.100000000002], f: 379.614802452, source: 'Atlas DE, 200 000 evaluations; consistent with ≈379.6 lb reported for this two-load-case model' },
  evaluate(a) {
    const T = TRUSS72;
    const A = T.group.map((k) => a[k]);
    const g = [], sols = [];
    let f = 0;
    for (const loads of T.cases) {
      const r = solveTruss({ nodes: T.nodes, members: T.members, fixed: T.fixed, loads, E: T.E }, A);
      f = r.length.reduce((s, L, e) => s + T.rho * L * A[e], 0);
      g.push(...r.stress.map((s) => Math.abs(s) / T.sigmaMax - 1));
      for (let n = 0; n < 16; n++) g.push(Math.abs(r.u[3 * n]) / T.dispMax - 1, Math.abs(r.u[3 * n + 1]) / T.dispMax - 1);
      sols.push(r);
    }
    return { f, g, h: [], aux: { cases: sols, A } };
  },
  constraintNames: [1, 2].flatMap((c) => [...Array.from({ length: 72 }, (_, e) => `case ${c}: stress, member ${e + 1}`), ...Array.from({ length: 32 }, (_, k) => `case ${c}: node ${Math.floor(k / 2) + 1} ${'xy'[k % 2]}-displacement`)]),
});

// ============================================================================ Batch 3 (v1.4)

// ---------------------------------------------------------------- multiple-disc clutch brake (Osyczka), SI-consistent form
export const CLUTCH = { dR: 20, Lmax: 30, mu: 0.6, Vmax: 10, delta: 0.5, s: 1.5, Tmax: 15, n: 250, Iz: 55, Ms: 40, Mf: 3, pmax: 1, rho: 0.0000078 };
export function clutchMechanics([ri, ro, t, F, Z]) {
  const C = CLUTCH, A = ro * ro - ri * ri, R3 = ro ** 3 - ri ** 3;
  const Mh = ((2 / 3) * C.mu * F * Z * R3) / A / 1000; // braking torque, N·m (radii in mm)
  const prz = F / (Math.PI * A); // contact pressure, MPa
  const Vsr = (2 * Math.PI * C.n * R3) / (90 * A) / 1000; // sliding speed at the friction radius, m/s
  const T = (C.Iz * Math.PI * C.n) / (30 * (Mh + C.Mf)); // stopping time, s
  return { Mh, prz, Vsr, T, A };
}
def({
  id: 'discclutch', name: 'Multiple-disc clutch brake', category: 'Mechanical', dim: 5,
  vars: [['r_i', 'inner friction radius', 'mm'], ['r_o', 'outer friction radius', 'mm'], ['t', 'disc thickness', 'mm'], ['F', 'actuating force', 'N'], ['Z', 'number of friction surfaces', '–']],
  lower: [60, 90, 1, 0, 2], upper: [80, 110, 3, 1000, 9],
  discrete: { 4: 1 },
  best: { x: [70, 90, 1, 983.0893035, 2], f: 0.235242457900804, source: 'Osyczka (2002) model; optimum derived analytically and confirmed by global search (atlas)' },
  evaluate(x) {
    const [ri, ro, t, F, Z] = x, C = CLUTCH, m = clutchMechanics(x);
    const f = Math.PI * m.A * t * (Z + 1) * C.rho;
    const g = [m.prz - C.pmax, m.prz * m.Vsr - C.Vmax * C.pmax, C.dR + ri - ro, (Z + 1) * (t + C.delta) - C.Lmax, C.s * C.Ms - m.Mh, m.T - C.Tmax, m.Vsr - C.Vmax];
    return { f, g, h: [], aux: m };
  },
  gScale: [1, 10, 20, 30, 60, 15, 10],
  constraintNames: ['contact pressure ≤ 1 MPa', 'pressure × sliding speed', 'radial width ≥ 20 mm', 'pack length ≤ 30 mm', 'torque ≥ 1.5 × 40 N·m', 'stopping time ≤ 15 s', 'sliding speed ≤ 10 m/s'],
});

def({
  id: 'corrugatedbulkhead', name: 'Corrugated bulkhead design', category: 'Structural', dim: 4,
  vars: [['b', 'flange width', 'in'], ['h', 'corrugation depth', 'in'], ['l', 'web length', 'in'], ['t', 'plate thickness', 'in']],
  lower: [0, 0, 0, 0], upper: [100, 100, 100, 5],
  best: { x: [57.6923076923, 34.1476203543, 57.6923076923, 1.05], f: 6.84295801008, source: 'Ravindran, Ragsdell & Reklaitis (2006); optimum confirmed by global search (atlas)' },
  evaluate([b, h, l, t]) {
    const S = Math.sqrt(Math.abs(l * l - h * h)), den = b + S;
    const f = den > 1e-9 ? (5.885 * t * (b + l)) / den : 1e9; // the 0/0 point at the origin is excluded
    const g = [
      -t * h * (0.4 * b + l / 6) + 8.94 * (b + S),
      -t * h * h * (0.2 * b + l / 12) + 2.2 * (8.94 * (b + S)) ** (4 / 3),
      -t + 0.0156 * b + 0.15, -t + 0.0156 * l + 0.15, -t + 1.05, -l + h,
    ];
    return { f, g, h: [], aux: { S } };
  },
  gScale: [1000, 10000, 1, 1, 1, 10],
  constraintNames: ['section modulus', 'moment of inertia', 'plate buckling, flange', 'plate buckling, web', 'minimum thickness', 'h ≤ l (geometry)'],
});

// ---------------------------------------------------------------- rolling-element (deep-groove ball) bearing
export const BEARING = { D: 160, d: 90, Bw: 30 };
export function bearingMechanics([Dm, Db, Z, fi, fo]) {
  const { D, d } = BEARING;
  const T = D - d - 2 * Db;
  const num = ((D - d) / 2 - 3 * (T / 4)) ** 2 + (D / 2 - T / 4 - Db) ** 2 - (d / 2 + T / 4) ** 2;
  const den = 2 * ((D - d) / 2 - 3 * (T / 4)) * (D / 2 - T / 4 - Db);
  const phi0 = 2 * Math.PI - 2 * Math.acos(Math.max(-1, Math.min(1, num / den)));
  const gam = Db / Dm;
  const fc = 37.91 * (1 + (1.04 * ((1 - gam) / (1 + gam)) ** 1.72 * ((fi * (2 * fo - 1)) / (fo * (2 * fi - 1))) ** 0.41) ** (10 / 3)) ** -0.3
    * ((gam ** 0.3 * (1 - gam) ** 1.39) / (1 + gam) ** (1 / 3)) * ((2 * fi) / (2 * fi - 1)) ** 0.41;
  const Cd = Db <= 25.4 ? fc * Z ** (2 / 3) * Db ** 1.8 : 3.647 * fc * Z ** (2 / 3) * Db ** 1.4;
  return { Cd, fc, phi0, gam };
}
def({
  id: 'rollingbearing', name: 'Rolling-element bearing design', category: 'Mechanical', dim: 10,
  vars: [['D_m', 'pitch diameter', 'mm'], ['D_b', 'ball diameter', 'mm'], ['Z', 'number of balls', '–'], ['f_i', 'inner raceway curvature coefficient', '–'], ['f_o', 'outer raceway curvature coefficient', '–'], ['K_{D\\min}', 'minimum ball-diameter limiter', '–'], ['K_{D\\max}', 'maximum ball-diameter limiter', '–'], ['\\varepsilon', 'outer-ring strength parameter', '–'], ['e', 'mobility parameter', '–'], ['\\zeta', 'ball-to-width parameter', '–']],
  lower: [125, 10.5, 4, 0.515, 0.515, 0.4, 0.6, 0.3, 0.02, 0.6], upper: [150, 31.5, 50, 0.6, 0.6, 0.5, 0.7, 0.4, 0.1, 0.85],
  discrete: { 2: 1 },
  best: { x: [125.719055615, 21.4255902408, 11, 0.515, 0.515, 0.491550899461, 0.674720047478, 0.3, 0.0742498484709, 0.738039858375], f: -81859.7415974, source: 'Gupta, Tiwari & Nair (2007) model (they report 81 843.3 by GA); global optimum found by the atlas' },
  evaluate(x) {
    const [Dm, Db, Z, fi, fo, KDmin, KDmax, eps, e, zeta] = x;
    const { D, d, Bw } = BEARING, m = bearingMechanics(x);
    const g = [Z - 1 - m.phi0 / (2 * Math.asin(Db / Dm)), KDmin * (D - d) - 2 * Db, 2 * Db - KDmax * (D - d), Db - zeta * Bw, 0.5 * (D + d) - Dm, Dm - (0.5 + e) * (D + d), eps * Db - 0.5 * (D - Dm - Db), 0.515 - fi, 0.515 - fo];
    return { f: -m.Cd, g, h: [], aux: m };
  },
  gScale: [1, 10, 10, 10, 10, 10, 10, 0.1, 0.1],
  constraintNames: ['ball count fits the assembly angle', 'ball diameter ≥ K_Dmin limit', 'ball diameter ≤ K_Dmax limit', 'ball diameter ≤ ζ·width', 'pitch diameter ≥ mean', 'pitch diameter ≤ (0.5 + e)(D + d)', 'outer-ring thickness', 'inner curvature ≥ 0.515', 'outer curvature ≥ 0.515'],
});

// ---------------------------------------------------------------- 13-unit valve-point economic dispatch, 1800 MW (Sinha et al., 2003)
export const ELD13 = {
  demand: 1800,
  units: [[550, 8.1, 0.00028, 300, 0.035, 0, 680], [309, 8.1, 0.00056, 200, 0.042, 0, 360], [307, 8.1, 0.00056, 200, 0.042, 0, 360],
    ...Array.from({ length: 6 }, () => [240, 7.74, 0.00324, 150, 0.063, 60, 180]),
    [126, 8.6, 0.00284, 100, 0.084, 40, 120], [126, 8.6, 0.00284, 100, 0.084, 40, 120], [126, 8.6, 0.00284, 100, 0.084, 55, 120], [126, 8.6, 0.00284, 100, 0.084, 55, 120]]
    .map(([a, b, c, e, f, pmin, pmax]) => ({ a, b, c, e, f, pmin, pmax })),
};
def({
  id: 'eld13', name: 'Economic dispatch, 13 units (1800 MW)', category: 'Power systems', dim: 12,
  vars: Array.from({ length: 12 }, (_, i) => [`P_{${i + 2}}`, `output, unit ${i + 2}`, 'MW']),
  lower: ELD13.units.slice(1).map((u) => u.pmin), upper: ELD13.units.slice(1).map((u) => u.pmax),
  best: { x: [149.5997, 222.7493, 109.8666, 109.8666, 109.8666, 109.8666, 109.8666, 60, 40, 40, 55, 55], f: 17963.8355813834, source: 'Sinha, Chakrabarti & Chattopadhyay (2003) data; best dispatch from the later literature (17 963.83 $/h), re-evaluated by the atlas' },
  evaluate(x) {
    const U = ELD13.units;
    const P1 = ELD13.demand - x.reduce((s, v) => s + v, 0); // unit 1 is the slack unit
    const P = [P1, ...x];
    const cost = P.map((p, i) => unitCost(U[i], p));
    return { f: cost.reduce((s, v) => s + v, 0), g: [U[0].pmin - P1, P1 - U[0].pmax], h: [], aux: { P, cost } };
  },
  gScale: [100, 680],
  constraintNames: ['slack unit P₁ ≥ 0 MW', 'slack unit P₁ ≤ 680 MW'],
});

// ============================================================================ Batch 4 (v1.5)

// ---------------------------------------------------------------- Tersoff many-body potential for silicon
// Si(B): Tersoff, Phys. Rev. B 37, 6991 (1988); Si(C): Tersoff, Phys. Rev. B 38, 9902 (1988). Energies in eV, lengths in Å.
export const TERSOFF = {
  B: { A: 3264.7, B: 95.373, l1: 3.2394, l2: 1.3258, l3: 1.3258, beta: 0.33675, n: 22.956, c: 4.8381, d: 2.0417, h: 0, R: 3.0, D: 0.2 },
  C: { A: 1830.8, B: 471.18, l1: 2.4799, l2: 1.7322, l3: 0, beta: 1.1e-6, n: 0.78734, c: 100390, d: 16.217, h: -0.59825, R: 2.85, D: 0.15 },
};
export function tersoffEnergy(x, p) {
  const n = x.length / 3;
  const r = new Float64Array(n * n), fc = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = Math.hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]);
    const f = d < p.R - p.D ? 1 : d > p.R + p.D ? 0 : 0.5 - 0.5 * Math.sin((Math.PI / 2) * (d - p.R) / p.D);
    r[i * n + j] = r[j * n + i] = d; fc[i * n + j] = fc[j * n + i] = f;
  }
  const c2 = p.c * p.c, d2 = p.d * p.d;
  let E = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j || fc[i * n + j] === 0) continue;
    const rij = r[i * n + j];
    let zeta = 0;
    for (let k = 0; k < n; k++) {
      if (k === i || k === j || fc[i * n + k] === 0) continue;
      const rik = r[i * n + k];
      const cos = ((x[3 * j] - x[3 * i]) * (x[3 * k] - x[3 * i]) + (x[3 * j + 1] - x[3 * i + 1]) * (x[3 * k + 1] - x[3 * i + 1]) + (x[3 * j + 2] - x[3 * i + 2]) * (x[3 * k + 2] - x[3 * i + 2])) / (rij * rik);
      const g = 1 + c2 / d2 - c2 / (d2 + (p.h - cos) ** 2);
      zeta += fc[i * n + k] * g * Math.exp((p.l3 * (rij - rik)) ** 3);
    }
    const b = zeta > 0 ? (1 + (p.beta * zeta) ** p.n) ** (-1 / (2 * p.n)) : 1;
    E += 0.5 * fc[i * n + j] * (p.A * Math.exp(-p.l1 * rij) - b * p.B * Math.exp(-p.l2 * rij));
  }
  return E;
}
/** Cohesive energy per atom of the ideal diamond lattice with cubic lattice constant a (Å); validation of a parameter set. */
export function tersoffDiamond(p, a = 5.432) {
  const r = (a * Math.sqrt(3)) / 4;
  const fc = r < p.R - p.D ? 1 : 0.5 - 0.5 * Math.sin((Math.PI / 2) * (r - p.R) / p.D);
  const g = 1 + (p.c * p.c) / (p.d * p.d) - (p.c * p.c) / (p.d * p.d + (p.h + 1 / 3) ** 2);
  const b = (1 + (p.beta * 3 * fc * g) ** p.n) ** (-1 / (2 * p.n));
  return 2 * fc * (p.A * Math.exp(-p.l1 * r) - b * p.B * Math.exp(-p.l2 * r));
}
// Lowest minima found by the atlas (basin-hopping with L-BFGS relaxation, 6 starts × 40 hops; Si(B) found four times).
// No proven global minimum exists; see the article for the relation to the CEC 2011 records.
const TERSOFF_REF = {
  B: { x: [0.6464538659, -1.270234676, 1.587961977, 1.535120832, 0.4052357016, -1.719545209, -0.3659376233, -1.072563525, -1.648017037, -0.6464389622, 1.270230243, -1.587961146, -0.9757576533, 0.3524615725, 2.097933124, -1.416075471, -1.341302928, 0.442562841, 1.839499784, 0.5092965358, 0.5975655783, -2.174875868, 0.851853076, 0.1480202681, -0.05749711934, 1.904575998, 0.6078895723, 1.615508216, -1.609551998, -0.5264099688], f: -45.1939514875, source: 'Atlas basin-hopping (best of 6 × 40 hops, found four times); potential validated against diamond-Si cohesive energy' },
  C: { x: [-1.803412428, -0.5845675037, 1.193614502, 1.436837646, 1.01605876, 0.849170861, -0.1709298121, 2.396336179, -0.186477221, 1.738077385, -2.364527184, 1.149181688, -0.1228372188, 1.59967533, -2.384763845, 0.232141523, -0.6968938899, -2.116360968, -2.133553047, 1.710593693, 0.8845843226, -1.579796905, -1.563511157, -0.9184790204, 0.3480925015, -0.7094542825, 2.152873428, 2.055380355, -0.8037099457, -0.6233437477], f: -29.3698695478, source: 'Atlas basin-hopping (best of 6 × 40 hops); potential validated against diamond-Si cohesive energy' },
};
for (const v of ['B', 'C']) {
  def({
    id: `tersoff${v.toLowerCase()}`, name: `Tersoff silicon cluster, Si(${v}) potential (10 atoms)`, category: 'Chemistry', dim: 30,
    vars: Array.from({ length: 30 }, (_, i) => [`${'xyz'[i % 3]}_{${Math.floor(i / 3) + 1}}`, `atom ${Math.floor(i / 3) + 1}, ${'xyz'[i % 3]}`, 'Å']),
    lower: new Array(30).fill(-4), upper: new Array(30).fill(4),
    best: TERSOFF_REF[v],
    evaluate(x) { return { f: tersoffEnergy(x, TERSOFF[v]), g: [], h: [], aux: { params: TERSOFF[v] } }; },
    constraintNames: [],
  });
}

// ---------------------------------------------------------------- reinforced-concrete beam (Liebman et al. 1981; Amir & Hasegawa 1989)
export const RC_AREAS = [6.0, 6.16, 6.32, 6.6, 7.0, 7.11, 7.2, 7.8, 7.9, 8.0, 8.4, 8.69, 9.0, 9.48, 10.0, 10.27, 11.0, 11.06, 11.85, 12.0, 13.0, 14.0, 15.0];
def({
  id: 'rcbeam', name: 'Reinforced concrete beam', category: 'Structural', dim: 3,
  vars: [['A_s', 'area of reinforcement', 'in²'], ['b', 'section width', 'in'], ['h', 'section depth', 'in']],
  lower: [6, 28, 5], upper: [15, 40, 10],
  choices: { 0: RC_AREAS }, discrete: { 1: 1 },
  best: { x: [6.32, 34, 8.5], f: 359.208, source: 'Amir & Hasegawa (1989); re-derived by the atlas by enumeration' },
  evaluate([As, b, h]) {
    return { f: 29.4 * As + 0.6 * b * h, g: [b / h - 4, 180 + (7.375 * As * As) / h - As * b], h: [], aux: { capacity: As * b - (7.375 * As * As) / h } };
  },
  gScale: [4, 180],
  constraintNames: ['width-to-depth ratio ≤ 4', 'flexural strength ≥ design moment'],
});

// ============================================================================ Batch 5 (v1.6): BoCoDe engineering problems
// Ported line by line from BoCoDe (Yu et al., MIT licence, github.com/rosenyu304/BOCoDe, bocode/opt_problems/engineering).
// BoCoDe maximises −f; the atlas minimises f. Constraint signs and constants are BoCoDe's.

// ---------------------------------------------------------------- helical compression spring, mixed (Sandgren 1990; Gandomi et al. 2011)
export const HELICAL = { Pmax: 1000, S: 189000, G: 11.5e6, Lfree: 14, dmin: 0.2, Dmax: 3, Pload: 300, dPM: 6, dW: 1.25 };
export const WIRE_GAUGES = [0.009, 0.0095, 0.0104, 0.0118, 0.0128, 0.0132, 0.014, 0.015, 0.0162, 0.0173, 0.018, 0.020, 0.023, 0.025, 0.028, 0.032, 0.035, 0.041, 0.047, 0.054, 0.063, 0.072, 0.080, 0.092, 0.105, 0.120, 0.135, 0.148, 0.162, 0.177, 0.192, 0.207, 0.225, 0.244, 0.263, 0.283, 0.307, 0.331, 0.362, 0.394, 0.4375, 0.500];
export function helicalMechanics([D, d, n]) {
  const C = D / d, Cf = (4 * C - 1) / (4 * C - 4) + 0.615 / C, K = (HELICAL.G * d ** 4) / (8 * n * D ** 3);
  return { C, Cf, K, tau: (8 * Cf * HELICAL.Pmax * D) / (Math.PI * d ** 3), Lf: HELICAL.Pmax / K + 1.05 * (n + 2) * d };
}
def({
  id: 'helicalspring', name: 'Helical compression spring (mixed)', category: 'Mechanical', dim: 3,
  vars: [['D', 'mean coil diameter', 'in'], ['d', 'wire diameter (gauge table)', 'in'], ['n', 'active coils', '–']],
  lower: [0.6, 0.009, 1], upper: [3, 0.5, 70],
  choices: { 1: WIRE_GAUGES }, discrete: { 2: 1 },
  best: { x: [1.22304114506, 0.283, 9], f: null, source: 'Sandgren (1990); Gandomi, Yang & Alavi (2011) report 2.6586; refined by the atlas (enumeration over gauge and coil count)' },
  evaluate([D, d, n]) {
    const H = HELICAL, m = helicalMechanics([D, d, n]);
    const g = [m.tau - H.S, m.Lf - H.Lfree, H.dmin - d, D - H.Dmax, 3 - m.C, H.Pload / m.K - H.dPM, 0, H.dW - (H.Pmax - H.Pload) / m.K];
    return { f: ((Math.PI ** 2) / 4) * d * d * D * (n + 2), g, h: [], aux: { ...m, index: m.C } };
  },
  gScale: [189000, 14, 0.2, 3, 3, 6, 1, 1.25],
  constraintNames: ['shear stress (Wahl) ≤ 189 ksi', 'free length ≤ 14 in', 'wire diameter ≥ 0.2 in', 'mean diameter ≤ 3 in', 'spring index D/d ≥ 3', 'preload deflection ≤ 6 in', 'deflection balance (identically 0)', 'working deflection ≥ 1.25 in'],
});

// ---------------------------------------------------------------- five-step cantilever, 10 continuous variables (Thanedar & Vanderplaats 1995; Gandomi & Yang)
export const STEP10 = { P: 50000, sigma: 14000, E: 2e7, dmax: 2.7, l: 100 };
def({
  id: 'steppedcantilever10', name: 'Stepped cantilever beam (10 variables)', category: 'Structural', dim: 10,
  vars: [...[1, 2, 3, 4, 5].map((i) => [`b_${i}`, `width, segment ${i}`, 'cm']), ...[1, 2, 3, 4, 5].map((i) => [`h_${i}`, `height, segment ${i}`, 'cm'])],
  lower: [1, 1, 1, 1, 1, 30, 30, 30, 30, 30], upper: [5, 5, 5, 5, 5, 65, 65, 65, 65, 65],
  best: { x: null, f: null, source: 'Gandomi, Yang, Alavi & Talatahari (2013) report 61 914.87 (continuous); global optimum of this formulation by the atlas' },
  evaluate(x) {
    const { P, sigma, E, dmax, l } = STEP10, b = x.slice(0, 5), h = x.slice(5);
    const seg = [4, 3, 2, 1, 0]; // segments 5 (tip) … 1 (wall): moment arm k·l, k = 1..5
    const stress = seg.map((s, k) => (6 * P * (k + 1) * l) / (b[s] * h[s] ** 2));
    const I = b.map((bi, i) => (bi * h[i] ** 3) / 12), w = [1, 7, 19, 37, 61];
    const terms = seg.map((s, k) => ((P * l ** 3) / (3 * E)) * (w[k] / I[s]));
    const defl = terms.reduce((a, v) => a + v, 0);
    const g = [...stress.map((s) => s - sigma), defl - dmax, ...seg.map((s) => h[s] / b[s] - 20)];
    return { f: l * b.reduce((a, bi, i) => a + bi * h[i], 0), g, h: [], aux: { stress, terms, defl } };
  },
  gScale: [14000, 14000, 14000, 14000, 14000, 2.7, 20, 20, 20, 20, 20],
  constraintNames: ['bending stress, segment 5 (tip)', 'bending stress, segment 4', 'bending stress, segment 3', 'bending stress, segment 2', 'bending stress, segment 1 (wall)', 'tip deflection ≤ 2.7 cm', 'h/b ≤ 20, segment 5', 'h/b ≤ 20, segment 4', 'h/b ≤ 20, segment 3', 'h/b ≤ 20, segment 2', 'h/b ≤ 20, segment 1'],
});

// ---------------------------------------------------------------- speed reducer, 9-constraint form (BoCoDe; constraints g1–g9 of Golinski)
def({
  id: 'speedreducer9', name: 'Speed reducer (9-constraint form)', category: 'Mechanical', dim: 7,
  vars: [['b', 'face width', 'cm'], ['m', 'tooth module', 'cm'], ['z', 'pinion teeth', '–'], ['l_1', 'shaft 1 bearing span', 'cm'], ['l_2', 'shaft 2 bearing span', 'cm'], ['d_1', 'shaft 1 diameter', 'cm'], ['d_2', 'shaft 2 diameter', 'cm']],
  lower: [2.6, 0.7, 17, 7.3, 7.3, 2.9, 5], upper: [3.6, 0.8, 28, 8.3, 8.3, 3.9, 5.5],
  discrete: { 2: 1 },
  best: { x: null, f: null, source: 'global optimum of the BoCoDe formulation by the atlas (the 2 994.47 often quoted belongs to the 11-constraint form)' },
  evaluate([b, m, z, L1, L2, d1, d2]) {
    const f = 0.7854 * b * m * m * (3.3333 * z * z + 14.9334 * z - 43.0934) - 1.508 * b * (d1 * d1 + d2 * d2) + 7.4777 * (d1 ** 3 + d2 ** 3) + 0.7854 * (L1 * d1 * d1 + L2 * d2 * d2);
    const g = [27 / (b * m * m * z) - 1, 397.5 / (b * m * m * z * z) - 1, (1.93 * L1 ** 3) / (m * z * d1 ** 4) - 1, (1.93 * L2 ** 3) / (m * z * d2 ** 4) - 1,
      Math.sqrt(((745 * L1) / (m * z)) ** 2 + 1.69e6) / (110 * d1 ** 3) - 1, Math.sqrt(((745 * L2) / (m * z)) ** 2 + 157.5e6) / (85 * d2 ** 3) - 1, (m * z) / 40 - 1, (5 * m) / b - 1, b / (12 * m) - 1];
    return { f, g, h: [], aux: {} };
  },
  constraintNames: ['tooth bending stress', 'tooth contact stress', 'shaft 1 transverse deflection', 'shaft 2 transverse deflection', 'shaft 1 stress', 'shaft 2 stress', 'pinion size m·z ≤ 40', 'face width ≥ 5 m', 'face width ≤ 12 m'],
});

// ---------------------------------------------------------------- Sellar MDO problem (Sellar, Batill & Renaud 1996)
export function sellarCoupling(z1, z2, x, iters = 200) {
  let y1 = 1, y2 = 1;
  for (let i = 0; i < iters; i++) { y1 = z1 * z1 + z2 + x - 0.2 * y2; y2 = Math.sqrt(Math.max(0, y1)) + z1 + z2; }
  return { y1, y2 };
}
def({
  id: 'sellar', name: 'Sellar coupled MDO problem', category: 'Multidisciplinary', dim: 3,
  vars: [['z_1', 'shared design variable', '–'], ['z_2', 'shared design variable', '–'], ['x', 'local design variable', '–']],
  lower: [-10, 0, 0], upper: [10, 10, 10],
  best: { x: null, f: null, source: 'Sellar, Batill & Renaud (1996): f* ≈ 3.18339 at (1.978, 0, 0); refined by the atlas' },
  evaluate([z1, z2, x]) {
    const { y1, y2 } = sellarCoupling(z1, z2, x);
    return { f: x * x + z2 + y1 + Math.exp(-y2), g: [3.16 - y1, y2 - 24], h: [], aux: { y1, y2 } };
  },
  constraintNames: ['y₁ ≥ 3.16', 'y₂ ≤ 24'],
  gScale: [3.16, 24],
});

// ---------------------------------------------------------------- satellite conceptual design (SMAD; Norheim's minimdo)
export const SAT = {
  mu: 3.986005e14, R: 6378e3, Q: 1367, k: 1.38064852e-23, c: 2.99e8, g0: 9.81, year: 365.25 * 24 * 3600,
  H: [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1250, 1500].map((v) => v * 1e3),
  rho: [4.79e-07, 1.81e-09, 2.53e-10, 6.24e-11, 1.95e-11, 6.98e-12, 2.72e-12, 1.13e-12, 4.89e-13, 2.21e-13, 1.04e-13, 5.15e-14, 2.72e-14, 1.55e-14, 9.63e-15, 6.47e-15, 4.66e-15, 3.54e-15, 2.79e-15, 1.11e-15, 5.21e-16],
  Hs: [5.9, 25.5, 37.5, 44.8, 50.3, 54.8, 58.2, 61.3, 64.5, 68.7, 74.8, 84.4, 99.3, 121, 151, 188, 226, 263, 296, 408, 516].map((v) => v * 1e3),
};
function loglog(alt, table) {
  const H = SAT.H, a = Math.min(H[H.length - 1], Math.max(H[0], alt)), la = Math.log(a);
  let i = 0; while (i < H.length - 2 && Math.log(H[i + 1]) < la) i++;
  const x0 = Math.log(H[i]), x1 = Math.log(H[i + 1]), t = (la - x0) / (x1 - x0);
  return Math.exp(Math.log(table[i]) + t * (Math.log(table[i + 1]) - Math.log(table[i])));
}
export function satelliteModel([hkm, A, Xr, mpr]) {
  const { mu, R, Q, k, c, g0, year } = SAT;
  const eta = 0.55, etaA = 0.3, etaS = 0.2, rhoA = 10, rhob = 0.002, rhop = 2, rhoT = 0.2, Pl = 12, B = 8, N = 2e3, lv = 500e-9, fr = 2.2e9, Dr = 5.3, CD = 2.2, Isp = 70, Ts = 135;
  const GT = 10 ** (16.5 / 10), L = 10 ** ((1 + 8.5 + 0.3 + 0.1) / 10);
  const h = hkm * 1e3, a = h + R, T = 2 * Math.PI * Math.sqrt(a ** 3 / mu);
  const ecl = Math.acos(Math.max(-1, Math.min(1, R / a))) / Math.PI, d = ecl + 0.5, r = Math.sqrt(h * h + 2 * R * h);
  const mA = rhoA * A, Pc = d * A * Q * etaA, PT = Pc - Pl, mb = rhob * ((Pc * T) / d / 1e3);
  const Dp = (1.22 * lv * h) / Xr, mp = rhop * Math.abs(Dp) ** 1.5;
  const brate = (2 * Math.PI * R * B * N) / Xr / (ecl * T), lam = c / fr;
  const DT = (lam * Math.sqrt(GT / eta)) / Math.PI, mT = rhoT * DT ** 1.5, Gr = eta * ((Math.PI * Dr) / lam) ** 2;
  const EN = ((PT * Gr * GT) / (L * k * Ts * brate)) * (lam / (4 * Math.PI * r)) ** 2;
  const mt = (mT + mp + mb + mA + mpr) / (1 - etaS);
  const rho = loglog(h, SAT.rho), Hs = loglog(h, SAT.Hs);
  const Ln = ((Hs * mt) / (2 * Math.PI * CD * A * rho * a * a)) * (T / year);
  const Lp = (mpr * Isp * g0 * a) / (0.5 * CD * A * rho * mu) / year;
  return { mt, Lt: Ln + Lp, Ln, Lp, EN, PT, Pc, T, ecl, masses: { transmitter: mT, payload: mp, battery: mb, array: mA, propellant: mpr, structure: etaS * mt }, Dp, brate };
}
def({
  id: 'satellitedesign', name: 'Satellite conceptual design', category: 'Aerospace', dim: 4,
  vars: [['h', 'orbit altitude', 'km'], ['A', 'solar-array area', 'm²'], ['X_r', 'ground resolution', 'm'], ['m_{pr}', 'propellant mass', 'kg']],
  lower: [300, 0.01, 1, 0.1], upper: [800, 2, 20, 5],
  best: { x: null, f: null, source: 'global optimum of the BoCoDe/minimdo model by the atlas (no published optimum)' },
  evaluate(x) {
    const m = satelliteModel(x);
    return { f: m.mt, g: [10 - m.Lt, 1 - m.EN, -m.PT], h: [], aux: m };
  },
  gScale: [10, 1, 12],
  constraintNames: ['mission lifetime ≥ 10 years', 'link margin E_b/N₀ ≥ 1', 'transmit power ≥ 0'],
});

// ---------------------------------------------------------------- borehole flow (Harper & Gupta 1983; Worley 1987)
def({
  id: 'borehole', name: 'Borehole water flow', category: 'Environmental', dim: 8,
  vars: [['r_w', 'borehole radius', 'm'], ['r', 'radius of influence', 'm'], ['T_u', 'upper-aquifer transmissivity', 'm²/yr'], ['H_u', 'upper-aquifer potentiometric head', 'm'], ['T_l', 'lower-aquifer transmissivity', 'm²/yr'], ['H_l', 'lower-aquifer potentiometric head', 'm'], ['L', 'borehole length', 'm'], ['K_w', 'borehole hydraulic conductivity', 'm/yr']],
  lower: [0.05, 100, 63070, 990, 63.1, 700, 1120, 9855], upper: [0.15, 50000, 115600, 1110, 116, 820, 1680, 12045],
  best: { x: [0.05, 50000, 63070, 990, 63.1, 820, 1680, 9855], f: 7.819676328755232, source: 'box corner (flow is monotone in every variable); BoCoDe, after Marmin, Chevalier & Ginsbourger (2016)' },
  evaluate([rw, r, Tu, Hu, Tl, Hl, L, Kw]) {
    const lr = Math.log(r / rw);
    return { f: (2 * Math.PI * Tu * (Hu - Hl)) / (lr * (1 + (2 * L * Tu) / (lr * rw * rw * Kw) + Tu / Tl)), g: [], h: [], aux: { lr } };
  },
  constraintNames: [],
});

// ---------------------------------------------------------------- light-aircraft wing weight (Raymer; Forrester, Sóbester & Keane 2008)
export function wingWeight([Sw, Wfw, A, Gam, q, lam, tc, Nz, Wdg, Wp]) {
  const c = Math.cos((Gam * Math.PI) / 180);
  const structure = 0.036 * Sw ** 0.758 * Wfw ** 0.0035 * (A / (c * c)) ** 0.6 * q ** 0.006 * lam ** 0.04 * ((100 * tc) / c) ** -0.3 * (Nz * Wdg) ** 0.49;
  return { structure, paint: Sw * Wp, total: structure + Sw * Wp };
}
def({
  id: 'wingweight', name: 'Light-aircraft wing weight', category: 'Aerospace', dim: 10,
  vars: [['S_w', 'wing area', 'ft²'], ['W_{fw}', 'fuel weight in the wing', 'lb'], ['A', 'aspect ratio', '–'], ['\\Lambda', 'quarter-chord sweep', 'deg'], ['q', 'cruise dynamic pressure', 'lb/ft²'], ['\\lambda', 'taper ratio', '–'], ['t/c', 'thickness-to-chord ratio', '–'], ['N_z', 'ultimate load factor', '–'], ['W_{dg}', 'flight design gross weight', 'lb'], ['W_p', 'paint weight', 'lb/ft²']],
  lower: [150, 220, 6, -10, 16, 0.5, 0.08, 2.5, 1700, 0.025], upper: [200, 300, 10, 10, 45, 1, 0.18, 6, 2500, 0.08],
  best: { x: [150, 220, 6, 0, 16, 0.5, 0.18, 2.5, 1700, 0.025], f: null, source: 'analytic: every term is monotone except the sweep, which is optimal at Λ = 0 (atlas)' },
  evaluate(x) { const w = wingWeight(x); return { f: w.total, g: [], h: [], aux: w }; },
  constraintNames: [],
});

// ---------------------------------------------------------------- column buckling, mixed categorical (GP+ project; BoCoDe)
export const COLUMN = { E: [73.1, 200], K: [0.5, 0.7, 1, 2], I: [9.49, 12.1, 29.5] };
def({
  id: 'columnbuckling', name: 'Column buckling (categorical)', category: 'Structural', dim: 4,
  vars: [['L', 'column length', '–'], ['E', "Young's modulus (catalogue)", 'GPa'], ['K', 'effective-length factor', '–'], ['I', 'second moment of area (catalogue)', '–']],
  lower: [0.5, 73.1, 0.5, 9.49], upper: [1.5, 200, 2, 29.5],
  choices: { 1: COLUMN.E, 2: COLUMN.K, 3: COLUMN.I },
  best: { x: [0.5, 200, 0.5, 29.5], f: null, source: 'box corner: the load decreases in L and K and increases in E and I (BoCoDe)' },
  evaluate([L, E, K, I]) { const Pcr = (Math.PI * E * I) / (L * K) ** 2; return { f: -Pcr, g: [], h: [], aux: { Pcr } }; },
  constraintNames: [],
});

// ============================================================================ Batch 6 (v1.7): BoCoDe engineering problems, part 2
// Ported line by line from BoCoDe (Yu et al., MIT licence). BoCoDe maximises −f; the atlas minimises f.

// ---------------------------------------------------------------- Allison three-discipline coupled problem (Allison 2004; minimdo)
export function allisonCoupling(x1, x2, x3) {
  // A(x) y = b with A = [[1, −0.1x1, −0.8x1], [0, 1, −x2], [−0.1x3, −0.8x3, 1]], b = (2, 2.5, 3); Cramer's rule
  const A = [[1, -0.1 * x1, -0.8 * x1], [0, 1, -x2], [-0.1 * x3, -0.8 * x3, 1]], b = [2, 2.5, 3];
  const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const D = det(A), col = (k) => A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)));
  return { y1: det(col(0)) / D, y2: det(col(1)) / D, y3: det(col(2)) / D, det: D };
}
def({
  id: 'allison', name: 'Allison coupled-system problem', category: 'Multidisciplinary', dim: 3,
  vars: [['x_1', 'design variable, discipline 1', '–'], ['x_2', 'design variable, discipline 2', '–'], ['x_3', 'design variable, discipline 3', '–']],
  lower: [-1, -1, -1], upper: [1, 1, 1],
  best: { x: null, f: null, source: 'BoCoDe quotes f* ≈ 0.5698 at (−0.507, 0.047, 0.179); global minimum by the atlas' },
  evaluate([x1, x2, x3]) {
    const c = allisonCoupling(x1, x2, x3);
    return { f: (c.y1 - 0.2) ** 2 + (1.3 * x1) ** 2 + (1.5 * x2) ** 2 + (1.2 * x3) ** 2, g: [], h: [], aux: c };
  },
  constraintNames: [],
});

// ---------------------------------------------------------------- Euler–Bernoulli cantilever, deflection + weight (Cuesta-Ramirez et al. 2022)
export const EULER = { P: 600, E: 600, alpha: 60, INERTIA: [0.083, 0.139, 0.380, 0.080, 0.133, 0.363, 0.086, 0.136, 0.360, 0.092, 0.138, 0.369] };
export function eulerBeam(x1, x2, I) {
  const L = 10 + 10 * x1, S = 1 + x2, deflection = (EULER.P * L ** 3) / (3 * EULER.E * S * S * I);
  return { L, S, I, deflection, weight: EULER.alpha * L * S };
}
def({
  id: 'eulerbeam', name: 'Euler–Bernoulli beam (continuous inertia)', category: 'Structural', dim: 3,
  vars: [['x_1', 'normalised length, L = 10 + 10 x₁', '–'], ['x_2', 'normalised section area, S = 1 + x₂', '–'], ['\\tilde I', 'normalised second moment of area', '–']],
  lower: [0, 0, 0], upper: [1, 1, 1],
  best: { x: null, f: null, source: 'analytic (atlas): L and Ĩ at their bounds, S from the stationarity condition' },
  evaluate([x1, x2, I]) {
    if (!(I > 0)) return { f: 1e9, g: [], h: [], aux: { L: 10 + 10 * x1, S: 1 + x2, I, deflection: Infinity, weight: EULER.alpha * (10 + 10 * x1) * (1 + x2) } }; // Ĩ = 0: infinite deflection
    const b = eulerBeam(x1, x2, I);
    return { f: b.deflection + b.weight, g: [], h: [], aux: b };
  },
  constraintNames: [],
});
def({
  id: 'eulerbeammixed', name: 'Euler–Bernoulli beam (section catalogue)', category: 'Structural', dim: 3,
  vars: [['x_1', 'normalised length, L = 10 + 10 x₁', '–'], ['x_2', 'normalised section area, S = 1 + x₂', '–'], ['\\tilde I', 'section profile (catalogue of 12)', '–']],
  lower: [0, 0, 0.08], upper: [1, 1, 0.38],
  choices: { 2: EULER.INERTIA },
  best: { x: null, f: null, source: 'Cuesta-Ramirez et al. (2022) report 1 287.385; analytic optimum (atlas, BoCoDe): 1 286.97' },
  evaluate([x1, x2, I]) { const b = eulerBeam(x1, x2, I); return { f: b.deflection + b.weight, g: [], h: [], aux: b }; },
  constraintNames: [],
});

// ---------------------------------------------------------------- simple-wing drag, geometric-program model (Hoburg & Abbeel 2014; minimdo)
export const MINIAERO = { rho: 1.23, mu: 1.78e-5, SwetS: 2.05, k: 1.2, t: 0.12, e: 0.96, N: 2.5, CDA: 0.0306, W0: 4940, rhoS: 45.42 };
export function miniAero([A, S, V]) {
  const M = MINIAERO;
  const c = ((8.71e-5 * M.N) / M.t) * A ** 1.5 * Math.sqrt(S) * Math.sqrt(M.W0);
  const s = (c + Math.sqrt(c * c + 4 * (M.W0 + M.rhoS * S))) / 2, W = s * s; // √W solves W = W0 + ρ_S S + c √W
  const CL = (2 * W) / (M.rho * V * V * S), Re = ((M.rho * V) / M.mu) * Math.sqrt(S / A), Cf = 0.074 / Re ** 0.2;
  const cdFus = M.CDA / S, cdWing = M.k * Cf * M.SwetS, cdInd = (CL * CL) / (Math.PI * A * M.e), CD = cdFus + cdWing + cdInd;
  const q = 0.5 * M.rho * V * V * S;
  return { W, Ww: W - M.W0, CL, Re, Cf, CD, D: q * CD, Dfus: q * cdFus, Dwing: q * cdWing, Dind: q * cdInd };
}
def({
  id: 'miniaerowing', name: 'Simple-wing cruise drag (GP aircraft model)', category: 'Aerospace', dim: 3,
  vars: [['A', 'aspect ratio', '–'], ['S', 'wing area', 'm²'], ['V', 'cruise speed', 'm/s']],
  lower: [1, 1, 15], upper: [40, 40, 100],
  best: { x: null, f: null, source: 'BoCoDe quotes D* ≈ 242.3 N at (18.2, 5.3, 49.2); global minimum by the atlas' },
  evaluate(x) { const m = miniAero(x); return { f: m.D, g: [], h: [], aux: m }; },
  constraintNames: [],
});

// ---------------------------------------------------------------- car side impact, BoCoDe "Car" form (Gandomi, Yang & Alavi 2011, as coded by BoCoDe)
def({
  id: 'car', name: 'Car side impact (BoCoDe form)', category: 'Automotive', dim: 11,
  vars: [['x_1', 'B-pillar inner thickness', 'mm'], ['x_2', 'B-pillar reinforcement thickness', 'mm'], ['x_3', 'floor side inner thickness', 'mm'], ['x_4', 'cross-member thickness', 'mm'], ['x_5', 'door beam thickness', 'mm'], ['x_6', 'door belt-line reinforcement thickness', 'mm'], ['x_7', 'roof rail thickness', 'mm'], ['x_8', 'B-pillar inner material', '–'], ['x_9', 'floor side inner material', '–'], ['x_{10}', 'barrier height', 'mm'], ['x_{11}', 'barrier hitting position', 'mm']],
  lower: [0.5, 0.45, 0.5, 0.5, 0.5, 0.5, 0.5, 0.192, 0.192, -20, -20], upper: [1.5, 1.35, 1.5, 1.5, 1.5, 1.5, 1.5, 0.345, 0.345, 0, 0],
  choices: { 7: [0.192, 0.345], 8: [0.192, 0.345] },
  best: { x: null, f: null, source: 'global optimum of the BoCoDe formulation by the atlas' },
  evaluate(x) {
    const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11] = x;
    const f = 4.9 * x1 + 6.67 * x2 + 6.98 * x3 + 4.01 * x4 + 1.78 * x5 + 2.73 * x7 + 1.98;
    const r = [
      1.16 - 0.3717 * x2 * x4 - 0.00931 * x2 * x10 - 0.484 * x3 * x9 + 0.01343 * x6 * x10,
      0.261 - 0.0159 * x1 * x2 - 0.188 * x1 * x8 - 0.019 * x2 * x7 + 0.0144 * x3 * x5 + 0.0008757 * x5 * x10 + 0.08045 * x6 * x9 + 0.00139 * x8 * x11 + 0.00001575 * x10 * x11,
      0.214 + 0.00817 * x5 - 0.131 * x1 * x8 - 0.0704 * x1 * x9 + 0.03099 * x2 * x6 - 0.018 * x2 * x7 + 0.0208 * x3 * x8 + 0.121 * x3 * x9 - 0.00364 * x5 * x6 + 0.0007715 * x5 * x10 - 0.0005354 * x6 * x10 + 0.00121 * x8 * x11,
      0.74 - 0.061 * x2 - 0.163 * x3 * x8 + 0.001232 * x3 * x10 - 0.166 * x7 * x9 + 0.227 * x2 * x2,
      28.98 + 3.818 * x3 - 4.2 * x1 * x2 + 0.0207 * x5 * x10 + 6.63 * x6 * x9 - 7.7 * x7 * x8 + 0.32 * x9 * x10,
      33.86 + 2.95 * x3 + 0.1792 * x10 - 5.057 * x1 * x2 - 11.0 * x2 * x8 - 0.0215 * x5 * x10 - 9.98 * x7 * x8 + 22.0 * x8 * x9,
      46.36 - 9.9 * x2 - 12.9 * x1 * x8 + 0.1107 * x3 * x10,
      4.72 - 0.5 * x4 - 0.19 * x2 * x3 - 0.0122 * x4 * x10 + 0.009325 * x6 * x10 + 0.000191 * x11 * x11,
      10.58 - 0.674 * x1 * x2 - 1.95 * x2 * x8 + 0.02054 * x3 * x10 - 0.0198 * x4 * x10 + 0.028 * x6 * x10,
      16.45 - 0.489 * x3 * x7 - 0.843 * x5 * x6 + 0.0432 * x9 * x10 - 0.0556 * x9 * x11 - 0.000786 * x11 * x11,
    ];
    const lim = [1, 0.9, 0.9, 0.9, 32, 32, 32, 4, 9.9, 15.7];
    return { f, g: r.map((v, k) => v - lim[k]), h: [], aux: { responses: r, limits: lim } };
  },
  gScale: [1, 0.9, 0.9, 0.9, 32, 32, 32, 4, 9.9, 15.7],
  constraintNames: ['abdomen load ≤ 1 kN', 'viscous criterion, upper rib ≤ 0.9', 'viscous criterion, middle rib ≤ 0.9', 'viscous criterion, lower rib ≤ 0.9', 'upper rib deflection ≤ 32 mm', 'middle rib deflection ≤ 32 mm', 'lower rib deflection ≤ 32 mm', 'pubic symphysis force ≤ 4 kN', 'B-pillar velocity ≤ 9.9 m/s', 'front-door velocity ≤ 15.7 m/s'],
});

// ---------------------------------------------------------------- PEARL ocean-sensing platform (Norheim 2022, thesis §7.4; minimdo)
export const PEARL = {
  rhow: 1023.6, rho: 700, rhoh: 2700, alpha: 0.2, etaSolar: 10, mProp: 50, mComms: 50, CD: 1, etaM: 0.75, k: 1.38065e-23, c: 3e8, f: 2.2e9,
  etaParab: 0.55, Dr: 0.3, hOrbit: 780e3, RE: 6378e3, Ts: 135, R: 10e6, LA: 10 ** (-0.3 / 10), LL: 10 ** (-1.0 / 10), LP: 10 ** (-0.1 / 10),
  Photel: 50, Eauv: 1.9e3, gamma: 1, Tmission: 24, Tcomms: 1, Tmove: 1, Trecharge: 12, etaS: 0.27, phiS: 800, theta: (55 * Math.PI) / 180,
  Ideg: 0.9, Ddeg: 0.005, Lsolar: 10, DOD: 0.7, Nbatt: 1, etaBatt: 0.85, muBatt: 200, mBatt0: 5,
};
export function pearlDisciplines(As0, td, [v, EN, hf, tf, ts, Ds, Dd]) {
  const K = PEARL, As = Math.abs(As0);
  const Df = Math.sqrt((4 * As) / (Math.PI * (1 - K.alpha))), d = K.alpha * Df;
  const Vd = (Math.PI / 4) * (Df * Df * hf + Ds * Ds * ts + Dd * Dd * td), mtot = K.rhow * Vd;
  const Swd = Math.PI * ((Dd / 2) ** 2 - (Ds / 2) ** 2 + (Dd / 2) ** 2 + 2 * (Dd / 2) * td);
  const Sws = 2 * Math.PI * (Ds / 2) * ts, Swf = Math.PI * ((Df / 2) ** 2 - (Ds / 2) ** 2 + 2 * (Df / 2) * hf), Sw = Swd + Sws + Swf;
  const Pmove = (K.rhow * K.CD * Sw * v ** 3) / (2 * K.etaM);
  const lam = K.c / K.f, Gt = K.etaParab * ((Math.PI * d) / lam) ** 2, Gr = K.etaParab * ((Math.PI * K.Dr) / lam) ** 2;
  const S = Math.sqrt(K.hOrbit * (K.hOrbit + 2 * K.RE)), Ls = (lam / (4 * Math.PI * S)) ** 2;
  const Pcomms = (EN / (K.LA * Ls * K.LL * K.LP * Gr * Gt)) * (K.k * K.Ts * K.R);
  const Ereq = K.Photel * K.Tmission + Pmove * K.Tmove + K.Eauv * K.gamma + Pcomms * K.Tcomms;
  const AsNew = Ereq / K.Trecharge / (K.etaS * K.phiS * Math.cos(K.theta) * K.Ideg * (1 - K.Ddeg) ** K.Lsolar);
  const mbatt = Ereq / (K.DOD * K.Nbatt * K.etaBatt) / K.muBatt + K.mBatt0, msolar = K.etaSolar * As;
  const mstruct = mtot - mbatt - msolar - K.mComms - K.mProp;
  const tdNew = ((4 / Math.PI) * mstruct - Df * Df * tf * K.rho - Ds * Ds * ts * K.rho) / (Dd * Dd * K.rhoh);
  return { Df, mtot, Pmove, Pcomms, AsNew, tdNew, mbatt, msolar, mstruct, Ereq };
}
export function pearlSolve(x) {
  // Newton iteration on the two coupling residuals from BoCoDe's starting point (A_s, t_d) = (2, 0.1); scipy's fsolve
  // converges to the same root. A_s enters only through |A_s|, the residual in t_d is affine in t_d.
  let u = [2, 0.1], conv = false;
  const R = (w) => { const o = pearlDisciplines(w[0], w[1], x); return [w[0] - o.AsNew, w[1] - o.tdNew]; };
  for (let it = 0; it < 100; it++) {
    const r = R(u);
    if (Math.abs(r[0]) < 1e-12 * Math.max(1, Math.abs(u[0])) && Math.abs(r[1]) < 1e-12 * Math.max(1, Math.abs(u[1]))) { conv = true; break; }
    const h0 = 1e-7 * Math.max(1, Math.abs(u[0])), h1 = 1e-7 * Math.max(1, Math.abs(u[1]));
    const ra = R([u[0] + h0, u[1]]), rb = R([u[0], u[1] + h1]);
    const J = [[(ra[0] - r[0]) / h0, (rb[0] - r[0]) / h1], [(ra[1] - r[1]) / h0, (rb[1] - r[1]) / h1]];
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (!Number.isFinite(det) || det === 0) break;
    u = [u[0] - (J[1][1] * r[0] - J[0][1] * r[1]) / det, u[1] - (-J[1][0] * r[0] + J[0][0] * r[1]) / det];
  }
  const o = pearlDisciplines(u[0], u[1], x);
  return { ...o, As: Math.abs(u[0]), td: u[1], converged: conv };
}
def({
  id: 'pearl', name: 'PEARL ocean-platform design', category: 'Marine', dim: 7,
  vars: [['v', 'forward speed', 'm/s'], ['E_b/N_0', 'communications energy-per-bit ratio', '–'], ['h_f', 'float draft', 'm'], ['t_f', 'float thickness', 'm'], ['t_s', 'spar length', 'm'], ['D_s', 'spar diameter', 'm'], ['D_d', 'damper-plate diameter', 'm']],
  lower: [0, 0.1, 0, 0.1, 0.1, 0.1, 0.1], upper: [2, 100, 5, 10, 10, 10, 10],
  best: { x: null, f: null, source: 'Norheim (2022), thesis table 7.14: ≈ 585.3 kg; global optimum of the BoCoDe model by the atlas' },
  evaluate(x) {
    const [v, EN, hf, tf, ts, Ds, Dd] = x, m = pearlSolve(x);
    // no consistent multidisciplinary state found: treat as infeasible with a large mass (BoCoDe would return fsolve's unconverged iterate)
    if (!m.converged || !Number.isFinite(m.mtot)) return { f: 1e9, g: [hf - 0.9 * tf, 1, Ds - 0.9 * Dd, 1, 1, 1], h: [], aux: m };
    return { f: m.mtot, g: [hf - 0.9 * tf, Ds - 0.9 * m.Df, Ds - 0.9 * Dd, 0.1 - m.Pmove, 50 - m.Pcomms, 0.1 - m.td], h: [], aux: m };
  },
  gScale: [1, 1, 1, 0.1, 50, 0.1],
  constraintNames: ['float draft ≤ 0.9 × float thickness', 'spar diameter ≤ 0.9 × float diameter', 'spar diameter ≤ 0.9 × damper diameter', 'propulsion power ≥ 0.1 W', 'communications power ≥ 50 W', 'damper-plate thickness ≥ 0.1 m'],
});

// ---------------------------------------------------------------- per-member truss sizing as coded by BoCoDe (slientruss3d models)
function bocodeTruss(nodes, members, supports, loads, E) {
  const nd = nodes[0].length, fixed = [], L = {};
  supports.forEach((j) => { for (let a = 0; a < nd; a++) fixed.push(nd * j + a); });
  loads.forEach(([j, F]) => F.forEach((v, a) => { if (v) L[nd * j + a] = (L[nd * j + a] ?? 0) + v; }));
  return { nodes, members, fixed, loads: L, E, rho: 0.1 };
}
export const TRUSS25D = bocodeTruss(
  [[62.5, 100, 200], [137.5, 100, 200], [62.5, 137.5, 100], [137.5, 137.5, 100], [137.5, 62.5, 100], [62.5, 62.5, 100], [0, 200, 0], [200, 200, 0], [200, 0, 0], [0, 0, 0]],
  [[0, 1], [0, 3], [1, 2], [0, 4], [1, 5], [0, 2], [0, 5], [1, 3], [1, 4], [2, 5], [3, 4], [2, 3], [4, 5], [2, 9], [5, 6], [3, 8], [4, 7], [2, 7], [3, 6], [5, 8], [4, 9], [2, 6], [3, 7], [4, 8], [5, 9]],
  [6, 7, 8, 9], [[0, [1000, -10000, -10000]], [1, [0, -10000, -10000]], [2, [500, 0, 0]], [5, [600, 0, 0]]], 1e7);
TRUSS25D.sigmaMax = 40000; TRUSS25D.dispMax = 0.35; TRUSS25D.free = [0, 1, 2, 3, 4, 5];
const T72N = [0, 60, 120, 180, 240].flatMap((z) => [[0, 0, z], [120, 0, z], [120, 120, z], [0, 120, z]]);
const T72M = [];
for (let s = 0; s < 4; s++) {
  const b = 4 * s, t = b + 4; // storey s: bottom ring b..b+3, top ring t..t+3
  T72M.push([b, t], [b + 1, t + 1], [b + 2, t + 2], [b + 3, t + 3], [b + 1, t], [b, t + 1], [b + 1, t + 2], [b + 2, t + 1], [b + 2, t + 3], [b + 3, t + 2], [b, t + 3], [b + 3, t],
    [t, t + 1], [t + 1, t + 2], [t + 2, t + 3], [t + 3, t], [t, t + 2], [t + 1, t + 3]);
}
export const TRUSS72D4 = bocodeTruss(T72N, T72M, [0, 1, 2, 3], [16, 17, 18, 19].map((j) => [j, [0, 0, -5000]]), 1e7);
export const TRUSS72D1 = bocodeTruss(T72N, T72M, [0, 1, 2, 3], [[16, [5000, 5000, -5000]]], 1e7);
for (const T of [TRUSS72D4, TRUSS72D1]) { T.sigmaMax = 25000; T.dispMax = 0.25; T.free = Array.from({ length: 16 }, (_, k) => k + 4); }
function bocodeTrussEval(T, A) {
  const r = solveTruss(T, A), nd = T.nodes[0].length;
  const weight = T.rho * A.reduce((s, a, e) => s + a * r.length[e], 0);
  // BoCoDe: |σ_e| − σ_max per member, and max(|u_x|, |u_y|) − δ_max per free joint (the vertical component is not checked)
  const g = [...r.stress.map((s) => Math.abs(s) - T.sigmaMax), ...T.free.map((j) => Math.max(Math.abs(r.u[nd * j]), Math.abs(r.u[nd * j + 1])) - T.dispMax)];
  return { f: weight, g, h: [], aux: { ...r, weight } };
}
const memberVars = (n) => Array.from({ length: n }, (_, i) => [`A_{${i + 1}}`, `area, member ${i + 1}`, 'in²']);
const trussNames = (T) => [...T.members.map((m, e) => `|σ| ≤ ${T.sigmaMax / 1000} ksi, member ${e + 1}`), ...T.free.map((j) => `max(|uₓ|, |u_y|) ≤ ${T.dispMax} in, joint ${j + 1}`)];
def({
  id: 'truss25d', name: '25-bar space truss, per-member (BoCoDe)', category: 'Structural', dim: 25,
  vars: memberVars(25), lower: new Array(25).fill(0.1), upper: new Array(25).fill(3.4),
  best: { x: null, f: null, source: 'best design found by the atlas (DE and SHADE, 25 runs each)' },
  evaluate(A) { return bocodeTrussEval(TRUSS25D, A); },
  gScale: [...new Array(25).fill(40000), ...new Array(6).fill(0.35)], constraintNames: trussNames(TRUSS25D),
});
def({
  id: 'truss72d4', name: '72-bar space truss, per-member, four loads (BoCoDe)', category: 'Structural', dim: 72,
  vars: memberVars(72), lower: new Array(72).fill(0.1), upper: new Array(72).fill(33.5),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(A) { return bocodeTrussEval(TRUSS72D4, A); },
  gScale: [...new Array(72).fill(25000), ...new Array(16).fill(0.25)], constraintNames: trussNames(TRUSS72D4),
});
def({
  id: 'truss72d1', name: '72-bar space truss, per-member, single load (BoCoDe)', category: 'Structural', dim: 72,
  vars: memberVars(72), lower: new Array(72).fill(0.1), upper: new Array(72).fill(33.5),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(A) { return bocodeTrussEval(TRUSS72D1, A); },
  gScale: [...new Array(72).fill(25000), ...new Array(16).fill(0.25)], constraintNames: trussNames(TRUSS72D1),
});

// ============================================================================ Batch 7 (v1.8): BoCoDe engineering problems, part 3
// Ported line by line from BoCoDe (Yu et al., MIT licence) and, for the microreactor models, from NEORL (MIT licence).

// ---------------------------------------------------------------- HOLOS-Quad microreactor: quadrant power surrogate (NEORL ex. 11)
const b64f32 = (s) => {
  const bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
  const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Float32Array(u8.buffer);
};
let QNET = null;
export function qpowerQuadrants(theta) {
  if (!QNET) QNET = QPOWER_LAYERS.map((L) => ({ ...L, W: b64f32(L.w), B: b64f32(L.b) }));
  let a = Float64Array.from(theta, (v) => Math.fround(v)); // the network takes float32 drum angles
  QNET.forEach((L, k) => {
    const o = new Float64Array(L.out);
    for (let j = 0; j < L.out; j++) o[j] = L.B[j];
    for (let i = 0; i < L.in; i++) { const ai = a[i]; if (ai === 0) continue; const row = i * L.out; for (let j = 0; j < L.out; j++) o[j] += ai * L.W[row + j]; }
    if (k < QNET.length - 1) for (let j = 0; j < L.out; j++) if (o[j] < 0) o[j] = 0;
    a = o;
  });
  const s = a[0] + a[1] + a[2] + a[3];
  return { raw: Array.from(a), powers: Array.from(a, (v) => v / s) };
}
const drumVars = Array.from({ length: 8 }, (_, i) => [`\\theta_${i + 1}`, `control-drum ${i + 1} angle`, 'rad']);
def({
  id: 'qpowermodel', name: 'Microreactor quadrant-power flattening', category: 'Nuclear', dim: 8,
  vars: drumVars, lower: new Array(8).fill(-Math.PI), upper: new Array(8).fill(Math.PI),
  best: { x: null, f: null, source: 'best design found by the atlas (the ideal, a perfectly flat split, is 0)' },
  evaluate(x) {
    const q = qpowerQuadrants(x);
    return { f: q.powers.reduce((s, p) => s + Math.abs(p - 0.25), 0), g: [], h: [], aux: q };
  },
  constraintNames: [],
});

// ---------------------------------------------------------------- HOLOS-Quad microreactor: reactivity worth model (Price, Radaideh & Kochunas 2022)
const RD = REACTIVITY_DATA;
function rmIntegrate(x, y, lb, ub) { // NEORL integrate(): trapezoids of j⁻ between lb and ub
  const n = x.length; let first = -1, last = -1;
  for (let i = 0; i < n; i++) if (x[i] > lb && x[i] < ub) { if (first < 0) first = i; last = i; }
  const lerp = (t, i) => ((t - x[i - 1]) / (x[i] - x[i - 1])) * (y[i] - y[i - 1]) + y[i - 1];
  if (first < 0) { let idx = 0; while (idx < n && x[idx] < lb) idx++; const yl = lerp(lb, idx), yu = lerp(ub, idx); return ((ub - lb) * (yu + yl)) / 2; }
  let full = 0; for (let i = first; i < last; i++) full += ((x[i + 1] - x[i]) * (y[i + 1] + y[i])) / 2;
  const yl = lerp(lb, first), lower = ((x[first] - lb) * (y[first] + yl)) / 2;
  const u = last + 1, yu = lerp(ub, u), upper = ((ub - x[u - 1]) * (y[u - 1] + yu)) / 2;
  return full + lower + upper;
}
function rmIntegrateSq(x, y, lb, ub) { // NEORL integrate_sq(): exact integral of the squared piecewise-linear j⁻
  const n = x.length; let first = -1, last = -1;
  for (let i = 0; i < n; i++) if (x[i] > lb && x[i] < ub) { if (first < 0) first = i; last = i; }
  const seg = (m, x0, y0, a, b) => ((m * m) / 3) * (b ** 3 - a ** 3) + (m * y0 - m * m * x0) * (b * b - a * a) + (m * x0 - y0) ** 2 * (b - a);
  if (first < 0) {
    let idx = 0; while (idx < n && x[idx] < lb) idx++;
    const yl = ((lb - x[idx - 1]) / (x[idx] - x[idx - 1])) * (y[idx] - y[idx - 1]) + y[idx - 1];
    const yu = ((ub - x[idx - 1]) / (x[idx] - x[idx - 1])) * (y[idx] - y[idx - 1]) + y[idx - 1];
    return seg((yu - yl) / (ub - lb), lb, yl, lb, ub);
  }
  let full = 0;
  for (let i = first; i < last; i++) { const m = (y[i + 1] - y[i]) / (x[i + 1] - x[i]); full += seg(m, x[i], y[i], x[i], x[i + 1]); }
  const yl = ((lb - x[first - 1]) / (x[first] - x[first - 1])) * (y[first] - y[first - 1]) + y[first - 1];
  const lower = seg((y[first] - yl) / (x[first] - lb), lb, yl, lb, x[first]);
  const yu = ((ub - x[last]) / (x[last + 1] - x[last])) * (y[last + 1] - y[last]) + y[last];
  const upper = seg((yu - y[last]) / (ub - x[last]), x[last], y[last], x[last], ub);
  return full + lower + upper;
}
export function reactivityWorth(pert) {
  const th = pert.map((t) => { let v = ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (v > Math.PI) v -= 2 * Math.PI; return v; });
  const C = RD.cangles, cfgA = [0, 3, 4, 7];
  const gam = [1]; for (let i = 0; i < 8; i++) { const T = cfgA.includes(i) ? RD.A : RD.B; gam.push(1 - rmIntegrate(T.centers, T.hist, th[i] - C[i] / 2, th[i] + C[i] / 2)); }
  const zeta = RD.alphas.map((row) => row.reduce((s, a, j) => s + gam[j] * a, 0));
  const parts = th.map((t, i) => {
    const c = C[i];
    const [b1, b2] = t > 0 && t < c ? [[c / 2, t + c / 2], [-c / 2, t - c / 2]] : t > -c && t < 0 ? [[t - c / 2, -c / 2], [t + c / 2, c / 2]] : [[t - c / 2, t + c / 2], [-c / 2, c / 2]];
    const T = cfgA.includes(i) ? RD.A : RD.B;
    return zeta[i] * (rmIntegrateSq(T.centers, T.hist, ...b1) - rmIntegrateSq(T.centers, T.hist, ...b2));
  });
  return { rho: parts.reduce((s, v) => s + v, 0), parts, theta: th };
}
def({
  id: 'reactivitymodel', name: 'Microreactor criticality targeting', category: 'Nuclear', dim: 8,
  vars: drumVars, lower: new Array(8).fill(-Math.PI), upper: new Array(8).fill(Math.PI),
  best: { x: null, f: null, source: 'best design found by the atlas (the ideal, the target reactivity exactly, is 0)' },
  evaluate(x) { const r = reactivityWorth(x); return { f: Math.abs(r.rho - 0.03308), g: [], h: [], aux: r }; },
  constraintNames: [],
});

// ---------------------------------------------------------------- cardinality-constrained portfolio, OR-Library port2 (Chang et al. 2000)
const P2N = PORT2.mu.length;
const P2SIG = PORT2.rho.map((row, i) => row.map((r, j) => r * (PORT2.sd[i] * PORT2.sd[j])));
export function portfolioDecode(x) {
  const n = P2N, sel = [], w = new Array(n).fill(0);
  for (let i = 0; i < n; i++) if (x[i] > 0.5) sel.push(i);
  const k = sel.length; if (!k) return { k, w, sel };
  let s = 0; for (const i of sel) s += Math.min(1, Math.max(0, x[n + i]));
  for (const i of sel) w[i] = s > 0 ? Math.min(1, Math.max(0, x[n + i])) / s : 1 / k;
  return { k, w, sel };
}
def({
  id: 'portfolioport2', name: 'Cardinality-constrained portfolio (DAX 100)', category: 'Finance', dim: 2 * P2N,
  vars: [...Array.from({ length: P2N }, (_, i) => [`z_{${i + 1}}`, `asset ${i + 1} selected`, '0/1']), ...Array.from({ length: P2N }, (_, i) => [`r_{${i + 1}}`, `raw weight, asset ${i + 1}`, '–'])],
  lower: new Array(2 * P2N).fill(0), upper: new Array(2 * P2N).fill(1),
  choices: Object.fromEntries(Array.from({ length: P2N }, (_, i) => [i, [0, 1]])),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(x) {
    const { k, w, sel } = portfolioDecode(x);
    if (!k) return { f: 1e-3 * 10, g: [], h: [], aux: { k, w, sel, risk: 0, ret: 0, pen: 1e-2 } };
    let risk = 0, ret = 0;
    for (const i of sel) { ret += PORT2.mu[i] * w[i]; for (const j of sel) risk += w[i] * P2SIG[i][j] * w[j]; }
    let viol = 0; for (const i of sel) viol += Math.max(0, 0.01 - w[i]) + Math.max(0, w[i] - 1);
    const pen = 1e-3 * Math.abs(k - 10) + 1e-2 * viol;
    return { f: 0.5 * risk - 0.5 * ret + pen, g: [], h: [], aux: { k, w, sel, risk, ret, pen } };
  },
  constraintNames: [],
});

// ---------------------------------------------------------------- thinned + phased 100-element linear array (Haupt 1994; BoCoDe)
const AU = 2001; // u-grid of BoCoDe: u = −1 … 1 in 2000 steps
let FFT2000 = null;
function fft2000(re, im) { // X_k = Σ_n x_n e^{+2πi nk/N}, N = 2000 = 2⁴·5³; iterative mixed-radix decimation in time
  const N = 2000, F = [2, 2, 2, 2, 5, 5, 5];
  if (!FFT2000) {
    const perm = [];
    (function leaves(off, stride, n, lev) { if (n === 1) { perm.push(off); return; } const p = F[lev]; for (let r = 0; r < p; r++) leaves(off + r * stride, stride * p, n / p, lev + 1); })(0, 1, N, 0);
    FFT2000 = { perm: Int32Array.from(perm), c: Float64Array.from({ length: N }, (_, k) => Math.cos((2 * Math.PI * k) / N)), s: Float64Array.from({ length: N }, (_, k) => Math.sin((2 * Math.PI * k) / N)),
      ar: new Float64Array(N), ai: new Float64Array(N), br: new Float64Array(N), bi: new Float64Array(N) };
  }
  const P = FFT2000, { perm, c, s } = P;
  let ar = P.ar, ai = P.ai, br = P.br, bi = P.bi;
  for (let i = 0; i < N; i++) { ar[i] = re[perm[i]]; ai[i] = im[perm[i]]; }
  let m = 1;
  for (let lev = F.length - 1; lev >= 0; lev--) {
    const p = F[lev], n = m * p, tw = N / n;
    for (let base = 0; base < N; base += n) {
      for (let k = 0; k < n; k++) {
        const km = k % m; let sr = 0, si = 0;
        for (let r = 0; r < p; r++) { const idx = ((r * k) % n) * tw, wr = c[idx], wi = s[idx], xr = ar[base + r * m + km], xi = ai[base + r * m + km]; sr += xr * wr - xi * wi; si += xr * wi + xi * wr; }
        br[base + k] = sr; bi[base + k] = si;
      }
    }
    [ar, br] = [br, ar]; [ai, bi] = [bi, ai]; m = n;
  }
  P.ar = ar; P.ai = ai; P.br = br; P.bi = bi;
  return [ar, ai];
}
export function arrayPattern(x) {
  const n = 100, re = new Float64Array(2000), im = new Float64Array(2000);
  let on = 0;
  for (let k = 0; k < n; k++) {
    const a = x[k] > 0.5 ? 1 : 0; on += a; if (!a) continue;
    const ph = Math.min(2 * Math.PI, Math.max(0, x[n + k])), sg = k % 2 ? -1 : 1; // (−1)ⁿ shifts the grid to u = −1 + k/1000
    re[k] = sg * Math.cos(ph); im[k] = sg * Math.sin(ph);
  }
  const [Xr, Xi] = fft2000(re, im), mag = new Float64Array(AU);
  for (let k = 0; k < 2000; k++) mag[k] = Math.hypot(Xr[k], Xi[k]);
  mag[2000] = mag[0];
  return { mag, on };
}
export function psllDb(mag) { // BoCoDe _psll_db: main lobe = walk from the global peak to the first minimum on each side
  let pk = 0; for (let i = 1; i < mag.length; i++) if (mag[i] > mag[pk]) pk = i;
  const peak = mag[pk]; if (peak <= 0) return { psll: 0, pk, lo: pk, hi: pk };
  let lo = pk; while (lo > 0 && mag[lo - 1] <= mag[lo]) lo--;
  let hi = pk; while (hi < mag.length - 1 && mag[hi + 1] <= mag[hi]) hi++;
  if (lo === 0 && hi === mag.length - 1) return { psll: 0, pk, lo, hi };
  let smax = -Infinity; for (let i = 0; i < mag.length; i++) if (i < lo || i > hi) smax = Math.max(smax, mag[i]);
  if (smax <= 0) return { psll: -300, pk, lo, hi };
  return { psll: 20 * Math.log10(smax / peak), pk, lo, hi };
}
def({
  id: 'thinnedarray', name: 'Thinned and phased linear antenna array', category: 'Electromagnetics', dim: 200,
  vars: [...Array.from({ length: 100 }, (_, i) => [`a_{${i + 1}}`, `element ${i + 1} on/off`, '0/1']), ...Array.from({ length: 100 }, (_, i) => [`\\varphi_{${i + 1}}`, `element ${i + 1} phase`, 'rad'])],
  lower: [...new Array(100).fill(0), ...new Array(100).fill(0)], upper: [...new Array(100).fill(1), ...new Array(100).fill(2 * Math.PI)],
  choices: Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i, [0, 1]])),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(x) {
    const p = arrayPattern(x);
    if (p.on < 4) return { f: 0, g: [], h: [], aux: { ...p, psll: 0, pk: 0, lo: 0, hi: 0 } };
    const s = psllDb(p.mag);
    return { f: s.psll, g: [], h: [], aux: { ...p, ...s } };
  },
  constraintNames: [],
});

// ---------------------------------------------------------------- 120-bar dome and 200-bar plane truss, per-member, as coded by BoCoDe
function rawTruss(R, E) {
  const nd = R.dim, fixed = [], L = {};
  R.supports.forEach((s, j) => { if (s === 1) for (let a = 0; a < nd; a++) fixed.push(nd * j + a); });
  R.loads.forEach(([j, F]) => F.forEach((v, a) => { if (v) L[nd * j + a] = (L[nd * j + a] ?? 0) + v; }));
  return { nodes: R.nodes, members: R.members, fixed, loads: L, E: E ?? R.E, free: R.supports.map((s, j) => (s === 1 ? -1 : j)).filter((j) => j >= 0) };
}
export const TRUSS120D = { ...rawTruss(TRUSS120D_RAW, 30450000), rho: 0.288, sigmaMax: 34800, dispMax: 0.1969 };
export const TRUSS200D = { ...rawTruss(TRUSS200D_RAW, 3e4), rho: 0.283, sigmaMax: 10000 };
def({
  id: 'truss120d', name: '120-bar dome, per-member (BoCoDe)', category: 'Structural', dim: 120,
  vars: memberVars(120), lower: new Array(120).fill(0.775), upper: new Array(120).fill(20),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(A) {
    const T = TRUSS120D, r = solveTruss(T, A);
    const weight = T.rho * A.reduce((s, a, e) => s + a * r.length[e], 0);
    // BoCoDe: running maximum over free joints, compared by the largest signed component, recorded as the largest |component|
    let maxDist = 0;
    for (const j of T.free) { const c = [r.u[3 * j], r.u[3 * j + 1], r.u[3 * j + 2]]; if (Math.max(...c) > maxDist) maxDist = Math.max(...c.map(Math.abs)); }
    return { f: weight, g: [...r.stress.map((s) => Math.abs(s) - T.sigmaMax), maxDist - T.dispMax], h: [], aux: { ...r, weight, maxDist } };
  },
  gScale: [...new Array(120).fill(34800), 0.1969],
  constraintNames: [...Array.from({ length: 120 }, (_, e) => `|σ| ≤ 34.8 ksi, member ${e + 1}`), 'displacement measure ≤ 0.1969 in'],
});
def({
  id: 'truss200d', name: '200-bar plane truss, per-member (BoCoDe)', category: 'Structural', dim: 200,
  vars: memberVars(200), lower: new Array(200).fill(0.1), upper: new Array(200).fill(33.7),
  best: { x: null, f: null, source: 'best design found by the atlas' },
  evaluate(A) {
    const T = TRUSS200D, r = solveTrussBanded(T, A);
    const weight = T.rho * A.reduce((s, a, e) => s + a * r.length[e], 0);
    return { f: weight, g: r.stress.map((s) => Math.abs(s) - T.sigmaMax), h: [], aux: { ...r, weight } };
  },
  gScale: new Array(200).fill(10000),
  constraintNames: Array.from({ length: 200 }, (_, e) => `|σ| ≤ 10 ksi, member ${e + 1}`),
});

// ============================================================================ Batch 8 (v1.9): CEC 2020 RC22–RC27, RC30 and the piston lever
// Ported line by line from the official CEC 2020 real-world constrained suite (Kumar et al. 2020; cec20_func.m) and, for the
// piston lever, from its standard formulation. Cross-checked against the enoppy implementations at random points.

// ---------------------------------------------------------------- RC22 planetary gear train (Savsani et al. 2016)
const PG_P = [3, 4, 5], PG_M = [1.75, 2, 2.25, 2.5, 2.75, 3.0];
def({
  id: 'planetarygear', name: 'Planetary gear train (CEC 2020 RC22)', category: 'Mechanical', dim: 9,
  vars: [['N_1', 'sun teeth', '–'], ['N_2', 'planet teeth, stage 1', '–'], ['N_3', 'planet teeth, stage 2', '–'], ['N_4', 'second sun teeth', '–'], ['N_5', 'second planet teeth', '–'], ['N_6', 'ring teeth', '–'], ['p', 'number of planets (index: 3, 4, 5)', '–'], ['m_1', 'module, stage 1 (index)', 'mm'], ['m_2', 'module, stage 2 (index)', 'mm']],
  lower: [17, 14, 14, 17, 14, 48, 1, 1, 1], upper: [96, 54, 51, 46, 51, 124, 3, 6, 6],
  discrete: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 0.52576870748; global optimum of the coded problem by the atlas' },
  evaluate(x) {
    const [N1, N2, N3, N4, N5, N6] = x.slice(0, 6).map((v) => Math.round(Math.abs(v)));
    const p = PG_P[Math.round(Math.abs(x[6])) - 1], m1 = PG_M[Math.round(Math.abs(x[7])) - 1], m2 = PG_M[Math.round(Math.abs(x[8])) - 1];
    const i1 = N6 / N4, i2 = (N6 * (N1 * N3 + N2 * N4)) / (N1 * N3 * (N6 - N4)), iR = -((N2 * N6) / (N1 * N3));
    const f = Math.max(i1 - 3.11, i2 - 1.84, iR + 3.11); // as coded: signed errors, not absolute values
    const Dmax = 220, d = 0.5;
    const ca = ((N6 - N3) ** 2 + (N4 + N5) ** 2 - (N3 + N5) ** 2) / (2 * (N6 - N3) * (N4 + N5)), beta = Math.acos(ca);
    const g = [m2 * (N6 + 2.5) - Dmax, m1 * (N1 + N2) + m1 * (N2 + 2) - Dmax, m2 * (N4 + N5) + m2 * (N5 + 2) - Dmax, Math.abs(m1 * (N1 + N2) - m2 * (N6 - N3)) - m1 - m2,
      -((N1 + N2) * Math.sin(Math.PI / p) - N2 - 2 - d), -((N6 - N3) * Math.sin(Math.PI / p) - N3 - 2 - d), -((N4 + N5) * Math.sin(Math.PI / p) - N5 - 2 - d),
      Number.isNaN(beta) ? 1e6 : (N3 + N5 + 2 + d) ** 2 - ((N6 - N3) ** 2 + (N4 + N5) ** 2 - 2 * (N6 - N3) * (N4 + N5) * Math.cos((2 * Math.PI) / p - beta)),
      -(N6 - 2 * N3 - N4 - 4 - 2 * d), -(N6 - N4 - 2 * N5 - 4 - 2 * d)];
    return { f, g, h: [(N6 - N4) % p], aux: { N: [N1, N2, N3, N4, N5, N6], p, m1, m2, i1, i2, iR } };
  },
  gScale: [220, 220, 220, 1, 1, 1, 1, 100, 1, 1],
  constraintNames: ['ring outer diameter ≤ 220 mm', 'stage 1 envelope ≤ 220 mm', 'stage 2 envelope ≤ 220 mm', 'centre-distance match', 'planet clearance, stage 1', 'planet clearance, ring', 'planet clearance, stage 2', 'adjacent planets clear (stage 2)', 'ring–planet–sun fit', 'ring–second planet fit'],
  equalityNames: ['(N₆ − N₄) divisible by p (assembly)'],
});

// ---------------------------------------------------------------- RC23 step-cone pulley (Rao 1996)
export function stepCone(x) {
  const d = x.slice(0, 4).map((v) => v * 1e-3), w = x[4] * 1e-3, N = 350, Ns = [750, 450, 250, 150], rho = 7200, a = 3, mu = 0.35, s = 1.75e6, t = 8e-3;
  const f = rho * w * (Math.PI / 4) * d.reduce((acc, di, k) => acc + di * di * (1 + (Ns[k] / N) ** 2), 0);
  const C = d.map((di, k) => ((Math.PI * di) / 2) * (1 + Ns[k] / N) + ((Ns[k] / N - 1) ** 2 * di * di) / (4 * a) + 2 * a);
  const wrap = d.map((di, k) => Math.PI - 2 * Math.asin(((Ns[k] / N - 1) * di) / (2 * a)));
  const R = wrap.map((th) => Math.exp(mu * th)), P = d.map((di, k) => (s * t * w * (1 - Math.exp(-mu * wrap[k])) * Math.PI * di * Ns[k]) / 60);
  return { f, C, R, P };
}
def({
  id: 'stepconepulley', name: 'Step-cone pulley (CEC 2020 RC23)', category: 'Mechanical', dim: 5,
  vars: [['d_1', 'step 1 diameter', 'mm'], ['d_2', 'step 2 diameter', 'mm'], ['d_3', 'step 3 diameter', 'mm'], ['d_4', 'step 4 diameter', 'mm'], ['w', 'belt width', 'mm']],
  lower: [0, 0, 0, 0, 0], upper: [60, 60, 90, 90, 90],
  best: { x: null, f: null, source: 'CEC 2020 best known 16.069868725; refined by the atlas' },
  evaluate(x) {
    const m = stepCone(x), hp = 0.75 * 745.6998;
    return { f: m.f, g: [...m.R.map((r) => 2 - r), ...m.P.map((p) => hp - p)], h: [m.C[0] - m.C[1], m.C[0] - m.C[2], m.C[0] - m.C[3]], aux: m };
  },
  gScale: [1, 1, 1, 1, 559.27, 559.27, 559.27, 559.27],
  constraintNames: ['tension ratio ≥ 2, step 1', 'tension ratio ≥ 2, step 2', 'tension ratio ≥ 2, step 3', 'tension ratio ≥ 2, step 4', 'power ≥ 0.75 hp, step 1', 'power ≥ 0.75 hp, step 2', 'power ≥ 0.75 hp, step 3', 'power ≥ 0.75 hp, step 4'],
  equalityNames: ['belt length: step 1 = step 2', 'belt length: step 1 = step 3', 'belt length: step 1 = step 4'],
});

// ---------------------------------------------------------------- RC24 robot gripper (Osyczka et al.), objective via MATLAB's fminbnd
export function fminbnd(fn, ax, bx, tol = 1e-4) { // port of MATLAB fminbnd (Brent's golden-section / parabolic search)
  const seps = Math.sqrt(2.220446049250313e-16), c = 0.5 * (3 - Math.sqrt(5));
  let a = ax, b = bx, v = a + c * (b - a), w = v, xf = v, d = 0, e = 0, x = xf, fx = fn(x), fv = fx, fw = fx;
  let xm = 0.5 * (a + b), tol1 = seps * Math.abs(xf) + tol / 3, tol2 = 2 * tol1, nf = 1;
  const sgn = (z) => Math.sign(z) + (z === 0 ? 1 : 0);
  while (Math.abs(xf - xm) > tol2 - 0.5 * (b - a) && nf < 500) {
    let gs = true;
    if (Math.abs(e) > tol1) {
      gs = false;
      let r = (xf - w) * (fx - fv), q = (xf - v) * (fx - fw), p = (xf - v) * q - (xf - w) * r;
      q = 2 * (q - r); if (q > 0) p = -p; q = Math.abs(q); r = e; e = d;
      if (Math.abs(p) < Math.abs(0.5 * q * r) && p > q * (a - xf) && p < q * (b - xf)) {
        d = p / q; x = xf + d;
        if (x - a < tol2 || b - x < tol2) d = tol1 * sgn(xm - xf);
      } else gs = true;
    }
    if (gs) { e = xf >= xm ? a - xf : b - xf; d = c * e; }
    x = xf + sgn(d) * Math.max(Math.abs(d), tol1);
    const fu = fn(x); nf++;
    if (fu <= fx) { if (x >= xf) a = xf; else b = xf; v = w; fv = fw; w = xf; fw = fx; xf = x; fx = fu; }
    else {
      if (x < xf) a = x; else b = x;
      if (fu <= fw || w === xf) { v = w; fv = fw; w = x; fw = fu; } else if (fu <= fv || v === xf || v === w) { v = x; fv = fu; }
    }
    xm = 0.5 * (a + b); tol1 = seps * Math.abs(xf) + tol / 3; tol2 = 2 * tol1;
  }
  return { x: xf, f: fx };
}
export function gripperForce([a, b, c, e, , l], z, P = 100) {
  const s = Math.sqrt((l - z) ** 2 + e * e);
  const al = Math.acos((a * a + (l - z) ** 2 + e * e - b * b) / (2 * a * s)), be = Math.acos((b * b + (l - z) ** 2 + e * e - a * a) / (2 * b * s));
  return (P * b * Math.sin(al + be)) / (2 * c * Math.cos(al + Math.atan(e / (l - z))));
}
def({
  id: 'robotgripper', name: 'Robot gripper (CEC 2020 RC24)', category: 'Mechanical', dim: 7,
  vars: [['a', 'link a', 'mm'], ['b', 'link b', 'mm'], ['c', 'link c', 'mm'], ['e', 'offset e', 'mm'], ['f', 'offset f', 'mm'], ['l', 'actuator distance l', 'mm'], ['\\delta', 'jaw angle', 'rad']],
  lower: [10, 10, 100, 0, 10, 100, 1], upper: [150, 150, 200, 50, 150, 300, 3.14],
  best: { x: null, f: null, source: 'CEC 2020 best known 2.5287918415; best design found by the atlas' },
  evaluate(x) {
    const [a, b, c, e, ff, l, delta] = x, Z = 99.9999;
    let bad = false; const F = (z) => { const v = gripperForce(x, z); if (!Number.isFinite(v)) bad = true; return v; };
    const mx = fminbnd((z) => -F(z), 0, Z), mn = fminbnd(F, 0, Z);
    let f = -mx.f - mn.f; // = max force − min force over the actuator stroke, each found by fminbnd as in the official code
    if (bad) f = 1e4; // the linkage cannot reach part of the stroke (complex angles in MATLAB, where the code then returns 1e4)
    const s0 = Math.sqrt(l * l + e * e), sm = Math.sqrt((l - Z) ** 2 + e * e);
    const beta0 = Math.acos((b * b + l * l + e * e - a * a) / (2 * b * s0)) - Math.atan(e / l);
    const betam = Math.acos((b * b + (l - Z) ** 2 + e * e - a * a) / (2 * b * sm)) - Math.atan(e / (l - Z));
    const Yxmin = 2 * (e + ff + c * Math.sin(betam + delta)), Yxmax = 2 * (e + ff + c * Math.sin(beta0 + delta));
    let g = [Yxmin - 50, -Yxmin, 100 - Yxmax, Yxmax - 150, l * l + e * e - (a + b) ** 2, b * b - (a - e) ** 2 - (l - Z) ** 2, Z - l];
    if (!Number.isFinite(f)) f = 1e4; // MATLAB: complex values → 1e4
    g = g.map((v) => (Number.isFinite(v) ? v : 1e4));
    return { f, g, h: [], aux: { Fmax: -mx.f, Fmin: mn.f, zmax: mx.x, zmin: mn.x, Yxmin, Yxmax } };
  },
  gScale: [50, 50, 100, 150, 1e4, 1e4, 100],
  constraintNames: ['jaw opening at full stroke ≥ 50 mm', 'jaw opening at full stroke ≥ 0', 'jaw opening at rest ≥ 100 mm', 'jaw opening at rest ≤ 150 mm', 'links reach: l² + e² ≤ (a + b)²', 'geometry at full stroke', 'actuator distance l ≥ stroke'],
});

// ---------------------------------------------------------------- RC25 hydrostatic thrust bearing (Siddall 1982), as coded by CEC 2020
export function thrustBearing([R, Ro, mu, Q]) {
  const gamma = 0.0307, C = 0.5, n = -3.55, C1 = 10.04, N = 750;
  const P = (Math.log10(Math.log10(8.122e6 * mu + 0.8)) - C1) / n, delT = 2 * (10 ** P - 560), Ef = 9336 * Q * gamma * C * delT;
  const h = ((2 * Math.PI * N) / 60) ** 2 * ((2 * Math.PI * mu) / Ef) * (R ** 4 / 4 - Ro ** 4 / 4) - 1e-5;
  const Po = ((6 * mu * Q) / (Math.PI * h ** 3)) * Math.log(R / Ro), W = ((Math.PI * Po) / 2) * ((R * R - Ro * Ro) / (Math.log(R / Ro) - 1e-5));
  return { f: ((Q * Po) / 0.7 + Ef) / 12, delT, Ef, h, Po, W };
}
def({
  id: 'hydrostaticbearing', name: 'Hydrostatic thrust bearing (CEC 2020 RC25)', category: 'Mechanical', dim: 4,
  vars: [['R', 'bearing step radius', 'in'], ['R_0', 'recess radius', 'in'], ['\\mu', 'oil viscosity', 'lb·s/in²'], ['Q', 'flow rate', 'in³/s']],
  lower: [1, 1, 1e-6, 1], upper: [16, 16, 16e-6, 16],
  best: { x: null, f: null, source: 'CEC 2020 best known 1625.4428092; refined by the atlas' },
  evaluate(x) {
    const [R, Ro, , Q] = x, m = thrustBearing(x);
    const g = [101000 - m.W, m.Po - 1000, m.delT - 50, 0.001 - m.h, Ro - R, (0.0307 / (386.4 * m.Po)) * (Q / (2 * Math.PI * R * m.h)) - 0.001, m.W / (Math.PI * (R * R - Ro * Ro) + 1e-5) - 5000];
    return { f: m.f, g, h: [], aux: m };
  },
  gScale: [101000, 1000, 50, 0.001, 1, 0.001, 5000],
  constraintNames: ['load capacity ≥ 101 000 lb', 'inlet pressure ≤ 1000 psi', 'temperature rise ≤ 50 °F', 'film thickness ≥ 0.001 in', 'recess inside the step', 'flow term ≤ 0.001 (laminar)', 'mean pressure ≤ 5000 psi'],
});

// ---------------------------------------------------------------- RC26 four-stage gearbox (Pomrehn & Papalambros 1995), as coded by CEC 2020
const GB_B = [3.175, 5.715, 8.255, 12.7], GB_XY = [12.7, 25.4, 38.1, 50.8, 63.5, 76.2, 88.9, 101.6, 114.3];
export function gearbox(x) {
  const r = x.map((v) => Math.round(v));
  const [Np1, Ng1, Np2, Ng2, Np3, Ng3, Np4, Ng4] = r;
  const b = r.slice(8, 12).map((k) => GB_B[k - 1]), P = r.slice(12, 22).map((k) => GB_XY[k - 1]);
  const [xp1, xg1, xg2, xg3, xg4, yp1, yg1, yg2, yg3, yg4] = P;
  const c = [Math.hypot(xg1 - xp1, yg1 - yp1), Math.hypot(xg2 - xp1, yg2 - yp1), Math.hypot(xg3 - xp1, yg3 - yp1), Math.hypot(xg4 - xp1, yg4 - yp1)];
  return { r, b, c, Np: [Np1, Np2, Np3, Np4], Ng: [Ng1, Ng2, Ng3, Ng4], xp1, yp1, xg: [xg1, xg2, xg3, xg4], yg: [yg1, yg2, yg3, yg4] };
}
def({
  id: 'fourstagegearbox', name: 'Four-stage gearbox (CEC 2020 RC26)', category: 'Mechanical', dim: 22,
  vars: [...[1, 2, 3, 4].flatMap((k) => [[`N_{p${k}}`, `pinion teeth, stage ${k}`, '–'], [`N_{g${k}}`, `gear teeth, stage ${k}`, '–']]), ...[1, 2, 3, 4].map((k) => [`b_${k}`, `face width, stage ${k} (index)`, 'mm']),
    ['x_{p1}', 'pinion 1 x position (index)', 'mm'], ...[1, 2, 3, 4].map((k) => [`x_{g${k}}`, `gear ${k} x position (index)`, 'mm']), ['y_{p1}', 'pinion 1 y position (index)', 'mm'], ...[1, 2, 3, 4].map((k) => [`y_{g${k}}`, `gear ${k} y position (index)`, 'mm'])],
  lower: [...new Array(8).fill(7), ...new Array(14).fill(1)], upper: [...new Array(8).fill(76), ...new Array(4).fill(4), ...new Array(10).fill(9)],
  discrete: Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i, 1])),
  best: { x: null, f: null, source: 'CEC 2020 best known 35.359231973; best design found by the atlas' },
  evaluate(x) {
    const G = gearbox(x), [Np1, Np2, Np3, Np4] = G.Np, [Ng1, Ng2, Ng3, Ng4] = G.Ng, [b1, b2, b3, b4] = G.b, [c1, c2, c3, c4] = G.c;
    const { xp1, yp1 } = G, [xg1, xg2, xg3, xg4] = G.xg, [yg1, yg2, yg3, yg4] = G.yg;
    const CRmin = 1.4, dmin = 25.4, phi = (20 * Math.PI) / 180, W = 55.9, JR = 0.2, Km = 1.6, Ko = 1.5, Lmax = 127, sH = 3290, sN = 2090, w1 = 5000, wmin = 245, wmax = 255, Cp = 464;
    const sq = (v) => v * v;
    const f = (Math.PI / 1000) * (b1 * sq(c1) * (sq(Np1) + sq(Ng1)) / sq(Np1 + Ng1) + b2 * sq(c2) * (sq(Np2) + sq(Ng2)) / sq(Np2 + Ng2) + b3 * sq(c3) * (sq(Np3) + sq(Ng3)) / sq(Np3 + Ng3) + b4 * sq(c4) * (sq(Np4) + sq(Ng4)) / sq(Np4 + Ng4));
    const ratio = [1, Ng1 / Np1, (Ng1 * Ng2) / (Np1 * Np2), (Ng1 * Ng2 * Ng3) / (Np1 * Np2 * Np3)];
    const Np = [Np1, Np2, Np3, Np4], Ng = [Ng1, Ng2, Ng3, Ng4], B = [b1, b2, b3, b4], Cc = [c1, c2, c3, c4];
    const bend = sN * JR / (0.0167 * W * Ko * Km), pit = sq(sH / Cp) * (Math.sin(phi) * Math.cos(phi)) / (0.0334 * W * Ko * Km);
    const g = [];
    for (let k = 0; k < 4; k++) g.push(((366000 * ratio[k]) / (Math.PI * w1) + (2 * Cc[k] * Np[k]) / (Np[k] + Ng[k])) * (sq(Np[k] + Ng[k]) / (4 * B[k] * sq(Cc[k]) * Np[k])) - bend);
    for (let k = 0; k < 4; k++) g.push(((366000 * ratio[k]) / (Math.PI * w1) + (2 * Cc[k] * Np[k]) / (Np[k] + Ng[k])) * ((Np[k] + Ng[k]) ** 3 / (4 * B[k] * sq(Cc[k]) * Ng[k] * sq(Np[k]))) - pit);
    const cr = (n) => n * Math.sqrt(sq(Math.sin(phi)) / 4 + 1 / n + sq(1 / n));
    for (let k = 0; k < 4; k++) g.push(CRmin * Math.PI * Math.cos(phi) - cr(Np[k]) - cr(Ng[k]) + (Math.sin(phi) * (Np[k] + Ng[k])) / 2);
    for (let k = 0; k < 4; k++) g.push(dmin - (2 * Cc[k] * Np[k]) / (Np[k] + Ng[k]));
    for (let k = 0; k < 4; k++) g.push(dmin - (2 * Cc[k] * Ng[k]) / (Np[k] + Ng[k]));
    const xpk = [xp1, xg2, xg3, xg4], ypk = [yp1, yg2, yg3, yg4], rp = (k) => ((Np[k] + 2) * Cc[k]) / (Np[k] + Ng[k]), rg = (k) => ((Ng[k] + 2) * Cc[k]) / (Np[k] + Ng[k]);
    for (let k = 0; k < 4; k++) g.push(xpk[k] + rp(k) - Lmax);
    for (let k = 0; k < 4; k++) g.push(-xpk[k] + rp(k));
    for (let k = 0; k < 4; k++) g.push(ypk[k] + rp(k) - Lmax);
    for (let k = 0; k < 4; k++) g.push(-ypk[k] + rp(k));
    const xgk = [xg1, xg2, xg3, xg4], ygk = [yg1, yg2, yg3, yg4];
    for (let k = 0; k < 4; k++) g.push(xgk[k] + rg(k) - Lmax);
    for (let k = 0; k < 4; k++) g.push(-xgk[k] + rg(k));
    for (let k = 0; k < 4; k++) g.push(ygk[k] + rg(k) - Lmax);
    for (let k = 0; k < 4; k++) g.push(-ygk[k] + rg(k));
    // face-width-dependent ranges of N_p + N_g (Lagrange-style selector polynomials, as coded)
    const sel = (bk, drop) => [3.175, 5.715, 8.255, 12.7].filter((v) => v !== drop).reduce((acc, v) => acc * (bk - v), 1);
    const rows = [[0.945, 3.175, -1, 'c'], [0.646, 5.715, 1, 'c'], [0.504, 8.255, -1, 'c'], [0.0, 12.7, 1, 'c'], [-1.812, 3.175, -1, 'n'], [-0.945, 5.715, 1, 'n'], [-0.646, 8.255, -1, 'n'], [-0.504, 12.7, 1, 'n']];
    for (const [coef, drop, sg, kind] of rows) for (let k = 0; k < 4; k++) {
      let NpT = Np[k]; if (coef === -0.646 && k === 2) NpT = Np2; if (coef === -0.646 && k === 3) NpT = Np3; // typos of the official code (g79, g80) kept
      const lin = kind === 'c' ? coef * Cc[k] - Np[k] - Ng[k] : coef * Cc[k] + NpT + Ng[k];
      g.push(lin * sel(B[k], drop) * sg);
    }
    g.push(wmin - (w1 * Np1 * Np2 * Np3 * Np4) / (Ng1 * Ng2 * Ng3 * Ng4), -wmax + (w1 * Np1 * Np2 * Np3 * Np4) / (Ng1 * Ng2 * Ng3 * Ng4));
    return { f, g: g.map((v) => (Math.abs(v) === Infinity ? 1e6 : v)), h: [], aux: G };
  },
  constraintNames: [...[1, 2, 3, 4].map((k) => `bending stress, stage ${k}`), ...[1, 2, 3, 4].map((k) => `contact stress, stage ${k}`), ...[1, 2, 3, 4].map((k) => `contact ratio ≥ 1.4, stage ${k}`), ...[1, 2, 3, 4].map((k) => `pinion pitch diameter ≥ 25.4, stage ${k}`), ...[1, 2, 3, 4].map((k) => `gear pitch diameter ≥ 25.4, stage ${k}`),
    ...['x ≤ Lmax (pinion)', 'x ≥ 0 (pinion)', 'y ≤ Lmax (pinion)', 'y ≥ 0 (pinion)', 'x ≤ Lmax (gear)', 'x ≥ 0 (gear)', 'y ≤ Lmax (gear)', 'y ≥ 0 (gear)'].flatMap((n) => [1, 2, 3, 4].map((k) => `housing: ${n}, stage ${k}`)),
    ...Array.from({ length: 32 }, (_, i) => `tooth-sum range for face width, #${i + 1}`), 'output speed ≥ 245 rpm', 'output speed ≤ 255 rpm'],
});

// ---------------------------------------------------------------- RC27 ten-bar truss with frequency constraints (Grandhi & Venkayya 1988)
export const TRUSS10F = {
  nodes: [[18.288, 9.144], [18.288, 0], [9.144, 9.144], [9.144, 0], [0, 9.144], [0, 0]],
  members: [[2, 4], [0, 2], [3, 5], [1, 3], [2, 3], [0, 1], [3, 4], [2, 5], [1, 2], [0, 3]],
  E: 6.98e10, rho: 2770, added: 454, fixedNodes: [4, 5],
};
function symEigen(A, n) { // cyclic Jacobi for a dense symmetric n×n matrix (row-major); ascending eigenvalues and their vectors
  const a = Float64Array.from(A), V = new Float64Array(n * n);
  for (let i = 0; i < n; i++) V[i * n + i] = 1;
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i * n + j] ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      const apq = a[p * n + q]; if (Math.abs(apq) < 1e-300) continue;
      const th = (a[q * n + q] - a[p * n + p]) / (2 * apq), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), cs = 1 / Math.sqrt(t * t + 1), sn = t * cs;
      for (let k = 0; k < n; k++) { const akp = a[k * n + p], akq = a[k * n + q]; a[k * n + p] = cs * akp - sn * akq; a[k * n + q] = sn * akp + cs * akq; }
      for (let k = 0; k < n; k++) { const apk = a[p * n + k], aqk = a[q * n + k]; a[p * n + k] = cs * apk - sn * aqk; a[q * n + k] = sn * apk + cs * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k * n + p], vkq = V[k * n + q]; V[k * n + p] = cs * vkp - sn * vkq; V[k * n + q] = sn * vkp + cs * vkq; }
    }
  }
  const idx = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[i * n + i] - a[j * n + j]);
  return { values: idx.map((i) => a[i * n + i]), vectors: idx.map((i) => Array.from({ length: n }, (_, k) => V[k * n + i])) };
}
export function truss10Frequencies(A) {
  const T = TRUSS10F, nn = T.nodes.length, nd = 2 * nn, K = new Float64Array(nd * nd), M = new Float64Array(nd * nd);
  T.members.forEach(([i, j], e) => {
    const dx = T.nodes[j][0] - T.nodes[i][0], dy = T.nodes[j][1] - T.nodes[i][1], L = Math.hypot(dx, dy), l = dx / L, m = dy / L;
    const t = [l, m, -l, -m], idx = [2 * i, 2 * i + 1, 2 * j, 2 * j + 1], k = (A[e] * T.E) / L, me = (T.rho * L * A[e]) / 6;
    const Me = [[2, 0, 1, 0], [0, 2, 0, 1], [1, 0, 2, 0], [0, 1, 0, 2]];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { K[idx[a] * nd + idx[b]] += k * t[a] * t[b]; M[idx[a] * nd + idx[b]] += me * Me[a][b]; }
  });
  for (let d = 0; d < nd; d++) M[d * nd + d] += T.added;
  const free = []; for (let d = 0; d < nd; d++) if (!T.fixedNodes.includes(Math.floor(d / 2))) free.push(d);
  const n = free.length, Kf = new Float64Array(n * n), Mf = new Float64Array(n * n);
  free.forEach((p, a) => free.forEach((q, b) => { Kf[a * n + b] = K[p * nd + q]; Mf[a * n + b] = M[p * nd + q]; }));
  const Lc = new Float64Array(n * n); // M = L Lᵀ; C = L⁻¹ K L⁻ᵀ has the same eigenvalues as (K, M)
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = Mf[i * n + j]; for (let k = 0; k < j; k++) s -= Lc[i * n + k] * Lc[j * n + k]; Lc[i * n + j] = i === j ? Math.sqrt(s) : s / Lc[j * n + j]; }
  const Y = new Float64Array(n * n); // Y = L⁻¹ K
  for (let c = 0; c < n; c++) for (let i = 0; i < n; i++) { let s = Kf[i * n + c]; for (let k = 0; k < i; k++) s -= Lc[i * n + k] * Y[k * n + c]; Y[i * n + c] = s / Lc[i * n + i]; }
  const C = new Float64Array(n * n); // C = Y L⁻ᵀ, i.e. solve L Cᵀ = Yᵀ
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) { let s = Y[r * n + i]; for (let k = 0; k < i; k++) s -= Lc[i * n + k] * C[r * n + k]; C[r * n + i] = s / Lc[i * n + i]; }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const v = 0.5 * (C[i * n + j] + C[j * n + i]); C[i * n + j] = v; C[j * n + i] = v; }
  const E = symEigen(C, n);
  // mode shapes in physical coordinates: x = L⁻ᵀ y, scattered back to all DOFs (for the 3-D view)
  const modes = E.vectors.slice(0, 3).map((y) => {
    const z = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let sum = y[i]; for (let k = i + 1; k < n; k++) sum -= Lc[k * n + i] * z[k]; z[i] = sum / Lc[i * n + i]; }
    const u = new Array(nd).fill(0); free.forEach((d, i) => { u[d] = z[i]; }); return u;
  });
  const freq = E.values.map((w2) => Math.sqrt(w2) / (2 * Math.PI));
  freq.modes = modes;
  return freq;
}
def({
  id: 'truss10freq', name: 'Ten-bar truss with frequency limits (CEC 2020 RC27)', category: 'Structural', dim: 10,
  vars: Array.from({ length: 10 }, (_, i) => [`A_{${i + 1}}`, `area, member ${i + 1}`, 'm²']),
  lower: new Array(10).fill(0.645e-4), upper: new Array(10).fill(50e-4),
  best: { x: null, f: null, source: 'CEC 2020 best known 524.45076066; best design found by the atlas' },
  evaluate(A) {
    const T = TRUSS10F, fr = truss10Frequencies(A);
    const mass = A.reduce((s, a, e) => { const [i, j] = T.members[e]; return s + T.rho * a * Math.hypot(T.nodes[j][0] - T.nodes[i][0], T.nodes[j][1] - T.nodes[i][1]); }, 0);
    return { f: mass, g: [7 / fr[0] - 1, 15 / fr[1] - 1, 20 / fr[2] - 1], h: [], aux: { freq: Array.from(fr), modes: fr.modes } };
  },
  constraintNames: ['first frequency ≥ 7 Hz', 'second frequency ≥ 15 Hz', 'third frequency ≥ 20 Hz'],
});

// ---------------------------------------------------------------- RC30 tension/compression spring, case 2 (as coded by CEC 2020)
export const CEC_GAUGES = [0.009, 0.0095, 0.0104, 0.0118, 0.0128, 0.0132, 0.014, 0.015, 0.0162, 0.0173, 0.018, 0.020, 0.023, 0.025, 0.028, 0.032, 0.035, 0.041, 0.047, 0.054, 0.063, 0.072, 0.080, 0.092, 0.0105, 0.120, 0.135, 0.148, 0.162, 0.177, 0.192, 0.207, 0.225, 0.244, 0.263, 0.283, 0.307, 0.331, 0.362, 0.394, 0.4375, 0.500];
def({
  id: 'springcec30', name: 'Compression spring, catalogue wire (CEC 2020 RC30)', category: 'Mechanical', dim: 3,
  vars: [['N', 'active coils', '–'], ['D', 'mean coil diameter', 'in'], ['k', 'wire gauge index (1–42)', '–']],
  lower: [1, 0.6, 1], upper: [70, 3, 42], discrete: { 0: 1, 2: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 2.6138840583; global optimum of the coded problem by the atlas' },
  evaluate(x) {
    const N = Math.round(x[0]), D = x[1], d = CEC_GAUGES[Math.round(x[2]) - 1];
    const cf = (4 * D / d - 1) / (4 * D / d - 4) + (0.615 * d) / D, K = (11.5e6 * d ** 4) / (8 * N * D ** 3), lf = 1000 / K + 1.05 * (N + 2) * d, sigp = 300 / K;
    const g = [(8000 * cf * D) / (Math.PI * d ** 3) - 189000, lf - 14, 0.2 - d, D - 3, 3 - D / d, sigp - 6, sigp + 700 / K + 1.05 * (N + 2) * d - lf, 1.25 - 700 / K];
    return { f: (Math.PI ** 2 * D * d * d * (N + 2)) / 4, g, h: [], aux: { d, K, C: D / d, index: D / d } };
  },
  gScale: [189000, 14, 0.2, 3, 3, 6, 1, 1.25],
  constraintNames: ['shear stress ≤ 189 ksi', 'free length ≤ 14 in', 'wire diameter ≥ 0.2 in', 'coil diameter ≤ 3 in', 'spring index ≥ 3', 'preload deflection ≤ 6 in', 'deflection balance (identically 0)', 'working deflection ≥ 1.25 in'],
});

// ---------------------------------------------------------------- piston lever (Vanderplaats; Bayzidi et al. 2021 PDO suite)
export function pistonLever([H, B, D, X]) {
  const th = Math.PI / 4, L = 240, Mmax = 1.8e6, P = 1500, Q = 10000;
  const L1 = Math.sqrt((X - B) ** 2 + H * H), L2 = Math.sqrt((X * Math.sin(th) + H) ** 2 + (B - X * Math.cos(th)) ** 2);
  const R = Math.abs(-X * (X * Math.sin(th) + H) + H * (B - X * Math.cos(th))) / L1, F = (Math.PI * P * D * D) / 4;
  return { f: 0.25 * Math.PI * D * D * (L2 - L1), L1, L2, R, F, g: [Q * L * Math.cos(th) - R * F, Q * (L - X) - Mmax, 1.2 * (L2 - L1) - L1, D / 2 - B] };
}
def({
  id: 'pistonlever', name: 'Piston lever', category: 'Mechanical', dim: 4,
  vars: [['H', 'pivot height', 'in'], ['B', 'pivot offset', 'in'], ['D', 'piston diameter', 'in'], ['X', 'piston attachment distance', 'in']],
  lower: [0.05, 0.05, 0.05, 0.05], upper: [500, 500, 500, 120],
  best: { x: null, f: null, source: 'global optimum by the atlas; compared with published values in the article' },
  evaluate(x) { const m = pistonLever(x); return { f: m.f, g: m.g, h: [], aux: m }; },
  gScale: [1.697e6, 1.8e6, 100, 10],
  constraintNames: ['moment balance: piston force × arm ≥ load moment', 'bending moment ≤ 1.8 × 10⁶ lb·in', 'piston stroke ≤ 1.2 × … (travel limit)', 'piston fits: D/2 ≤ B'],
});

// ============================================================================ Batch 9 (v1.10): CEC 2020 process problems RC01–RC03, RC06–RC14, RC16, RC33
// Ported line by line from the official CEC 2020 code (cec20_func.m, Kumar et al. 2020), bounds from Cal_par.m.
const gv = (n, what = 'variable') => Array.from({ length: n }, (_, i) => [`x_{${i + 1}}`, `${what} ${i + 1}`, '–']);
const rnd = Math.round;

def({
  id: 'hen1', name: 'Heat exchanger network design, case 1 (CEC 2020 RC01)', category: 'Process', dim: 9,
  vars: [['A_1', 'exchanger 1 area', 'm²'], ['A_2', 'exchanger 2 area', 'm²'], ['Q_1', 'exchanger 1 duty', 'W'], ['\\Delta_1', 'exchanger 1 LMTD variable', '–'], ['Q_2', 'exchanger 2 duty', 'W'], ['\\Delta_2', 'exchanger 2 LMTD variable', '–'], ['T_1', 'intermediate cold temperature', 'K'], ['T_2', 'hot outlet, stream 1', 'K'], ['T_3', 'hot outlet, stream 2', 'K']],
  lower: [0, 0, 0, 0, 1000, 0, 100, 100, 100], upper: [10, 200, 100, 200, 2000000, 600, 600, 600, 900],
  best: { x: null, f: null, source: 'CEC 2020 best known 189.31162966' },
  evaluate(x) {
    const f = 35 * x[0] ** 0.6 + 35 * x[1] ** 0.6;
    const h = [200 * x[0] * x[3] - x[2], 200 * x[1] * x[5] - x[4], x[2] - 10000 * (x[6] - 100), x[4] - 10000 * (300 - x[6]), x[2] - 10000 * (600 - x[7]), x[4] - 10000 * (900 - x[8]),
      x[3] * Math.log(Math.abs(x[7] - 100) + 1e-8) - x[3] * Math.log(600 - x[6] + 1e-8) - x[7] + x[6] + 500, x[5] * Math.log(Math.abs(x[8] - x[6]) + 1e-8) - x[5] * Math.log(600) - x[8] + x[6] + 600];
    return { f, g: [], h, aux: {} };
  },
  constraintNames: [], equalityNames: ['duty 1 = 200·A₁·Δ₁', 'duty 2 = 200·A₂·Δ₂', 'cold stream balance, exchanger 1', 'cold stream balance, exchanger 2', 'hot stream 1 balance', 'hot stream 2 balance', 'log-mean temperature, exchanger 1', 'log-mean temperature, exchanger 2'],
});
def({
  id: 'hen2', name: 'Heat exchanger network design, case 2 (CEC 2020 RC02)', category: 'Process', dim: 11,
  vars: [['Q_1', 'duty, exchanger 1', 'W'], ['Q_2', 'duty, exchanger 2', 'W'], ['Q_3', 'duty, exchanger 3', 'W'], ['\\Delta_1', 'LMTD variable 1', '–'], ['\\Delta_2', 'LMTD variable 2', '–'], ['\\Delta_3', 'LMTD variable 3', '–'], ['T_1', 'cold temperature after exchanger 1', 'K'], ['T_2', 'cold temperature after exchanger 2', 'K'], ['T_3', 'hot outlet 1', 'K'], ['T_4', 'hot outlet 2', 'K'], ['T_5', 'hot outlet 3', 'K']],
  lower: [1e4, 1e4, 1e4, 0, 0, 0, 100, 100, 100, 100, 100], upper: [0.819e6, 1.131e6, 2.05e6, 0.05074, 0.05074, 0.05074, 200, 300, 300, 300, 400],
  best: { x: null, f: null, source: 'CEC 2020 best known 7049.036954' },
  evaluate(x) {
    const f = (x[0] / (120 * x[3])) ** 0.6 + (x[1] / (80 * x[4])) ** 0.6 + (x[2] / (40 * x[5])) ** 0.6;
    const L = Math.log;
    const h = [x[0] - 1e4 * (x[6] - 100), x[1] - 1e4 * (x[7] - x[6]), x[2] - 1e4 * (500 - x[7]), x[0] - 1e4 * (300 - x[8]), x[1] - 1e4 * (400 - x[9]), x[2] - 1e4 * (600 - x[10]),
      x[3] * L(Math.abs(x[8] - 100) + 1e-8) - x[3] * L(300 - x[6] + 1e-8) - x[8] - x[6] + 400,
      x[4] * L(Math.abs(x[9] - x[6]) + 1e-8) - x[4] * L(Math.abs(400 - x[7]) + 1e-8) - x[9] + x[6] - x[7] + 400,
      x[5] * L(Math.abs(x[10] - x[7]) + 1e-8) - x[5] * L(100) - x[10] + x[7] + 100];
    return { f, g: [], h, aux: {} };
  },
  constraintNames: [], equalityNames: ['cold stream, exchanger 1', 'cold stream, exchanger 2', 'cold stream, exchanger 3', 'hot stream 1', 'hot stream 2', 'hot stream 3', 'LMTD, exchanger 1', 'LMTD, exchanger 2', 'LMTD, exchanger 3'],
});
def({
  id: 'alkylation', name: 'Optimal operation of an alkylation unit (CEC 2020 RC03)', category: 'Process', dim: 7,
  vars: [['x_1', 'olefin feed', 'bbl/day'], ['x_2', 'acid addition rate', '10³ lb/day'], ['x_3', 'alkylate yield', 'bbl/day'], ['x_4', 'acid strength', 'wt %'], ['x_5', 'motor octane number', '–'], ['x_6', 'external isobutane-to-olefin ratio', '–'], ['x_7', 'F-4 performance number', '–']],
  lower: [1000, 0, 2000, 0, 0, 0, 0], upper: [2000, 100, 4000, 100, 100, 20, 200],
  best: { x: null, f: null, source: 'CEC 2020 best known −4529.1197395' },
  evaluate([x1, x2, x3, x4, x5, x6, x7]) {
    const f = -1.715 * x1 - 0.035 * x1 * x6 - 4.0565 * x3 - 10.0 * x2 + 0.063 * x3 * x5;
    const g = [0.0059553571 * x6 * x6 * x1 + 0.88392857 * x3 - 0.1175625 * x6 * x1 - x1, 1.1088 * x1 + 0.1303533 * x1 * x6 - 0.0066033 * x1 * x6 * x6 - x3,
      6.66173269 * x6 * x6 + 172.39878 * x5 - 56.596669 * x4 - 191.20592 * x6 - 10000, 1.08702 * x6 + 0.32175 * x4 - 0.03762 * x6 * x6 - x5 + 56.85075,
      0.006198 * x7 * x4 * x3 + 2462.3121 * x2 - 25.125634 * x2 * x4 - x3 * x4, 161.18996 * x3 * x4 + 5000.0 * x2 * x4 - 489510.0 * x2 - x3 * x4 * x7,
      0.33 * x7 - x5 + 44.333333, 0.022556 * x5 - 0.007595 * x7 - 1.0, 0.00061 * x3 - 0.0005 * x1 - 1.0, 0.819672 * x1 - x3 + 0.819672,
      24500.0 * x2 - 250.0 * x2 * x4 - x3 * x4, 1020.4082 * x4 * x2 + 1.2244898 * x3 * x4 - 100000 * x2, 6.25 * x1 * x6 + 6.25 * x1 - 7.625 * x3 - 100000, 1.22 * x3 - x6 * x1 - x1 + 1.0];
    return { f, g, h: [], aux: {} };
  },
  constraintNames: Array.from({ length: 14 }, (_, i) => `process relation ${i + 1}`),
});
def({
  id: 'blendpool', name: 'Blending–pooling–separation (CEC 2020 RC06)', category: 'Process', dim: 38,
  vars: gv(38, 'flow or composition'), lower: new Array(38).fill(0),
  upper: [90, 150, 90, 150, 90, 90, 150, 90, 90, 90, 150, 150, 90, 90, 150, 90, 150, 90, 150, 90, 1, 1.2, 1, 1, 1, 0.5, 1, 1, 0.5, 0.5, 0.5, 1.2, 0.5, 1.2, 1.2, 0.5, 1.2, 1.2],
  best: { x: null, f: null, source: 'CEC 2020 best known 1.8638304088' },
  evaluate(x) {
    const X = (i) => x[i - 1];
    const f = 0.9979 + 0.00432 * X(5) + 0.01517 * X(13);
    const h = [X(1) + X(2) + X(3) + X(4) - 300, X(6) - X(7) - X(8), X(9) - X(10) - X(11) - X(12), X(14) - X(15) - X(16) - X(17), X(18) - X(19) - X(20),
      X(5) * X(21) - X(6) * X(22) - X(9) * X(23), X(5) * X(24) - X(6) * X(25) - X(9) * X(26), X(5) * X(27) - X(6) * X(28) - X(9) * X(29),
      X(13) * X(30) - X(14) * X(31) - X(18) * X(32), X(13) * X(33) - X(14) * X(34) - X(18) * X(35), X(13) * X(36) - X(14) * X(37) - X(18) * X(38),
      X(1) / 3 + X(15) * X(31) - X(5) * X(21), X(1) / 3 + X(15) * X(34) - X(5) * X(24), X(1) / 3 + X(15) * X(37) - X(5) * X(27),
      X(2) / 3 + X(10) * X(23) - X(13) * X(30), X(2) / 3 + X(10) * X(26) - X(13) * X(33), X(2) / 3 + X(10) * X(29) - X(13) * X(36),
      X(3) / 3 + X(7) * X(22) + X(11) * X(23) + X(16) * X(31) + X(19) * X(32) - 30, X(3) / 3 + X(7) * X(25) + X(11) * X(26) + X(16) * X(34) + X(19) * X(35) - 50, X(3) / 3 + X(7) * X(28) + X(11) * X(29) + X(16) * X(37) + X(19) * X(38) - 30,
      X(21) + X(24) + X(27) - 1, X(22) + X(25) + X(28) - 1, X(23) + X(26) + X(29) - 1, X(30) + X(33) + X(36) - 1, X(31) + X(34) + X(37) - 1, X(32) + X(35) + X(38) - 1,
      X(25), X(28), X(23), X(37), X(32), X(35)];
    return { f, g: [], h, aux: {} };
  },
  constraintNames: [], equalityNames: Array.from({ length: 32 }, (_, i) => `balance ${i + 1}`),
});
const RC07_UP = (() => { const u = new Array(48).fill(1); u[3] = 140; [25, 27, 32, 35, 37, 29].forEach((i) => { u[i - 1] = 30; }); [2, 3, 5, 13, 14, 15].forEach((i) => { u[i - 1] = 90; }); [1, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20].forEach((i) => { u[i - 1] = 35; }); return u; })();
const RC07_LO = (() => { const l = new Array(48).fill(0); [24, 26, 28, 31].forEach((i) => { l[i - 1] = 0.849999; }); return l; })();
def({
  id: 'nonsharpsep', name: 'Propane–isobutane–n-butane nonsharp separation (CEC 2020 RC07)', category: 'Process', dim: 48,
  vars: gv(48, 'flow or split'), lower: RC07_LO, upper: RC07_UP,
  best: { x: null, f: null, source: 'CEC 2020 best known 2.1158627569' },
  evaluate(x) {
    const X = (i) => x[i - 1];
    const c = [[0.23947, 0.75835], [-0.0139904, -0.0661588], [0.0093514, 0.0338147], [0.0077308, 0.0373349], [-0.0005719, 0.0016371], [0.0042656, 0.0288996]];
    const f = c[0][0] + (c[1][0] + c[2][0] * X(24) + c[3][0] * X(28) + c[4][0] * X(33) + c[5][0] * X(34)) * X(5) + c[0][1] + (c[1][1] + c[2][1] * X(26) + c[3][1] * X(31) + c[4][1] * X(38) + c[5][1] * X(39)) * X(13);
    const h = [X(1) + X(2) + X(3) + X(4) - 300, X(6) - X(7) - X(8), X(9) - X(10) - X(11) - X(12), X(14) - X(15) - X(16) - X(17), X(18) - X(19) - X(20),
      X(6) * X(21) - X(24) * X(25), X(14) * X(22) - X(26) * X(27), X(9) * X(23) - X(28) * X(29), X(18) * X(30) - X(31) * X(32),
      X(25) - X(5) * X(33), X(29) - X(5) * X(34), X(35) - X(5) * X(36), X(37) - X(13) * X(38), X(27) - X(13) * X(39), X(32) - X(13) * X(40),
      X(25) - X(6) * X(21) - X(9) * X(41), X(29) - X(6) * X(42) - X(9) * X(23), X(35) - X(6) * X(43) - X(9) * X(44), X(37) - X(14) * X(45) - X(18) * X(46), X(27) - X(14) * X(22) - X(18) * X(47), X(32) - X(14) * X(48) - X(18) * X(30),
      X(1) / 3 + X(15) * X(45) - X(25), X(1) / 3 + X(15) * X(22) - X(29), X(1) / 3 + X(15) * X(48) - X(35), X(2) / 3 + X(10) * X(41) - X(37), X(2) / 3 + X(10) * X(23) - X(27), X(2) / 3 + X(10) * X(44) - X(32),
      X(33) + X(34) + X(36) - 1, X(21) + X(42) + X(43) - 1, X(41) + X(23) + X(44) - 1, X(38) + X(39) + X(40) - 1, X(45) + X(22) + X(48) - 1, X(46) + X(47) + X(30) - 1, X(43), X(46),
      X(3) / 3 + X(7) * X(21) + X(11) * X(41) + X(16) * X(45) + X(19) * X(46) - 30, X(3) / 3 + X(7) * X(42) + X(11) * X(23) + X(16) * X(22) + X(19) * X(47) - 50, X(3) / 3 + X(7) * X(43) + X(11) * X(44) + X(16) * X(48) + X(19) * X(30) - 30];
    return { f, g: [], h, aux: {} };
  },
  constraintNames: [], equalityNames: Array.from({ length: 38 }, (_, i) => `balance ${i + 1}`),
});
def({
  id: 'processsynth1', name: 'Process synthesis, 2 variables (CEC 2020 RC08)', category: 'Process', dim: 2,
  vars: [['x', 'continuous flow', '–'], ['y', 'unit selected (0/1)', '–']], lower: [0, 0], upper: [1.6, 1], discrete: { 1: 1 },
  best: { x: [0.5, 1], f: 2, source: 'CEC 2020 best known 2.0; analytic' },
  evaluate([x1, y0]) { const y = rnd(y0); return { f: 2 * x1 + y, g: [1.25 - x1 * x1 - y, x1 + y - 1.6], h: [], aux: { y } }; },
  constraintNames: ['x² + y ≥ 1.25', 'x + y ≤ 1.6'],
});
def({
  id: 'processsynth2', name: 'Process synthesis and design, 3 variables (CEC 2020 RC09)', category: 'Process', dim: 3,
  vars: [['x_1', 'product flow', '–'], ['x_2', 'feed flow', '–'], ['y', 'unit selected (0/1)', '–']], lower: [0.5, 0.5, 0], upper: [1.4, 1.4, 1], discrete: { 2: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 2.5576545740' },
  evaluate([x1, x2, y0]) { const y = rnd(y0); return { f: -y + 2 * x1 + x2, g: [-x1 + x2 + y], h: [x1 - 2 * Math.exp(-x2)], aux: { y } }; },
  constraintNames: ['x₂ + y ≤ x₁'], equalityNames: ['x₁ = 2 e^(−x₂)'],
});
def({
  id: 'flowsheet', name: 'Process flow sheeting (CEC 2020 RC10)', category: 'Process', dim: 3,
  vars: [['x_1', 'continuous variable 1', '–'], ['x_2', 'continuous variable 2', '–'], ['y', 'unit selected (0/1)', '–']], lower: [0.2, -2.22554, 0], upper: [1, -1, 1], discrete: { 2: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 1.0765430833' },
  evaluate([x1, x2, y0]) { const y = rnd(y0); return { f: -0.7 * y + 5 * (x1 - 0.5) ** 2 + 0.8, g: [-Math.exp(x1 - 0.2) - x2, x2 + 1.1 * y + 1, x1 - y - 0.2], h: [], aux: { y } }; },
  constraintNames: ['x₂ ≥ −e^(x₁ − 0.2)', 'x₂ + 1.1 y ≤ −1', 'x₁ − y ≤ 0.2'],
});
def({
  id: 'tworeactor', name: 'Two-reactor problem (CEC 2020 RC11)', category: 'Process', dim: 7,
  vars: [['x_1', 'feed to reactor 1', '–'], ['x_2', 'feed to reactor 2', '–'], ['v_1', 'reactor 1 volume', '–'], ['v_2', 'reactor 2 volume', '–'], ['y_1', 'reactor 1 installed (0/1)', '–'], ['y_2', 'reactor 2 installed (0/1)', '–'], ['x', 'total feed', '–']],
  lower: [0, 0, 0, 0, 0, 0, 0], upper: [20, 20, 10, 10, 1, 1, 40], discrete: { 4: 1, 5: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 99.238463653' },
  evaluate([x1, x2, v1, v2, a, b, xx]) {
    const y1 = rnd(a), y2 = rnd(b), z1 = 0.9 * (1 - Math.exp(-0.5 * v1)) * x1, z2 = 0.8 * (1 - Math.exp(-0.4 * v2)) * x2;
    return { f: 7.5 * y1 + 5.5 * y2 + 7 * v1 + 6 * v2 + 5 * xx, g: [v1 - 10 * y1, v2 - 10 * y2, x1 - 20 * y1, x2 - 20 * y2], h: [y1 + y2 - 1, z1 + z2 - 10, x1 + x2 - xx, z1 * y1 + z2 * y2 - 10], aux: { y1, y2, z1, z2 } };
  },
  constraintNames: ['v₁ ≤ 10 y₁', 'v₂ ≤ 10 y₂', 'x₁ ≤ 20 y₁', 'x₂ ≤ 20 y₂'], equalityNames: ['exactly one reactor', 'product z₁ + z₂ = 10', 'feed split', 'product from installed reactors = 10'],
});
def({
  id: 'processsynth7', name: 'Process synthesis, 7 variables (CEC 2020 RC12)', category: 'Process', dim: 7,
  vars: [['x_1', 'continuous variable 1', '–'], ['x_2', 'continuous variable 2', '–'], ['x_3', 'continuous variable 3', '–'], ['y_1', 'binary 1', '–'], ['y_2', 'binary 2', '–'], ['y_3', 'binary 3', '–'], ['y_4', 'binary 4', '–']],
  lower: [0, 0, 0, 0, 0, 0, 0], upper: [100, 100, 100, 1, 1, 1, 1], discrete: { 3: 1, 4: 1, 5: 1, 6: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 2.9248305537' },
  evaluate([x1, x2, x3, a, b, c, d]) {
    const [y1, y2, y3, y4] = [a, b, c, d].map(rnd);
    const f = (y1 - 1) ** 2 + (y2 - 1) ** 2 + (y3 - 1) ** 2 - Math.log(y4 + 1) + (x1 - 1) ** 22 + (x2 - 2) ** 2 + (x3 - 3) ** 2; // exponent 22: as in the official code (the paper has 2)
    const g = [x1 + x2 + x3 + y1 + y2 + y3 - 5, y3 * y3 + x1 * x1 + x2 * x2 + x3 * x3 - 5.5, x1 + y1 - 1.2, x2 + y2 - 1.8, x3 + y3 - 2.5, x1 + y4 - 1.2, y2 * y2 + x2 * x2 - 1.64, y3 * y3 + x3 * x3 - 4.25, y2 * y2 + x3 * x3 - 4.64];
    return { f, g, h: [], aux: { y: [y1, y2, y3, y4] } };
  },
  constraintNames: Array.from({ length: 9 }, (_, i) => `synthesis constraint ${i + 1}`),
});
def({
  id: 'processdesign', name: 'Process design (CEC 2020 RC13)', category: 'Process', dim: 5,
  vars: [['x_1', 'continuous variable 1', '–'], ['x_2', 'continuous variable 2', '–'], ['x_3', 'continuous variable 3', '–'], ['y_1', 'integer variable 1', '–'], ['y_2', 'integer variable 2', '–']],
  lower: [27, 27, 27, 78, 33], upper: [45, 45, 45, 102, 45], discrete: { 3: 1, 4: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 26 887.0' },
  evaluate([x1, x2, x3, a, b]) {
    const y1 = rnd(a), y2 = rnd(b), A = [85.334407, 0.0056858, 0.0006262, 0.0022053, 80.51249, 0.0071317, 0.0029955, 0.0021813, 9.300961, 0.0047026, 0.0012547, 0.0019085];
    const f = -5.357854 * x1 * x1 - 0.835689 * y1 * x3 - 37.29329 * y1 + 40792.141;
    const g = [A[0] + A[1] * y2 * x3 + A[2] * y1 * x2 - A[3] * y1 * y1 * x3 - 92, A[4] + A[5] * y2 * x3 + A[6] * y1 * x2 + A[7] * x1 * x1 - 90 - 20, A[8] + A[9] * y1 * x2 + A[10] * y1 * x1 + A[11] * x1 * x2 - 20 - 5];
    return { f, g, h: [], aux: {} };
  },
  constraintNames: ['relation 1 ≤ 92', 'relation 2 ≤ 110', 'relation 3 ≤ 25'],
});
export function batchPlant(x) {
  const N = [rnd(x[0]), rnd(x[1]), rnd(x[2])], V = x.slice(3, 6), TL = [x[6], x[7]], B = [x[8], x[9]];
  const S = [[2, 3, 4], [4, 6, 3]], t = [[8, 20, 8], [16, 4, 4]];
  const f = 250 * (N[0] * V[0] ** 0.6 + N[1] * V[1] ** 0.6 + N[2] * V[2] ** 0.6);
  const g = [(40000 * TL[0]) / B[0] + (20000 * TL[1]) / B[1] - 6000];
  for (let j = 0; j < 3; j++) g.push(S[0][j] * B[0] + S[1][j] * B[1] - V[j]);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.push(t[i][j] - N[j] * TL[i]);
  return { f, g, N, V, TL, B };
}
def({
  id: 'batchplant', name: 'Multi-product batch plant (CEC 2020 RC14)', category: 'Process', dim: 10,
  vars: [['N_1', 'parallel units, stage 1', '–'], ['N_2', 'parallel units, stage 2', '–'], ['N_3', 'parallel units, stage 3', '–'], ['V_1', 'unit volume, stage 1', 'L'], ['V_2', 'unit volume, stage 2', 'L'], ['V_3', 'unit volume, stage 3', 'L'], ['T_{L1}', 'cycle time, product A', 'h'], ['T_{L2}', 'cycle time, product B', 'h'], ['B_1', 'batch size, product A', 'kg'], ['B_2', 'batch size, product B', 'kg']],
  lower: [1, 1, 1, 250, 250, 250, 6, 4, 40, 10], upper: [3, 3, 3, 2500, 2500, 2500, 20, 16, 700, 450], discrete: { 0: 1, 1: 1, 2: 1 },
  best: { x: null, f: null, source: 'CEC 2020 best known 53 638.942722' },
  evaluate(x) { const m = batchPlant(x); return { f: m.f, g: m.g, h: [], aux: m }; },
  constraintNames: ['horizon: Q_A·T_LA/B_A + Q_B·T_LB/B_B ≤ 6000 h', 'volume, stage 1', 'volume, stage 2', 'volume, stage 3', 'cycle time A, stage 1', 'cycle time A, stage 2', 'cycle time A, stage 3', 'cycle time B, stage 1', 'cycle time B, stage 2', 'cycle time B, stage 3'],
});
def({
  id: 'refrigeration', name: 'Industrial refrigeration system (CEC 2020 RC16)', category: 'Process', dim: 14,
  vars: gv(14, 'design variable'), lower: new Array(14).fill(0.001), upper: new Array(14).fill(5),
  best: { x: null, f: null, source: 'CEC 2020 best known 0.032213000814' },
  evaluate(x) {
    const X = (i) => x[i - 1];
    const f = 63098.88 * X(2) * X(4) * X(12) + 5441.5 * X(2) ** 2 * X(12) + 115055.5 * X(2) ** 1.664 * X(6) + 6172.27 * X(2) ** 2 * X(6) + 63098.88 * X(1) * X(3) * X(11) + 5441.5 * X(1) ** 2 * X(11)
      + 115055.5 * X(1) ** 1.664 * X(5) + 6172.27 * X(1) ** 2 * X(5) + 140.53 * X(1) * X(11) + 281.29 * X(3) * X(11) + 70.26 * X(1) ** 2 + 281.29 * X(1) * X(3) + 281.29 * X(3) ** 2
      + 14437 * X(8) ** 1.8812 * X(12) ** 0.3424 * X(10) * X(14) ** -1 * X(1) ** 2 * X(7) * X(9) ** -1 + 20470.2 * X(7) ** 2.893 * X(11) ** 0.316 * X(1) ** 2;
    const g = [1.524 / X(7) - 1, 1.524 / X(8) - 1, 0.07789 * X(1) - (2 / X(7)) * X(9) - 1, (7.05305 / X(9)) * X(1) ** 2 * X(10) / X(8) / X(2) / X(14) - 1, (0.0833 / X(13)) * X(14) - 1,
      0.04771 * X(10) * X(8) ** 1.8812 * X(12) ** 0.3424 - 1, 0.0488 * X(9) * X(7) ** 1.893 * X(11) ** 0.316 - 1, (0.0099 * X(1)) / X(3) - 1, (0.0193 * X(2)) / X(4) - 1, (0.0298 * X(1)) / X(5) - 1,
      ((47.136 * X(2) ** 0.333) / X(10)) * X(12) - 1.333 * X(8) * X(13) ** 2.1195 + (62.08 * X(13) ** 2.1195 * X(8) ** 0.2) / (X(12) * X(10)) - 1,
      (0.056 * X(2)) / X(6) - 1, 2 / X(9) - 1, 2 / X(10) - 1, X(12) / X(11) - 1];
    return { f, g, h: [], aux: {} };
  },
  constraintNames: Array.from({ length: 15 }, (_, i) => `design relation ${i + 1}`),
});

// ---------------------------------------------------------------- RC33 topology optimisation (Sigmund's 99-line code, 3 × 10 elements)
const TO_NU = 0.3, TO_E = 206000000;
const TO_KE = (() => {
  const nu = TO_NU, k = [1 / 2 - nu / 6, 1 / 8 + nu / 8, -1 / 4 - nu / 12, -1 / 8 + (3 * nu) / 8, -1 / 4 + nu / 12, -1 / 8 - nu / 8, nu / 6, 1 / 8 - (3 * nu) / 8];
  const I = [[0, 1, 2, 3, 4, 5, 6, 7], [1, 0, 7, 6, 5, 4, 3, 2], [2, 7, 0, 5, 6, 3, 4, 1], [3, 6, 5, 0, 7, 2, 1, 4], [4, 5, 6, 7, 0, 1, 2, 3], [5, 4, 3, 2, 1, 0, 7, 6], [6, 3, 4, 1, 2, 7, 0, 5], [7, 2, 1, 4, 3, 6, 5, 0]];
  return I.map((row) => row.map((j) => (TO_E / (1 - nu * nu)) * k[j]));
})();
export function topology(x, nelx = 3, nely = 10, penal = 3, rmin = 1.5) {
  const X = (ely, elx) => x[elx * nely + ely]; // X = reshape: column elx holds x(10·elx+1 … 10·elx+10)
  const nd = 2 * (nelx + 1) * (nely + 1), K = new Float64Array(nd * nd), edofOf = (elx, ely) => { const n1 = (nely + 1) * elx + ely + 1, n2 = (nely + 1) * (elx + 1) + ely + 1; return [2 * n1 - 1, 2 * n1, 2 * n2 - 1, 2 * n2, 2 * n2 + 1, 2 * n2 + 2, 2 * n1 + 1, 2 * n1 + 2].map((d) => d - 1); };
  for (let elx = 0; elx < nelx; elx++) for (let ely = 0; ely < nely; ely++) { const ed = edofOf(elx, ely), s = X(ely, elx) ** penal; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) K[ed[a] * nd + ed[b]] += s * TO_KE[a][b]; }
  const fixed = new Set(Array.from({ length: 2 * (nely + 1) }, (_, i) => i)), free = []; for (let d = 0; d < nd; d++) if (!fixed.has(d)) free.push(d);
  const F = new Float64Array(nd); F[nd - 1] = -10000;
  const n = free.length, A = new Float64Array(n * n), b = Float64Array.from(free, (d) => F[d]);
  free.forEach((p, i) => free.forEach((q, j) => { A[i * n + j] = K[p * nd + q]; }));
  for (let i = 0; i < n; i++) { for (let j = 0; j < i; j++) { let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; A[i * n + j] = s / A[j * n + j]; } let s = A[i * n + i]; for (let k = 0; k < i; k++) s -= A[i * n + k] ** 2; A[i * n + i] = Math.sqrt(s); }
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * b[k]; b[i] = s / A[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * b[k]; b[i] = s / A[i * n + i]; }
  const U = new Float64Array(nd); free.forEach((d, i) => { U[d] = b[i]; });
  let c = 0; const dc = Array.from({ length: nely }, () => new Float64Array(nelx));
  for (let ely = 0; ely < nely; ely++) for (let elx = 0; elx < nelx; elx++) {
    const ed = edofOf(elx, ely); let e = 0;
    for (let a = 0; a < 8; a++) for (let bb = 0; bb < 8; bb++) e += U[ed[a]] * TO_KE[a][bb] * U[ed[bb]];
    c += X(ely, elx) ** penal * e; dc[ely][elx] = -penal * X(ely, elx) ** (penal - 1) * e;
  }
  const dcn = Array.from({ length: nely }, () => new Float64Array(nelx));
  for (let i = 0; i < nelx; i++) for (let j = 0; j < nely; j++) {
    let sum = 0;
    for (let k = Math.max(i - Math.floor(rmin), 0); k <= Math.min(i + Math.floor(rmin), nelx - 1); k++) for (let l = Math.max(j - Math.floor(rmin), 0); l <= Math.min(j + Math.floor(rmin), nely - 1); l++) {
      const fac = rmin - Math.sqrt((i - k) ** 2 + (j - l) ** 2); sum += Math.max(0, fac); dcn[j][i] += Math.max(0, fac) * X(l, k) * dc[l][k];
    }
    dcn[j][i] /= X(j, i) * sum;
  }
  const g = []; for (let elx = 0; elx < nelx; elx++) for (let ely = 0; ely < nely; ely++) g.push(dcn[ely][elx]); // dc(1:end), column-major
  return { c, g, U, nelx, nely };
}
def({
  id: 'topology', name: 'Topology optimisation, 3 × 10 elements (CEC 2020 RC33)', category: 'Structural', dim: 30,
  vars: Array.from({ length: 30 }, (_, i) => [`\\rho_{${i + 1}}`, `density, element ${i + 1}`, '–']),
  lower: new Array(30).fill(0.001), upper: new Array(30).fill(1),
  best: { x: new Array(30).fill(1), f: null, source: 'CEC 2020 best known 2.6393464970; analytic (all elements solid) by the atlas' },
  evaluate(x) { const t = topology(x); return { f: t.c, g: t.g, h: [], aux: t }; },
  constraintNames: Array.from({ length: 30 }, (_, i) => `filtered sensitivity ≤ 0, element ${i + 1}`),
});

// ============================================================================ Batch 10 (v1.11): water distribution system design
// Wang et al. (2015) / MOEA Framework RealWorldBenchmarks WDS instances; models in wds.js, hydraulics in hydraulics.js.
{
  const META = {
    TRN: ['wdstrn', 'Two-reservoir network (WDS TRN)', 'Gessler (1985); Wang et al. (2015)'],
    TLN: ['wdstln', 'Two-loop network (WDS TLN)', 'Alperovits & Shamir (1977); Wang et al. (2015)'],
    BAK: ['wdsbak', 'BakRyun network (WDS BAK)', 'Lee & Lee (2001); Wang et al. (2015)'],
    NYT: ['wdsnyt', 'New York City tunnels (WDS NYT)', 'Schaake & Lai (1969); Wang et al. (2015)'],
    BLA: ['wdsbla', 'Blacksburg network (WDS BLA)', 'Sherali et al. (2001); Wang et al. (2015)'],
    HAN: ['wdshan', 'Hanoi network (WDS HAN)', 'Fujiwara & Khang (1990); Wang et al. (2015)'],
    GOY: ['wdsgoy', 'GoYang network (WDS GOY)', 'Kim et al. (1994); Wang et al. (2015)'],
    FOS: ['wdsfos', 'Fossolo network (WDS FOS)', 'Bragalli et al. (2008); Wang et al. (2015)'],
    PES: ['wdspes', 'Pescara network (WDS PES)', 'Bragalli et al. (2008); Wang et al. (2015)'],
  };
  const NV = { TRN: 8, TLN: 8, BAK: 9, NYT: 21, BLA: 23, HAN: 34, GOY: 30, FOS: 58, PES: 99 };
  for (const [key, [id, name]] of Object.entries(META)) {
    const m = WDS_MODELS[key], nv = NV[key], opt = WDS_OPTIONS[key], links = m.net.links;
    const pipeOf = (i) => (key === 'TRN' ? links[i < 5 ? 9 + i : i - 5][0] : key === 'NYT' ? links[i][0] : key === 'BLA' ? links[BLA_SPEC.flex[i] - 1][0] : links[i][0]);
    const what = (i) => (key === 'TRN' ? (i < 5 ? 'new pipe' : 'existing pipe: keep / clean / duplicate') : key === 'NYT' ? 'duplicate of tunnel (0 = none)' : 'diameter option, pipe');
    if (m.names.length !== m.evaluate(new Array(nv).fill(opt - 1)).g.length) throw new Error('WDS constraint count ' + key);
    def({
      id, name, category: 'Water distribution', dim: nv,
      vars: Array.from({ length: nv }, (_, i) => [`x_{${i + 1}}`, `${what(i)} ${pipeOf(i)}`, 'option']),
      lower: new Array(nv).fill(0), upper: new Array(nv).fill(opt - 1), discrete: Object.fromEntries(Array.from({ length: nv }, (_, i) => [i, 1])),
      best: { x: null, f: null, source: 'atlas' },
      evaluate: (x) => m.evaluate(x),
      constraintNames: m.names,
    });
  }
}

export const PROBLEMS = P;
export const PROBLEM_IDS = Object.keys(P);

/** Map a raw vector onto the problem's admissible grid (integer / discrete variables) and box. */
export function snap(problem, x) {
  return x.map((v, i) => {
    let y = Math.min(problem.upper[i], Math.max(problem.lower[i], v));
    const step = problem.discrete?.[i];
    if (step) y = Math.min(problem.upper[i], Math.max(problem.lower[i], Math.round(y / step) * step));
    const ch = problem.choices?.[i];
    if (ch) y = ch.reduce((b, c) => (Math.abs(c - y) < Math.abs(b - y) ? c : b), ch[0]);
    return y;
  });
}

/** Reporting tolerance: published (rounded) designs count as feasible if every g_i / s_i ≤ FEAS_TOL. */
export const FEAS_TOL = 1e-6;

/** Total constraint violation (strict): Σ max(0, g_i) + Σ max(0, |h_j| − eps). Used by all optimisers. */
export function violation(res, eps = 1e-4) {
  let v = 0;
  for (const gi of res.g) if (gi > 0) v += gi;
  for (const hj of res.h) if (Math.abs(hj) > eps) v += Math.abs(hj) - eps;
  return v;
}

/** Largest scaled constraint value max_i g_i / s_i (≤ 0 when strictly feasible). */
export function maxScaledViolation(problem, res) {
  return res.g.reduce((m, gi, i) => Math.max(m, gi / (problem.gScale?.[i] ?? 1)), -Infinity);
}

export function evaluate(problem, x) {
  const xs = snap(problem, x);
  const r = problem.evaluate(xs);
  const cv = violation(r);
  const ms = maxScaledViolation(problem, r);
  return { ...r, x: xs, cv, status: cv <= 0 ? 'feasible' : ms <= FEAS_TOL ? 'tolerance' : 'infeasible' };
}

/** Icosahedral LJ13 global minimum: build the Mackay icosahedron and relax it by gradient descent with backtracking. */
export function lj13Reference() {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const s = 1.1 / Math.hypot(1, t);
  let x = [0, 0, 0, ...v.flatMap((p) => p.map((c) => c * s))];
  let E = ljEnergy(x), step = 0.01;
  for (let it = 0; it < 5000; it++) {
    const g = ljGradient(x);
    const gn = Math.hypot(...g);
    if (gn < 1e-10) break;
    let y, Ey;
    for (;;) {
      y = x.map((xi, k) => xi - step * g[k]);
      Ey = ljEnergy(y);
      if (Ey < E || step < 1e-14) break;
      step *= 0.5;
    }
    x = y; E = Ey; step *= 1.5;
  }
  return { x, E };
}
PROBLEMS.lennardjones.best.x = lj13Reference().x;
{ const x = reactorNetworkReference(); PROBLEMS.reactornetwork.best = { x, f: -x[3], source: 'Ryoo & Sahinidis (1995) global optimum; reproduced exactly by eliminating the balances (atlas)' }; }

// ---------------------------------------------------------------- batch 5: best-known designs, in closed form where the active set allows
{
  const H = HELICAL, d = 0.283, n = 9; // working-deflection constraint active: K = (Pmax − Pload)/ΔW = 560 lb/in
  const D = Math.cbrt((H.G * d ** 4) / (8 * n * ((H.Pmax - H.Pload) / H.dW)));
  PROBLEMS.helicalspring.best.x = [D, d, n];
}
{ // speed reducer, 9 constraints: b = 5m (g8 active), m, z, l1, l2, d1 at their lower bounds, d2 from the shaft-2 stress limit (g6 active)
  const m = 0.7, z = 17, L2 = 7.3, d2 = Math.cbrt(Math.sqrt(((745 * L2) / (m * z)) ** 2 + 157.5e6) / 85);
  PROBLEMS.speedreducer9.best.x = [5 * m, m, z, 7.3, L2, 2.9, d2];
}
{ // Sellar: z2 = x = 0 and y1 = 3.16 active, so y2 = √3.16 + z1 and z1² − 0.2 z1 − (3.16 + 0.2√3.16) = 0
  const z1 = (0.2 + Math.sqrt(0.04 + 4 * (3.16 + 0.2 * Math.sqrt(3.16)))) / 2;
  PROBLEMS.sellar.best.x = [z1, 0, 0];
}
{ // satellite: h, X_r at their upper bounds, m_pr at its lower bound; the array area closes the link budget (E_b/N0 = 1)
  let lo = 0.01, hi = 2;
  for (let i = 0; i < 200; i++) { const A = (lo + hi) / 2; if (satelliteModel([800, A, 20, 0.1]).EN >= 1) hi = A; else lo = A; }
  PROBLEMS.satellitedesign.best.x = [800, hi, 20, 0.1];
}
PROBLEMS.steppedcantilever10.best.x = [3.05772830622, 2.81326649895, 2.52358629861, 2.20455569154, 1.74975701194, 61.1545661245, 56.2653299789, 50.4717259722, 44.0911138308, 34.9951402388];
for (const id of ['helicalspring', 'speedreducer9', 'sellar', 'satellitedesign', 'steppedcantilever10', 'wingweight', 'columnbuckling']) {
  PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;
}

// ---------------------------------------------------------------- batch 6: best-known designs
{ // Euler beams: L at its lower bound, Ĩ at its upper bound (or the stiffest catalogue profile); S from d/dS [P L³/(3 E S² Ĩ) + α L S] = 0
  const S = (I) => Math.cbrt((2 * EULER.P * 1000) / (3 * EULER.E * I * EULER.alpha * 10));
  PROBLEMS.eulerbeam.best.x = [0, S(1) - 1, 1];
  PROBLEMS.eulerbeammixed.best.x = [0, S(0.38) - 1, 0.38];
}
PROBLEMS.allison.best.x = [-0.507125395607, 0.0474801630159, 0.178855186521];
PROBLEMS.miniaerowing.best.x = [18.1631858454, 5.25557314652, 49.1827795215];
PROBLEMS.car.best.x = [0.5, 1.11636558789, 0.5, 1.30219718901, 0.5, 1.5, 0.5, 0.345, 0.192, -19.5615298987, 0];
PROBLEMS.pearl.best.x = [0.0246614529063, 26.1952798095, 0.09, 0.1, 10, 0.192077551113, 0.213419501237];
for (const id of ['eulerbeam', 'eulerbeammixed', 'allison', 'miniaerowing', 'car', 'pearl']) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;

// ---------------------------------------------------------------- batch 6: per-member trusses, best designs found by the atlas (DE/SHADE, then SLSQP polish; areas ×(1+10⁻⁶) where needed for strict feasibility)
PROBLEMS.truss25d.best.x = [0.1000000100017, 0.1000000100028, 0.3818076375656, 0.3493827719373, 0.4281441016438, 3.29749694394, 3.4, 3.142367879618, 3.4, 0.1000000100016, 0.1000000100016, 1.723636713261, 1.769707782592, 0.7400123882534, 1.099329648606, 0.6357180905795, 1.128492978023, 0.1000000100039, 0.1000000100038, 0.9071971908406, 0.896722850767, 3.4, 3.4, 3.4, 3.4];
PROBLEMS.truss72d1.best.x = [1.326327859017, 0.1000001000025, 2.07405958003, 0.1000001000024, 0.1000001000055, 0.6407894028554, 0.1000001000055, 0.6830982587658, 0.6830984840587, 0.1000001000054, 0.6407886162741, 0.1000001000054, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000069, 0.1000001000069, 1.150670280914, 0.1000001000024, 1.888017045776, 0.1000001000025, 0.6348798870034, 0.1000001000054, 0.6623832410361, 0.1135674704242, 0.1135673699482, 0.662383062618, 0.1000001000054, 0.6348791056699, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000069, 0.1000001000069, 0.1000001000024, 0.1000001000024, 0.6890814781424, 0.1000001000024, 0.1000001000055, 0.6661157247836, 0.1000001000055, 0.6713962675463, 0.6713962556923, 0.1000001000054, 0.666116604751, 0.1000001000055, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000069, 0.1000001000069, 0.1000001000024, 0.1000001000025, 0.5373526741198, 0.1000001000024, 0.7437141859516, 0.1000001000055, 0.6007785101905, 0.1000001000055, 0.1000001000055, 0.6007786952657, 0.1000001000055, 0.743714803053, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.1000001000049, 0.8110985056927, 0.1000001000069];
PROBLEMS.truss72d4.best.x = [0.1868121590623, 0.1868121590623, 0.1868121590623, 0.1868121590623, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1907583971344, 0.1907583971344, 0.1907583971344, 0.1907583971344, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.190412094324, 0.190412094324, 0.190412094324, 0.190412094324, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1888108486791, 0.1888108486791, 0.1888108486791, 0.1888108486791, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
for (const id of ['truss25d', 'truss72d1', 'truss72d4']) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;

// ---------------------------------------------------------------- batch 7: best-known designs found by the atlas (see the articles)
PROBLEMS.qpowermodel.best.x = [-0.713804315790773,0.0705589034096324,0.488401384455006,-0.077197882726278,0.0379907944565763,-0.0901424941318413,0.0456457108639606,0.327063861453749];
PROBLEMS.reactivitymodel.best.x = [-3.0119942198662715, -2.248953663886127, 3.141406180101759, -1.6252943797452206, -3.097701696587351, -0.947660202698857, 1.355535922666948, -2.707718965412057]; // reference DE run, seed 12: |ρ − ρ_t| = 0 in double precision
PROBLEMS.portfolioport2.best.x = [0,1,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0.01,0,0,0,0,0,0,0,0,0.01,0,0.501445230164285,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.01,0,0,0,0,0,0,0,0.01,0.418554769835715,0,0,0,0,0,0,0,0.01,0,0,0.01,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.01,0,0,0,0,0.01,0,0,0,0,0,0,0,0,0,0,0];
PROBLEMS.thinnedarray.best.x = [1,0,1,0,0,0,0,1,0,1,0,1,1,0,0,1,0,1,0,1,1,0,1,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,0,1,1,1,0,1,0,0,1,1,0,0,1,1,1,1,3.37317670066482,0.564988334710069,3.48816738185086,3.72613612170282,1.79827426143825,5.206419240249,4.82906799073321,3.74431044028688,3.36587112782047,3.59942520190385,1.69861463411867,3.8974837973297,3.18457297426305,0.474094856076947,0.268449408539065,2.67835573174151,5.91904543296746,3.12860736098485,6.26012118832551,2.62993679452919,3.19913528734541,1.28076261910495,3.69664094660468,3.30036151136322,5.83236144280399,4.26527369797336,3.56279503272933,2.90777669298707,3.0126774233479,3.47914308415014,4.01043641623319,2.98201968769036,3.28697648146389,3.49574047154323,3.49364566167157,3.36876166757788,3.31494444735226,3.30269586758685,3.34424844502341,3.58393726069294,3.50831952016088,3.13438369241332,3.15212071507329,3.15502074165801,3.26227596557037,3.18291985351048,3.29285783264338,3.15622784227971,3.30977574402216,3.15596645494352,3.20854691853106,3.21048195776989,3.07746016127094,3.11203354847743,3.24607503359025,3.23624692596865,3.14197552688777,3.06898679950224,3.14178653863193,3.05708109420725,3.18111359997578,3.02884752032611,3.21359487512924,3.22463222554439,3.21224888468311,3.09454717754466,3.21541881658662,2.96887177164791,2.86914862510289,3.11185902532347,3.37809046288597,3.22044931583506,3.03100384902369,3.22173827560255,3.17087338736291,3.24300185617117,3.60635486257788,2.31419654011962,3.48339647962735,3.38540321233149,2.96020370174303,2.82590388858338,4.78005341041509,2.57556956787842,1.31315179463632,3.11388468395968,3.08587524386907,3.3569998094637,1.22876949817965,2.70350265058322,4.40920481215906,3.90330717269496,2.89477602256895,2.96665488505763,2.17994609555957,1.09356371930696,2.46834581053984,3.1582329999212,3.02528763872656,2.49270565652836];
PROBLEMS.truss120d.best.x = [0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.7750000039479592, 0.775, 0.775, 0.8037689853020433, 0.853292549541161, 0.8622232189019862, 0.8535038243105522, 0.8333004575988767, 0.8099756208995393, 0.7971708688668798, 0.8121455095958102, 0.8742410183060705, 0.8829618008250099, 0.8317390027053742, 0.7911300714262839, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775, 0.775]; // full precision: the displacement measure is discontinuous
PROBLEMS.truss200d.best.x = [0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.100000100000248,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.100000100000247,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.108120322582535,0.1000001,0.1000001,0.1000001,0.209653830942316,0.1000001,0.1000001,0.1000001,0.171854897137449,0.1000001,0.1000001,0.115819092881952,0.1000001,0.1000001,0.104314070481071,0.1000001,0.141234660936687,0.100000100000248,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.209653830942396,0.1000001,0.1000001,0.1000001,0.146154158595391,0.228578033703777,0.1000001,0.121290961387311,0.147913789684257,0.1000001,0.1000001,0.1000001,0.141234660937783,0.114710665139944,0.100000100018531,0.1000001,0.1000001,0.340650761421711,0.10000010000764,0.1196722475096,0.135558327760911,0.123589569235028,0.246796833834567,0.1000001,0.336762110996499,0.1000001,0.100000100002106,0.106773438221105,0.1000001,0.232081768186116,0.100000100000248,0.158771169163161,0.158771169162786,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.340650761422108,0.1000001,0.1000001,0.135558327859798,0.370482400458462,0.247275132550362,0.1000001,0.100000100000037,0.376057688307314,0.100000100001231,0.1000001,0.1000001,0.232081768186844,0.155622712551685,0.1000001,0.1000001,0.1000001,0.387247832421017,0.1000001,0.1000001,0.803467841501151,0.549760654215931,0.168061450226323,0.1000001,0.316005401148787,0.347688362068715,0.639031388530162,0.1000001,0.1000001,0.26896321034528,0.100000100000247,0.14617737371722,0.146177373867205,0.1000001,0.1000001,0.1000001,0.1000001,0.1000001,0.387247832420148,0.1000001,0.1000001,0.803467841501294,0.28222962450534,0.663928839500866,0.1000001,0.406416393696967,0.374733416173506,0.639031388533706,0.1000001,0.1000001,0.268963210348661,0.343052748944721,0.492247248050366,0.340772898754926,0.151138927583411,0.45330526200107,1.05806405198384,1.2496427027097,1.48740062658638,0.987226995153061,0.300682885027218];
for (const id of ['qpowermodel', 'reactivitymodel', 'portfolioport2', 'thinnedarray', 'truss120d', 'truss200d']) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;

// ---------------------------------------------------------------- batch 8: best designs found by the atlas (see the articles)
PROBLEMS.planetarygear.best.x = [33,25,34,32,31,116,1,4,1];
PROBLEMS.stepconepulley.best.x = [38.39373997697595,52.80294468695827,70.3984498267904,84.49571606859891,89.99999999999989];
PROBLEMS.robotgripper.best.x = [149.99999999999906,149.88285425687275,199.99999999999972,2.5682054804499455e-12,149.99999999998587,100.94275979422989,2.2974117163807177];
PROBLEMS.hydrostaticbearing.best.x = [5.955511371493571,5.3887159118082595,0.000005358697265744083,2.256637978675799];
PROBLEMS.fourstagegearbox.best.x = [21,45,21,45,21,42,22,47,1,1,1,1,6,5,3,3,3,6,3,7,6,5];
PROBLEMS.truss10freq.best.x = [0.0035132234209362474,0.001471431117330575,0.003513223401280676,0.0014714311217573204,0.00006450000000000173,0.0004558940465738568,0.0023700877627832627,0.002370087799805093,0.0012417926629853778,0.0012417925329456245];
PROBLEMS.springcec30.best.x = [9,1.2230410099638076,36];
PROBLEMS.pistonlever.best.x = [0.050000000000002084,2.041513589918118,4.083027179836219,119.99999999999997];
for (const id of ['planetarygear', 'stepconepulley', 'robotgripper', 'hydrostaticbearing', 'fourstagegearbox', 'truss10freq', 'springcec30', 'pistonlever']) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;

// ---------------------------------------------------------------- batch 9: best designs (closed forms where the structure allows; see the articles)
PROBLEMS.alkylation.best.x = [2000, 0, 2576.386517086705, 0, 58.160638731808994, 1.2599688000350138, 41.481823811625446];
PROBLEMS.alkylation.best.source = "atlas: reduced to a 1-D search on the active set (x₂ = x₄ = 0, x₁ at its bound); CEC 2020 best known −4529.1197395";
PROBLEMS.refrigeration.best.x = [0.0010000000001662843, 0.0010000000000578585, 0.0010000000211627788, 0.0010000006386033816, 0.0010000000005948417, 0.0010000000093868353, 1.5240000018124755, 1.524000001093195, 4.999999997204119, 2.0000000075897915, 0.0010000000784886915, 0.0010000000735597022, 0.007293401042775996, 0.08755583484725085];
PROBLEMS.refrigeration.best.source = "atlas, multistart SLSQP; equals CEC 2020 best known 0.032213000814";
PROBLEMS.hen1.best.x = [0, 16.666666666666668, 0, 0, 2000000, 600, 100, 600, 700];
PROBLEMS.hen1.best.source = "closed form (atlas): the LMTD equalities force Q₁ = 0, A₂Δ₂ = 10⁴ — f = 35·(50/3)^0.6; CEC 2020 best known 189.31162966";
PROBLEMS.hen2.best.x = [819000, 1131000, 2050000, 0.05074, 0.05074, 0.05074, 181.9, 295, 218.1, 286.9, 395];
PROBLEMS.hen2.best.source = "closed form (atlas): Δᵢ free at their upper bounds, concave objective minimised at a vertex; equals CEC 2020 best known 7049.036954";
PROBLEMS.tworeactor.best.x = [13.427995442814412, 0, 3.514236834224987, 0, 1, 0, 13.427995442814412];
PROBLEMS.tworeactor.best.source = "analytic (atlas): reactor 1 only, 1-D minimisation over v₁; CEC 2020 lists 99.238463653 within its 10⁻⁴ equality tolerance";
PROBLEMS.processdesign.best.x = [38.791932319518374, 27, 44.99999999999999, 78, 39];
PROBLEMS.processdesign.best.source = "atlas: enumeration of (y₁, y₂) with SLSQP; CEC 2020 lists 26 887.0 (rounded)";
PROBLEMS.batchplant.best.x = [1, 1, 1, 963.119419320942, 1444.6791289612468, 1309.8240576039618, 20, 16, 234.99379724332206, 123.28295620154455];
PROBLEMS.batchplant.best.source = "atlas: enumeration of the 27 unit counts with SLSQP; equals CEC 2020 best known 53 638.942722";
PROBLEMS.nonsharpsep.best.x = [9.860501529847072e-16, 85.71453061294463, 77.1427346935277, 137.1427346935277, 57.14302040862975, 24.285755102157438, 6.940494768440797e-16, 24.285755102157438, 32.857265306472314, 2.384117372472044e-16, 32.857265306472314, 6.824859305309374e-16, 85.71453061294463, 57.14302040862976, 57.14302040862976, 3.3526974898587425e-15, 4.265619457309425e-16, 28.571510204314876, 2.750582809487447e-16, 28.571510204314876, 1, 0.4249994999999999, 0.739128922496589, 0.849999, 28.571510204314876, 0.849999, 28.571510204314876, 1, 24.285755102157438, 0.849999, 0.849999, 28.571510204314876, 0.5, 0.4249995, 4.285755102157439, 0.07500050000000003, 28.571510204314876, 0.3333333333333333, 0.3333333333333333, 0.3333333333333333, 0.1304355387517055, 1.2917848915653905e-18, 0, 0.13043553875170547, 0.5, 0, 0.15000100000000005, 0.07500050000000004];
PROBLEMS.nonsharpsep.best.source = "atlas, multistart SLSQP on the official code (equalities to 10⁻¹⁴); CEC 2020 lists 2.1158627569";
PROBLEMS.blendpool.best.x = [60, 9.100367698729644e-15, 89.99999999999994, 150, 60.00000000000001, 20, 1.4125124660109845e-14, 19.99999999999999, 40.00000000000001, 39.99999999999995, 5.6280479687396186e-14, 1.1920214955961386e-15, 39.99999999999996, 19.999999999999982, 1.4174353313194196e-15, 19.999999999999993, 3.489879810527788e-19, 19.999999999999975, 1.916153750350053e-16, 19.99999999999999, 0.3333333333333333, 1, 0, 0.33333333333333337, 0, 0.5, 0.3333333333333333, 0, 0.49999999999999994, 7.583639748941377e-17, 1.5167279497882744e-16, 0, 0.5, 0.9999999999999999, 0, 0.49999999999999994, 0, 1];
PROBLEMS.blendpool.best.source = "atlas, multistart SLSQP (equalities to 10⁻¹³); CEC 2020 lists 1.8638304 within its 10⁻⁴ equality tolerance";
PROBLEMS.processsynth2.best.x = [0.8526055020145781, 0.8526055020127256, 0];
PROBLEMS.processsynth2.best.source = "analytic (atlas): y = 0, x₁ = x₂ = the root of t = 2e^(−t), f = 3t; CEC 2020 lists 2.5576546 within its 10⁻⁴ equality tolerance";
PROBLEMS.flowsheet.best.x = [0.9419373447293773, -2.1, 1];
PROBLEMS.flowsheet.best.source = "analytic: y = 1, x₁ = 0.2 + ln 2.1, f = 0.1 + 5(ln 2.1 − 0.3)²; CEC 2020 best known 1.0765430833";
PROBLEMS.processsynth7.best.x = [0.19830954817411015, 1.2806248474865696, 1.9546542720141025, 1, 0, 0, 1];
PROBLEMS.processsynth7.best.source = "atlas DE, equals CEC 2020 best known 2.9248305537";
PROBLEMS.processsynth1.best.x = [0.5, 1];
PROBLEMS.processsynth1.best.source = "analytic; CEC 2020 best known 2.0";
PROBLEMS.topology.best.source = "analytic (atlas): compliance decreases in every density, so the all-solid design is optimal; equals CEC 2020 best known 2.6393464970";
for (const id of ["alkylation", "refrigeration", "hen1", "hen2", "tworeactor", "processdesign", "batchplant", "nonsharpsep", "blendpool", "processsynth2", "flowsheet", "processsynth7", "processsynth1", "topology"]) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;

// ---------------------------------------------------------------- batch 10: min-cost designs (see the articles)
PROBLEMS.wdstrn.best.x = [3, 1, 2, 0, 1, 0, 6, 0];
PROBLEMS.wdstrn.best.source = "atlas DE; equals the minimum cost of the best-known Pareto front of Wang et al. (2015), 1.7501031";
PROBLEMS.wdstln.best.x = [10, 6, 9, 3, 9, 6, 6, 0];
PROBLEMS.wdstln.best.source = "atlas DE; the literature optimum 419 000, also the minimum cost of the best-known Pareto front of Wang et al. (2015)";
PROBLEMS.wdsbak.best.x = [10, 10, 9, 8, 8, 6, 6, 0, 0];
PROBLEMS.wdsbak.best.source = "atlas DE; equals the minimum cost of the best-known Pareto front of Wang et al. (2015), 0.90362";
PROBLEMS.wdsnyt.best.x = [0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 5, 4, 0, 4];
PROBLEMS.wdsnyt.best.source = "atlas DE; below the minimum cost of the best-known Pareto front of Wang et al. (2015), 38.814248; feasible in the Exeter program with EPANET";
PROBLEMS.wdsbla.best.x = [5, 4, 5, 3, 4, 3, 3, 0, 4, 4, 4, 4, 2, 4, 1, 1, 0, 0, 0, 4, 0, 0, 2];
PROBLEMS.wdsbla.best.source = "atlas SHADE; equals the minimum cost of the best-known Pareto front of Wang et al. (2015), 0.118253";
PROBLEMS.wdshan.best.x = [5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 3, 3, 2, 1, 0, 0, 1, 3, 2, 5, 2, 0, 5, 4, 4, 2, 0, 0, 1, 0, 0, 1, 1, 3];
PROBLEMS.wdshan.best.source = "atlas DE; below the minimum cost of the best-known Pareto front of Wang et al. (2015), 6.195219; feasible in the Exeter program with EPANET";
PROBLEMS.wdsgoy.best.x = [3, 3, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
PROBLEMS.wdsgoy.best.source = "atlas SHADE; equals the minimum cost of the best-known Pareto front of Wang et al. (2015), 0.17701";
PROBLEMS.wdsfos.best.x = [4, 0, 3, 0, 1, 0, 3, 3, 0, 0, 0, 2, 4, 15, 14, 11, 8, 6, 4, 5, 7, 9, 9, 8, 7, 3, 0, 8, 7, 5, 1, 2, 3, 5, 5, 4, 0, 2, 0, 0, 3, 4, 2, 2, 3, 0, 4, 5, 0, 1, 4, 0, 5, 7, 4, 0, 0, 16];
PROBLEMS.wdsfos.best.source = "atlas SHADE + discrete local search; below the minimum cost of the best-known Pareto front of Wang et al. (2015), 0.029577; feasible in the Exeter program with EPANET";
PROBLEMS.wdspes.best.x = [0, 2, 0, 0, 0, 0, 0, 2, 5, 2, 2, 2, 0, 0, 0, 2, 5, 4, 3, 3, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 4, 4, 7, 6, 0, 4, 2, 0, 0, 0, 3, 2, 0, 0, 0, 0, 4, 4, 4, 0, 4, 0, 0, 0, 0, 0, 1, 0, 4, 0, 3, 3, 0, 0, 5, 0, 4, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0];
PROBLEMS.wdspes.best.source = "atlas SHADE + iterated local search; below the minimum cost of the best-known Pareto front of Wang et al. (2015), 1.813415; feasible in the Exeter program with EPANET";
for (const id of ["wdstrn", "wdstln", "wdsbak", "wdsnyt", "wdsbla", "wdshan", "wdsgoy", "wdsfos", "wdspes"]) PROBLEMS[id].best.f = PROBLEMS[id].evaluate(PROBLEMS[id].best.x).f;
