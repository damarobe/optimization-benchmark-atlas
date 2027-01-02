import { landscapeScene } from './landscape.js';
// Mixed-integer process-synthesis instance: objective over two variables with the others (binaries included) held
// at the current point; the surface is rebuilt whenever an integer variable changes. Dark red = infeasible.
export default (stage, problem) => landscapeScene(stage, problem, { i: 0, j: 1, n: 90, title: 'f(x₁, x₂) at the current binaries' });
