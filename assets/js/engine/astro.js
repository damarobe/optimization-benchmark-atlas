// Interplanetary trajectory toolkit: JPL approximate ephemerides, Lambert solver, powered swing-by.
// Units: km, s, km/s; epochs in MJD2000 (days since 2000-01-01 12:00 TT).
export const MU_SUN = 1.32712428e11;
export const AU = 149597870.691;
const DEG = Math.PI / 180;

// Standish, "Keplerian Elements for Approximate Positions of the Major Planets" (JPL), table 1 (1800–2050 AD).
// [a (AU), e, I (deg), L (deg), long. perihelion (deg), long. asc. node (deg)] and rates per Julian century.
export const PLANETS = {
  mercury: { el: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081], mu: 22321, radius: 2440 },
  venus: { el: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], rate: [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418], mu: 324859, radius: 6052 },
  earth: { el: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0], mu: 398600.4, radius: 6378 },
  mars: { el: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343], mu: 42828, radius: 3397 },
  jupiter: { el: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106], mu: 126686534, radius: 71492 },
  saturn: { el: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], rate: [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794], mu: 37931187, radius: 60330 },
};

/** Heliocentric ecliptic-J2000 position and velocity of a planet at epoch t (MJD2000). */
export function ephemeris(name, t) {
  const p = PLANETS[name];
  const T = t / 36525;
  const [a0, e, I, L, wb, Om] = p.el.map((v, k) => v + p.rate[k] * T);
  const a = a0 * AU, w = (wb - Om) * DEG, O = Om * DEG, i = I * DEG;
  let M = ((L - wb) * DEG) % (2 * Math.PI);
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 30; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-14) break; }
  const n = Math.sqrt(MU_SUN / a ** 3);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const Ed = n / (1 - e * Math.cos(E));
  const vxp = -a * Math.sin(E) * Ed, vyp = a * Math.sqrt(1 - e * e) * Math.cos(E) * Ed;
  const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(i), si = Math.sin(i);
  const R = [cw * cO - sw * sO * ci, -sw * cO - cw * sO * ci, cw * sO + sw * cO * ci, -sw * sO + cw * cO * ci, sw * si, cw * si];
  const rot = (x, y) => [R[0] * x + R[1] * y, R[2] * x + R[3] * y, R[4] * x + R[5] * y];
  return { r: rot(xp, yp), v: rot(vxp, vyp) };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vec = { dot, cross, norm, sub };

function stumpff(z) {
  if (z > 1e-8) { const s = Math.sqrt(z); return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (s * z * 1)]; }
  if (z < -1e-8) { const s = Math.sqrt(-z); return [(Math.cosh(s) - 1) / -z, (Math.sinh(s) - s) / (s * -z)]; }
  return [1 / 2 - z / 24, 1 / 6 - z / 120];
}

/**
 * Single-revolution prograde Lambert solver (universal variables, Bate–Mueller–White / Curtis formulation,
 * bisection on z for robustness). Returns departure and arrival velocities, or null when no solution exists.
 */
export function lambert(r1, r2, tof, mu = MU_SUN) {
  const R1 = norm(r1), R2 = norm(r2);
  let dth = Math.acos(Math.max(-1, Math.min(1, dot(r1, r2) / (R1 * R2))));
  if (cross(r1, r2)[2] < 0) dth = 2 * Math.PI - dth; // prograde
  const A = Math.sin(dth) * Math.sqrt((R1 * R2) / (1 - Math.cos(dth)));
  if (Math.abs(A) < 1e-12) return null;
  const y = (z) => { const [C, S] = stumpff(z); return R1 + R2 + (A * (z * S - 1)) / Math.sqrt(C); };
  const F = (z) => { const [C, S] = stumpff(z); const yz = y(z); if (yz < 0) return NaN; return (yz / C) ** 1.5 * S + A * Math.sqrt(yz) - Math.sqrt(mu) * tof; };
  let lo = -4 * Math.PI * Math.PI, hi = 4 * Math.PI * Math.PI - 1e-12;
  // y(z) must stay positive: it fails at low z when A > 0 and near 4π² when A < 0 (transfer angle > π)
  const edge = (a, b, goodAtA) => { for (let k = 0; k < 200; k++) { const m = 0.5 * (a + b); if ((y(m) >= 0) === goodAtA) a = m; else b = m; } return a; };
  if (A > 0 && !(y(lo) >= 0)) { if (!(y(hi) >= 0)) return null; lo = edge(hi, lo, true); }
  if (A < 0 && !(y(hi) >= 0)) hi = edge(lo, hi, true);
  const fl = F(lo), fh = F(hi);
  if (!(fl < 0) || !(fh > 0)) return null;
  let z = 0;
  for (let k = 0; k < 300; k++) { z = 0.5 * (lo + hi); const v = F(z); if (Number.isNaN(v)) { if (A < 0) hi = z; else lo = z; } else if (v < 0) lo = z; else hi = z; if (hi - lo < 1e-15 * Math.max(1, Math.abs(z))) break; }
  const yz = y(z);
  const f = 1 - yz / R1, g = A * Math.sqrt(yz / mu), gd = 1 - yz / R2;
  const v1 = [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g, (r2[2] - f * r1[2]) / g];
  const v2 = [(gd * r2[0] - r1[0]) / g, (gd * r2[1] - r1[1]) / g, (gd * r2[2] - r1[2]) / g];
  return { v1, v2 };
}

/**
 * Powered swing-by: the periapsis radius that turns v_in into v_out (hyperbolic excess velocities, planet frame)
 * and the impulse needed at periapsis to change |v∞| (GTOP PowSwingByInv model).
 */
export function poweredSwingby(vin, vout, mu) {
  const a = norm(vin), b = norm(vout);
  const alpha = Math.acos(Math.max(-1, Math.min(1, dot(vin, vout) / (a * b))));
  const aIn = mu / (a * a), aOut = mu / (b * b);
  let rp = 1, err = 1;
  for (let k = 0; k < 100 && Math.abs(err) > 1e-12; k++) {
    const eIn = 1 + rp / aIn, eOut = 1 + rp / aOut;
    const fz = Math.asin(1 / eIn) + Math.asin(1 / eOut) - alpha;
    const df = -1 / (aIn * eIn * Math.sqrt(eIn * eIn - 1)) - 1 / (aOut * eOut * Math.sqrt(eOut * eOut - 1));
    const rn = rp - fz / df;
    err = rn - rp;
    rp = rn > 0 ? rn : rp / 2;
  }
  const dv = Math.abs(Math.sqrt(b * b + (2 * mu) / rp) - Math.sqrt(a * a + (2 * mu) / rp));
  return { rp, dv };
}

/**
 * Multiple-gravity-assist trajectory with no deep-space manoeuvres (GTOP "MGA" model).
 * x = [t0, T1..Tn] (days). Returns total ΔV (km/s) and the legs for plotting.
 */
export function mga(seq, x, { rpMin, rpArr, eArr, penalty = 0.01 }) {
  const t = [x[0]];
  for (let k = 1; k < x.length; k++) t.push(t[k - 1] + x[k]);
  const eph = seq.map((p, k) => ephemeris(p, t[k]));
  const legs = [];
  for (let k = 0; k < seq.length - 1; k++) {
    const sol = lambert(eph[k].r, eph[k + 1].r, x[k + 1] * 86400);
    if (!sol) return { f: 1e3, legs, t, eph, parts: null };
    legs.push({ r1: eph[k].r, v1: sol.v1, r2: eph[k + 1].r, v2: sol.v2, tof: x[k + 1] * 86400 });
  }
  const dep = norm(sub(legs[0].v1, eph[0].v));
  const flybys = [];
  for (let k = 1; k < seq.length - 1; k++) {
    const vin = sub(legs[k - 1].v2, eph[k].v), vout = sub(legs[k].v1, eph[k].v);
    const sb = poweredSwingby(vin, vout, PLANETS[seq[k]].mu);
    let dv = sb.dv;
    if (sb.rp < rpMin[k - 1]) dv += penalty * (rpMin[k - 1] - sb.rp);
    flybys.push({ ...sb, dv, planet: seq[k] });
  }
  const vinf = norm(sub(legs[legs.length - 1].v2, eph[seq.length - 1].v));
  const muA = PLANETS[seq[seq.length - 1]].mu;
  const arr = Math.abs(Math.sqrt(vinf * vinf + (2 * muA) / rpArr) - Math.sqrt(((2 * muA) / rpArr) * ((1 + eArr) / 2)));
  const f = dep + flybys.reduce((s, b) => s + b.dv, 0) + arr;
  return { f, legs, t, eph, parts: { dep, flybys, arr, vinf } };
}

/** Propagate an elliptic heliocentric Kepler orbit from (r0, v0) by dt seconds (f and g functions in eccentric anomaly). */
export function kepler(r0, v0, dt, mu = MU_SUN) {
  const R0 = norm(r0), V0 = norm(v0);
  const a = 1 / (2 / R0 - (V0 * V0) / mu);
  if (!(a > 0)) throw new Error('kepler(): elliptic orbits only');
  const n = Math.sqrt(mu / a ** 3);
  const sig0 = dot(r0, v0) / Math.sqrt(mu);
  // solve  n dt = dE - (1 - R0/a) sin dE... in the universal form:  n dt = dE + (sig0/√a)(1 - cos dE) - (1 - R0/a) sin dE
  const M = n * dt, c1 = sig0 / Math.sqrt(a), c2 = 1 - R0 / a;
  let dE = M;
  for (let k = 0; k < 100; k++) {
    const F = dE + c1 * (1 - Math.cos(dE)) - c2 * Math.sin(dE) - M;
    const dF = 1 + c1 * Math.sin(dE) - c2 * Math.cos(dE);
    const step = F / dF; dE -= step; if (Math.abs(step) < 1e-14) break;
  }
  const f = 1 - (a / R0) * (1 - Math.cos(dE));
  const g = dt - Math.sqrt(a ** 3 / mu) * (dE - Math.sin(dE));
  return [f * r0[0] + g * v0[0], f * r0[1] + g * v0[1], f * r0[2] + g * v0[2]];
}
