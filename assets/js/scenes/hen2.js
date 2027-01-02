import { henScene } from './henscene.js';
// RC02: three exchangers heat the cold stream 100 → x₇ → x₈ → 500; hot streams enter at 300, 400, 600.
// Area of exchanger i = Qᵢ / (Uᵢ Δᵢ) with U = 120, 80, 40 — the quantity whose 0.6 power is the cost.
export default (stage) => henScene(stage, { n: 3, Tmin: 100, Tmax: 600, Aref: 1.2e6, dutyRef: 2e6, hotIn: [300, 400, 600],
  area: (x) => [x[0] / (120 * x[3]), x[1] / (80 * x[4]), x[2] / (40 * x[5])], duty: (x) => [x[0], x[1], x[2]], cold: (x) => [100, x[6], x[7], 500], hotOut: (x) => [x[8], x[9], x[10]] });
