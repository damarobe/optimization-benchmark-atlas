import { TRUSS72D4 } from '../engine/problems.js';
import { bocodeTrussScene } from './bocodetruss.js';
// BoCoDe's 72-bar tower, 5 kip down at each top corner; uniform ±25 ksi.
export default (stage) => bocodeTrussScene(stage, TRUSS72D4, { frame: [[0.6, 1.25, -0.6], 2.3, [0.85, 0.35, 1.1]], supports: [0, 1, 2, 3], limit: () => TRUSS72D4.sigmaMax, exag: 20, labelY: 2.9, rScale: 4 });
