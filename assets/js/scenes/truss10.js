import { TRUSS10 } from '../engine/problems.js';
import { planarTrussScene } from './planartruss.js';

// 10-bar cantilever truss (Haftka & Gürdal numbering).
export default (stage) => planarTrussScene(stage, TRUSS10, {
  supports: [4, 5], loadNodes: [1, 3], loadLabel: '100 kip', frame: [[3.4, 1.4, 0], 5.0, [0.3, 0.22, 1.2]],
  wallH: 5.2, wallY: 1.8, floorY: -1.4, diag: [6, 7, 8, 9],
});
