import springScene from './springdesign.js';

// Same physical object as the tension/compression spring scene; BoCoDe orders the variables (D, d, n).
export default function (stage, problem) {
  const inner = springScene(stage, problem);
  let framed = false;
  return {
    ...inner,
    update([D, d, n], res) {
      inner.update([d, D, n], res);
      if (!framed) { // the gauge-table wire is thicker than in the continuous spring problem: frame on the free height
        const S = 10, pf = d + 0.32 * D, pitch = pf - (pf - 1.08 * d) * 0.25, H = (n * pitch + 2.04 * d) * S;
        stage.frame([0, H * 0.58, 0], H * 0.95, [1, 0.3, 1.1]); framed = true;
      }
    },
  };
}
