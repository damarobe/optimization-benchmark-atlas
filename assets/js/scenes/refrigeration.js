import { landscapeScene } from './landscape.js';
// RC16 is a signomial (generalised geometric-programming) model with 14 positive variables; the landscape shows
// log f over the first two variables with the other twelve held at the current point.
export default (stage, problem) => landscapeScene(stage, problem, { i: 0, j: 1, n: 90, title: 'log f(x₁, x₂)', transform: (f) => Math.log(Math.max(f, 1e-12)) });
