import springScene from './springdesign.js';

// Same spring as the other spring problems; CEC orders the variables (N, D, gauge index).
export default function (stage, problem) {
  const inner = springScene(stage, problem);
  let framed = false;
  return {
    ...inner,
    update(x, res) {
      const N = Math.round(x[0]), D = x[1], d = res.aux.d;
      inner.update([d, D, N], res);
      if (!framed) { const pf = d + 0.32 * D, H = (N * (pf - (pf - 1.08 * d) * 0.25) + 2.04 * d) * 10; stage.frame([0, H * 0.58, 0], H * 0.95, [1, 0.3, 1.1]); framed = true; }
    },
  };
}
