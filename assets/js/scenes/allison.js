import { landscapeScene } from './landscape.js';
// Objective over (x₁, x₂) with x₃ at its current value; every surface point solves the 3 × 3 coupling to consistency.
export default (stage, problem) => landscapeScene(stage, problem, { i: 0, j: 1, n: 90, title: 'f(x₁, x₂) after the coupled solve', transform: (f) => Math.log(f) });
