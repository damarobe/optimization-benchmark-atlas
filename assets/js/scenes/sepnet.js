import { THREE } from '../ui/stage.js';
import { vessel, column, pipe } from './procparts.js';

// Separation superstructure shared by RC06 and RC07: a 300 kmol/h ternary feed (1/3 of each component) is split
// between column 1, column 2, the product blend and a purge; both column tops and bottoms can go to the product,
// the purge or the other column. Pipe radius ∝ √flow. comp(x) may give [A, B, C] fractions per stream to tint pipes.
export const STREAMS = [
  ['x1', 'feed → column 1'], ['x2', 'feed → column 2'], ['x3', 'feed → product'], ['x4', 'feed → purge'],
  ['x7', 'C1 top → product'], ['x8', 'C1 top → purge'], ['x10', 'C1 bottom → C2'], ['x11', 'C1 bottom → product'], ['x12', 'C1 bottom → purge'],
  ['x15', 'C2 top → C1'], ['x16', 'C2 top → product'], ['x17', 'C2 top → purge'], ['x19', 'C2 bottom → product'], ['x20', 'C2 bottom → purge'],
];
export function sepScene(stage, { comp = null, cost }) {
  const C1 = column(stage, [-0.9, 0, -1.6], 'column 1'), C2 = column(stage, [-0.9, 0, 1.6], 'column 2');
  const Fd = vessel(stage, [-4.6, 0, 0], 'feed · 300'), P = vessel(stage, [3.4, 0, -0.6], 'product'), W = vessel(stage, [3.4, 0, 2.4], 'purge');
  Fd.set(0.5, 0.8); P.set(0.55, 1.0); W.set(0.38, 0.5);
  const top1 = [-0.9, 3.1, -1.6], bot1 = [-0.55, 0.45, -1.6], top2 = [-0.9, 3.1, 1.6], bot2 = [-0.55, 0.45, 1.6], in1 = [-1.25, 1.5, -1.6], in2 = [-1.25, 1.5, 1.6];
  const Pin = [2.85, 1.2, -0.6], Win = [3.0, 0.9, 2.4], Fo = [-4.1, 0.8, 0];
  const P3 = (a, b, dy = 0.4, dz = 0) => [a, [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + dy, (a[2] + b[2]) / 2 + dz], b];
  const paths = {
    x1: P3(Fo, in1), x2: P3(Fo, in2), x3: [Fo, [-1.5, 0.35, 0], [1.5, 0.35, -0.3], Pin], x4: [Fo, [-3, 0.2, 2.8], [1, 0.2, 3.2], Win],
    x7: P3(top1, Pin, 0.3), x8: [top1, [1.4, 3.6, 0.4], Win], x10: [bot1, [-1.9, 0.5, 0.0], in2], x11: P3(bot1, Pin, 0.2, -0.4), x12: [bot1, [1.0, 0.25, 0.6], Win],
    x15: [top2, [-2.0, 3.5, 0.0], in1], x16: P3(top2, Pin, 0.5), x17: P3(top2, Win, 0.3), x19: P3(bot2, Pin, 0.2, 0.3), x20: P3(bot2, Win, 0.2),
  };
  const pipes = Object.fromEntries(STREAMS.map(([k]) => [k, pipe(stage, paths[k], 150, { rmin: 0.015, rmax: 0.09 })]));
  stage.floor(0, 26);
  stage.frame([-0.4, 1.3, 0.4], 4.6, [0.55, 0.7, 1.1]);
  const mix = (c) => new THREE.Color().setRGB(0.25 + 0.75 * c[0], 0.25 + 0.75 * c[1], 0.25 + 0.75 * c[2], THREE.SRGBColorSpace).getHex();
  return {
    update(x) {
      const X = (i) => x[i - 1];
      const cs = comp ? comp(x) : {};
      for (const [k, name] of STREAMS) pipes[k].set(X(+k.slice(1)), cs[k] ? mix(cs[k]) : 0x8fa3b5, `${name} ${X(+k.slice(1)).toFixed(1)}`);
      C1.set(0.22 + 0.2 * Math.sqrt(X(5) / 150), 2.4); C2.set(0.22 + 0.2 * Math.sqrt(X(13) / 150), 2.4);
      C1.lab.position.y = 4.4; C2.lab.position.y = 4.4;
      C1.lab.element.innerHTML = `column 1 · feed ${X(5).toFixed(1)} · cost ${cost(x)[0].toFixed(4)}`;
      C2.lab.element.innerHTML = `column 2 · feed ${X(13).toFixed(1)} · cost ${cost(x)[1].toFixed(4)}`;
      const prod = X(3) + X(7) + X(11) + X(16) + X(19);
      P.lab.element.innerHTML = `product ${prod.toFixed(1)} · spec 30/50/30`;
      W.lab.element.innerHTML = `purge · ${(X(4) + X(8) + X(12) + X(17) + X(20)).toFixed(1)}`;
    },
    legend: comp ? '<div>pipe colour mixes component A (red), B (green) and C (blue); radius ∝ √flow</div>' : '<div>pipe radius ∝ √flow; beads move with the flow</div>',
  };
}
