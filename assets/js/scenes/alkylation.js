import { CMAP_CSS } from '../ui/stage.js';
import { vessel, column, pipe, heat } from './procparts.js';

// Alkylation unit (Bracken & McCormick): olefin feed and recycled isobutane react over sulfuric acid; the
// settler returns acid, the fractionator recovers isobutane and sends alkylate to storage.
// Pipe radius ∝ √flow; product colour = motor octane number; acid line colour = acid strength.
export default function (stage) {
  const R = vessel(stage, [-2.6, 0, 0], 'reactor'), S = vessel(stage, [-0.6, 0, 0.9], 'acid settler'), F = column(stage, [1.3, 0, 0], 'fractionator'), T = vessel(stage, [3.3, 0, 0.6], 'alkylate');
  R.set(0.55, 1.1); S.set(0.42, 0.7); T.set(0.5, 0.8);
  const olefin = pipe(stage, [[-4.8, 0.6, -0.6], [-3.9, 0.6, -0.4], [-3.15, 0.8, 0]], 2000);
  const iso = pipe(stage, [[1.3, 3.0, -0.6], [-0.6, 3.3, -1.2], [-2.6, 2.6, -0.5], [-2.6, 2.05, 0]], 40000);
  const acid = pipe(stage, [[-2.6, 0.9, 1.6], [-2.2, 0.55, 1.3], [-2.05, 0.6, 0.35]], 100);
  const toS = pipe(stage, [[-2.05, 1.2, 0.2], [-1.3, 1.3, 0.7], [-1.0, 1.1, 0.9]], 20000, { label: false });
  const toF = pipe(stage, [[-0.2, 1.0, 0.9], [0.5, 1.2, 0.5], [0.98, 1.4, 0]], 20000, { label: false });
  const prod = pipe(stage, [[1.65, 0.55, 0], [2.4, 0.5, 0.35], [2.82, 0.75, 0.6]], 4000);
  stage.floor(0, 26);
  stage.frame([0, 1.2, 0.2], 4.3, [0.3, 0.45, 1.2]);
  return {
    update(x) {
      const [x1, x2, x3, x4, x5, x6, x7] = x;
      R.set(0.35 + 0.35 * Math.sqrt(x1 / 2000), 0.8 + 0.6 * (x1 / 2000));
      T.set(0.35 + 0.3 * Math.sqrt(x3 / 4000), 0.5 + 0.8 * (x3 / 4000));
      F.set(0.28 + 0.12 * Math.sqrt(x6 / 20), 2.2 + 0.4 * (x6 / 20));
      olefin.set(x1, 0xc9a24a, `olefin ${x1.toFixed(0)} bbl/d`);
      iso.set(x1 * x6, 0x8fb8d8, `isobutane ratio ${x6.toFixed(3)}`);
      acid.set(x2, heat(x4 / 100).getHex(), `acid ${x2.toFixed(2)} · strength ${x4.toFixed(2)} %`);
      toS.set(x1 + x3, 0x9aa5b1); toF.set(x1 + x3, 0x9aa5b1);
      prod.set(x3, heat((x5 - 50) / 50).getHex(), `alkylate ${x3.toFixed(0)} bbl/d`);
      T.band.material.color.copy(heat((x5 - 50) / 50));
      T.lab.element.innerHTML = `alkylate · octane ${x5.toFixed(2)} · F-4 ${x7.toFixed(1)}`;
    },
    legend: `<div>product: motor octane number · acid line: acid strength</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>50 / 0 %</span><span>100 / 100 %</span></div>`,
  };
}
