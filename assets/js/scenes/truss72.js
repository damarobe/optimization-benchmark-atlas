import { TRUSS72 } from '../engine/problems.js';
import { spaceTrussScene } from './spacetruss.js';

// Four-storey 72-bar tower; uniform ±25 ksi stress limit.
export default (stage) => spaceTrussScene(stage, TRUSS72, {
  frame: [[0.6, 1.25, -0.6], 2.3, [0.85, 0.35, 1.1]], supports: [16, 17, 18, 19],
  limit: () => TRUSS72.sigmaMax, exag: 20, labelY: 2.9, rScale: 4,
});
