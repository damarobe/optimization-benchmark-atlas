import { TRUSS120D } from '../engine/problems.js';
import { bocodeTrussScene } from './bocodetruss.js';
// BoCoDe's 120-bar dome (radius 625.6 in, crown 275.6 in), pinned along the base ring; uniform ±34.8 ksi.
export default (stage) => bocodeTrussScene(stage, { ...TRUSS120D, nodes: TRUSS120D.nodes.map(([x, y, z]) => [x * 0.4, y * 0.4, z * 0.4]) }, { frame: [[0, 0.6, 0], 3.0, [0.8, 0.55, 1.1]], supports: Array.from({ length: 12 }, (_, k) => 37 + k), limit: () => TRUSS120D.sigmaMax, exag: 60, labelY: 1.8, rScale: 2.2 });
