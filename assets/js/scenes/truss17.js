import { TRUSS17 } from '../engine/problems.js';
import { planarTrussScene } from './planartruss.js';

// 17-bar cantilever truss, tip load 100 kip at node 9.
export default (stage) => planarTrussScene(stage, TRUSS17, {
  supports: [0, 1], loadNodes: [8], loadLabel: '100 kip', frame: [[2.0, 0.3, 0], 2.9, [0.25, 0.22, 1.2]],
  wallH: 2.6, wallY: 0.5, floorY: -1.1, rScale: 1.6, diag: [10, 11, 12, 13, 14, 15],
});
