import { landscapeScene } from './landscape.js';
// Objective over (x3, x5) with x1, x2, x4 at their current values: the optimum sits on a constraint boundary.
export default (stage, problem) => landscapeScene(stage, problem, { i: 2, j: 4, title: 'f over (x₃, x₅) slice' });
