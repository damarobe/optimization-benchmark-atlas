import { TRUSS72D1 } from '../engine/problems.js';
import { bocodeTrussScene } from './bocodetruss.js';
// BoCoDe's 72-bar tower, one 5-kip load in each direction at a single top corner; uniform ±25 ksi.
export default (stage) => bocodeTrussScene(stage, TRUSS72D1, { frame: [[0.6, 1.25, -0.6], 2.3, [0.85, 0.35, 1.1]], supports: [0, 1, 2, 3], limit: () => TRUSS72D1.sigmaMax, exag: 20, labelY: 2.9, rScale: 4 });
