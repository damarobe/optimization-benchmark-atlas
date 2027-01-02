import { henScene } from './henscene.js';
// RC01: two exchangers heat the cold stream 100 → x₇ → 300 with hot streams entering at 600 and 900.
export default (stage) => henScene(stage, { n: 2, Tmin: 100, Tmax: 900, Aref: 200, dutyRef: 2e6, hotIn: [600, 900],
  area: (x) => [x[0], x[1]], duty: (x) => [x[2], x[4]], cold: (x) => [100, x[6], 300], hotOut: (x) => [x[7], x[8]] });
