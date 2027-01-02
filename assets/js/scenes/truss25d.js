import { TRUSS25D } from '../engine/problems.js';
import { bocodeTrussScene } from './bocodetruss.js';
// BoCoDe's 25-bar tower (same geometry as the classic, shifted to the positive octant); uniform ±40 ksi stress limit.
export default (stage) => bocodeTrussScene(stage, TRUSS25D, { frame: [[1, 1.05, -1], 2.05, [0.8, 0.32, 1.1]], supports: [6, 7, 8, 9], limit: () => TRUSS25D.sigmaMax, exag: 20 });
