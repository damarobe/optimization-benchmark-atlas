import { landscapeScene } from './landscape.js';
// Objective over the shared variables (z₁, z₂) with the local variable x at its current value. Every surface point
// runs the inner fixed-point solve to multidisciplinary consistency.
export default (stage, problem) => landscapeScene(stage, problem, { i: 0, j: 1, n: 80, title: 'f(z₁, z₂) after the coupled solve', transform: (f) => Math.log(f) });
