// Nine benchmark water-distribution design problems of Wang, Guidolin, Savić & Kapelan (2015), in the form
// distributed with the MOEA Framework RealWorldBenchmarks (Zatarain Salazar et al. 2025). Each model is a port of the
// corresponding block of the Exeter code (models.c); the hydraulics are the atlas's own solver (hydraulics.js).
// Objective: total capital cost in millions (the first Exeter objective). The second Exeter objective, network
// resilience, is computed for every design and reported in aux. Constraints: one g ≤ 0 per nodal pressure (or head)
// limit, per maximum-pressure limit and per pipe velocity limit; their positive parts sum to the Exeter violation.
import { WDS_NETWORKS } from './data/wds-networks.js';
import { solveNetwork, resilience } from './hydraulics.js';

const IN = 25.4;
const junctions = (net) => net.nodes.map((n, i) => (n[1] === 0 ? i : -1)).filter((i) => i >= 0);

/** Generic evaluator. spec.decode(x) → { D, open, C, cost } per link; spec.cases: hydraulic load cases. */
function makeModel(spec) {
  const net = WDS_NETWORKS[spec.net], J = junctions(net), L = net.links.length;
  const evaluate = (xr) => {
    const x = xr.map((v) => Math.floor(v + 1e-9));
    const { D, open, C, cost } = spec.decode(x, net);
    const g = [], sols = [];
    let resMin = Infinity, converged = true;
    for (const cs of spec.cases) {
      const sol = solveNetwork(net, { D, open, C, demand: cs.demand ?? null });
      if (!sol.ok) converged = false;
      if (!sol.head) return { f: cost / 1e6, g: new Array(spec.nG).fill(1e4), h: [], aux: { cost, resilience: NaN, converged: false } }; // singular: a junction is cut off
      const minHead = new Float64Array(net.nodes.length);
      J.forEach((i, j) => {
        minHead[i] = cs.minHead ? cs.minHead[j] : net.nodes[i][2] + cs.minP[j];
        g.push(cs.minHead ? cs.minHead[j] - sol.head[i] : cs.minP[j] - sol.pressure[i]);
      });
      if (cs.maxP) J.forEach((i, j) => g.push(sol.pressure[i] - cs.maxP[j]));
      if (spec.vmax) for (let k = 0; k < L; k++) if (net.links[k][1] === 1) g.push(open[k] ? sol.velocity[k] - spec.vmax : -spec.vmax);
      const Dres = D.map((d, k) => (net.links[k][1] === 1 && open[k] ? d : 0));
      const pumpTerm = spec.pump ? (1000 * sol.pumpKW) / 9.81 : 0;
      resMin = Math.min(resMin, resilience(net, sol, Dres, minHead, pumpTerm));
      sols.push(sol);
    }
    return { f: cost / 1e6, g, h: [], aux: { cost, resilience: resMin, converged, sols, D, open } };
  };
  return { net, evaluate };
}
const fill = (n, v) => new Array(n).fill(v);
const baseD = (net) => net.links.map((l) => l[5]);
const allOpen = (net) => net.links.map(() => true);
const count = (spec) => {
  const net = WDS_NETWORKS[spec.net], nj = junctions(net).length, np = net.links.filter((l) => l[1] === 1).length;
  return spec.cases.reduce((s, c) => s + nj + (c.maxP ? nj : 0) + (spec.vmax ? np : 0), 0);
};
const names = (spec) => {
  const net = WDS_NETWORKS[spec.net], J = junctions(net), out = [];
  spec.cases.forEach((c, ci) => {
    const tag = spec.cases.length > 1 ? ` (demand case ${ci + 1})` : '';
    J.forEach((i, j) => out.push(c.minHead ? `head ≥ ${c.minHead[j]} at node ${net.nodes[i][0]}${tag}` : `pressure ≥ ${c.minP[j]} m at node ${net.nodes[i][0]}${tag}`));
    if (c.maxP) J.forEach((i, j) => out.push(`pressure ≤ ${c.maxP[j]} m at node ${net.nodes[i][0]}`));
    if (spec.vmax) net.links.forEach((l) => { if (l[1] === 1) out.push(`velocity ≤ ${spec.vmax} m/s in pipe ${l[0]}`); });
  });
  return out;
};
const model = (spec) => { spec.nG = count(spec); const m = makeModel(spec); m.names = names(spec); m.spec = spec; return m; };

// ---------------------------------------------------------------- TRN: two-reservoir network (Gessler 1985)
export const TRN_SPEC = {
  diam: [152.0, 203.0, 254.0, 305.0, 356.0, 407.0, 458.0, 509.0],
  newCost: [49.54, 63.32, 94.82, 132.87, 170.93, 194.88, 232.94, 264.1], cleanCost: [60.7, 55.12, 55.12], oldC: [75, 80, 80],
  demand: [[12.62, 12.62, 0, 18.93, 18.93, 18.93, 12.62, 18.93, 18.93, 12.62], [12.62, 12.62, 0, 18.93, 82.03, 18.93, 12.62, 18.93, 18.93, 12.62], [12.62, 12.62, 0, 18.93, 18.93, 18.93, 12.62, 18.93, 18.93, 50.48]],
  minP: [[28.18, 17.61, 17.61, 35.22, 35.22, 35.22, 35.22, 35.22, 35.22, 35.22], fill(10, 14.09).map((v, i) => (i === 4 ? 10.57 : v)), fill(10, 14.09).map((v, i) => (i === 9 ? 10.57 : v))],
};
export const WDS_TRN = model({
  net: 'TRN',
  cases: TRN_SPEC.demand.map((q, c) => ({ demand: [...q, 0, 0], minP: TRN_SPEC.minP[c] })),
  decode(x, net) {
    const S = TRN_SPEC, D = baseD(net), open = allOpen(net), C = net.links.map((l) => l[6]);
    let cost = 0;
    for (let i = 0; i < 5; i++) { D[9 + i] = S.diam[x[i]]; cost += S.newCost[x[i]] * net.links[9 + i][4]; }
    for (let i = 0; i < 3; i++) {
      const o = x[5 + i];
      C[i] = o === 1 ? 120 : S.oldC[i];
      if (o === 1) cost += S.cleanCost[i] * net.links[i][4];
      if (o >= 2) { D[14 + i] = S.diam[o - 2]; cost += S.newCost[o - 2] * net.links[14 + i][4]; } else { D[14 + i] = 0.0001; open[14 + i] = false; }
    }
    return { D, open, C, cost };
  },
});

// ---------------------------------------------------------------- TLN: two-loop network (Alperovits & Shamir 1977)
export const TLN_SPEC = { diam: [1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24], cost: [2, 5, 8, 11, 16, 23, 32, 50, 60, 90, 130, 170, 300, 550] };
export const WDS_TLN = model({
  net: 'TLN', cases: [{ minP: fill(6, 30) }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 8; i++) { D[i] = IN * TLN_SPEC.diam[x[i]]; cost += TLN_SPEC.cost[x[i]] * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

// ---------------------------------------------------------------- BAK: BakRyun network (Lee & Lee 2001)
export const BAK_SPEC = { diam: [300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1100], cost: [118, 129, 145, 160, 181, 214, 242, 285, 325, 370, 434] };
export const WDS_BAK = model({
  net: 'BAK', cases: [{ minP: fill(35, 15) }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 9; i++) { D[i] = BAK_SPEC.diam[x[i]]; cost += BAK_SPEC.cost[x[i]] * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

// ---------------------------------------------------------------- NYT: New York City tunnels (Schaake & Lai 1969)
export const NYT_SPEC = { diam: [36, 48, 60, 72, 84, 96, 108, 120, 132, 144, 156, 168, 180, 192, 204], minHead: [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 260, 272.8, 255, 255, 255] };
export const WDS_NYT = model({
  net: 'NYT', cases: [{ minHead: NYT_SPEC.minHead }],
  decode(x, net) {
    const D = baseD(net), open = allOpen(net); let cost = 0;
    for (let i = 0; i < 21; i++) {
      if (x[i] === 0) { D[21 + i] = 0.0001; open[21 + i] = false; }
      else { const d = NYT_SPEC.diam[x[i] - 1]; D[21 + i] = d; cost += 1.1 * d ** 1.24 * net.links[21 + i][4]; }
    }
    return { D, open, C: null, cost };
  },
});

// ---------------------------------------------------------------- BLA: Blacksburg (Sherzer) network
export const BLA_SPEC = {
  diam: [25.4, 50.8, 76.2, 101.6, 152.4, 203.2, 254.0, 304.8, 355.6, 406.4, 457.2, 508.0, 558.8, 609.6],
  cost: [0.52, 2.10, 4.72, 8.40, 18.90, 33.60, 52.50, 75.59, 102.89, 134.39, 170.09, 209.98, 254.08, 302.37],
  maxP: [62.99, 65.73, 69.09, 59.18, 62.84, 66.65, 67.26, 67.26, 72.59, 69.09, 63.60, 72.44, 64.36, 62.38, 61.92, 60.55, 72.74, 62.08, 60.40, 63.29, 62.84, 62.08, 58.27, 51.71, 70.00, 75.64, 74.88, 75.94, 69.39, 68.48],
  flex: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 18, 21, 23, 25, 26, 27, 28, 32],
  fixed: [12, 17, 19, 20, 22, 24, 29, 30, 31, 33, 34, 35], fixedSetting: [4, 4, 4, 7, 5, 6, 4, 4, 4, 4, 4, 4],
};
export const WDS_BLA = model({
  net: 'BLA', vmax: 2.0, cases: [{ minP: fill(30, 30), maxP: BLA_SPEC.maxP }],
  decode(x, net) {
    const S = BLA_SPEC, D = baseD(net); let cost = 0;
    S.flex.forEach((k, i) => { D[k - 1] = S.diam[x[i]]; cost += S.cost[x[i]] * net.links[k - 1][4]; });
    S.fixed.forEach((k, i) => { cost += S.cost[S.fixedSetting[i]] * net.links[k - 1][4]; });
    return { D, open: allOpen(net), C: null, cost };
  },
});

// ---------------------------------------------------------------- HAN: Hanoi network (Fujiwara & Khang 1990)
export const HAN_SPEC = { diam: [12, 16, 20, 24, 30, 40] };
export const WDS_HAN = model({
  net: 'HAN', cases: [{ minHead: fill(31, 30) }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 34; i++) { D[i] = IN * HAN_SPEC.diam[x[i]]; cost += 1.1 * HAN_SPEC.diam[x[i]] ** 1.5 * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

// ---------------------------------------------------------------- GOY: GoYang network (Kim et al. 1994)
export const GOY_SPEC = { diam: [80, 100, 125, 150, 200, 250, 300, 350], cost: [37.890, 38.933, 40.563, 42.554, 47.624, 54.125, 62.109, 71.524] };
export const WDS_GOY = model({
  net: 'GOY', pump: true, cases: [{ minP: fill(22, 15) }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 30; i++) { D[i] = GOY_SPEC.diam[x[i]]; cost += GOY_SPEC.cost[x[i]] * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

// ---------------------------------------------------------------- FOS: Fossolo network (Bragalli et al. 2008)
export const FOS_SPEC = {
  diam: [16, 20.4, 26, 32.6, 40.8, 51.4, 61.4, 73.6, 90, 102.2, 114.6, 130.8, 147.2, 163.6, 184, 204.6, 229.2, 257.8, 290.6, 327.4, 368.2, 409.2],
  cost: [0.38, 0.56, 0.88, 1.35, 2.02, 3.21, 4.44, 6.45, 9.59, 11.98, 14.93, 19.61, 24.78, 30.55, 38.71, 47.63, 59.7, 75.61, 99.58, 126.48, 160.29, 197.71],
  maxP: [55.85, 56.6, 57.65, 58.5, 59.76, 55.6, 53.1, 54.5, 55, 56.83, 57.3, 58.36, 59.1, 58.4, 57.5, 56.7, 55.5, 56.9, 58.1, 58.17, 58.2, 57.1, 56.8, 53.5, 56.6, 57.6, 57.1, 55.35, 56.5, 56.9, 56.6, 56.8, 56.4, 56.3, 55.57, 55.1],
};
export const WDS_FOS = model({
  net: 'FOS', vmax: 1.0, cases: [{ minP: fill(36, 40), maxP: FOS_SPEC.maxP }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 58; i++) { D[i] = FOS_SPEC.diam[x[i]]; cost += FOS_SPEC.cost[x[i]] * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

// ---------------------------------------------------------------- PES: Pescara network (Bragalli et al. 2008)
export const PES_SPEC = {
  diam: [100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800],
  cost: [27.7, 38, 40.5, 55.4, 75, 92.4, 123.1, 141.9, 169.3, 191.5, 246, 319.6, 391.1],
  maxP: [54.1, 52, 53.5, 53.2, 54.8, 50, 50.5, 51.8, 52.7, 51.8, 29, 53.8, 53.8, 37.8, 53, 53.5, 54.2, 54.3, 55.2, 54.9, 55, 38.3, 53.8, 55.4, 53.2, 52.7, 53.4, 53.8, 54.2, 55.2, 53.2, 54.1, 53.3, 54.9, 50.3, 50.3, 52.8, 54.1, 54.1, 28.5, 29.7, 55.9, 54.9, 54.2, 53.7, 55.2, 55.2, 55.4, 55.2, 55.4, 53.7, 54.5, 54.2, 53.8, 53.4, 53.2, 53.9, 54, 52.8, 52.8, 54.9, 54.9, 53.7, 54.9, 55.5, 37.8, 54.9, 55.5],
};
export const WDS_PES = model({
  net: 'PES', vmax: 2.0, cases: [{ minP: fill(68, 20), maxP: PES_SPEC.maxP }],
  decode(x, net) { const D = baseD(net); let cost = 0; for (let i = 0; i < 99; i++) { D[i] = PES_SPEC.diam[x[i]]; cost += PES_SPEC.cost[x[i]] * net.links[i][4]; } return { D, open: allOpen(net), C: null, cost }; },
});

export const WDS_MODELS = { TRN: WDS_TRN, TLN: WDS_TLN, BAK: WDS_BAK, NYT: WDS_NYT, BLA: WDS_BLA, HAN: WDS_HAN, GOY: WDS_GOY, FOS: WDS_FOS, PES: WDS_PES };
export const WDS_OPTIONS = { TRN: 8, TLN: 14, BAK: 11, NYT: 16, BLA: 14, HAN: 6, GOY: 8, FOS: 22, PES: 13 };
