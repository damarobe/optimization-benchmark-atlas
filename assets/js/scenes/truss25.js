import { TRUSS25 } from '../engine/problems.js';
import { spaceTrussScene } from './spacetruss.js';

// 25-bar transmission tower; compression limits are group-specific buckling allowables.
export default (stage) => spaceTrussScene(stage, TRUSS25, {
  frame: [[0, 1.05, 0], 2.05, [0.8, 0.32, 1.1]], supports: [6, 7, 8, 9],
  limit: (s, e) => (s >= 0 ? TRUSS25.sigmaT : TRUSS25.sigmaC[TRUSS25.group[e]]),
});
