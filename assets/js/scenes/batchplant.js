import { THREE, CMAP_CSS } from '../ui/stage.js';
import { vessel, heat } from './procparts.js';

// RC14: three processing stages, each with N_j identical units of volume V_j working in parallel (out of phase).
// Products A and B are made in campaigns with batch sizes B_A, B_B and limiting cycle times T_LA, T_LB.
// Each stage shows N_j vessels (radius ∝ ∛V_j); the band shows how full the largest batch leaves the unit.
export default function (stage) {
  const S = [[2, 3, 4], [4, 6, 3]], t = [[8, 20, 8], [16, 4, 4]];
  const units = [0, 1, 2].map((j) => [0, 1, 2].map((k) => { const v = vessel(stage, [-3 + 3 * j, 0, (k - 1) * 1.5], ''); v.lab.visible = false; return v; }));
  const heads = [0, 1, 2].map((j) => { const l = stage.label('', 'accent'); l.position.set(-3 + 3 * j, 3.4, 0); return l; });
  const beads = [0, 1].map((p) => Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), new THREE.MeshStandardMaterial({ color: p ? 0x59cc73 : 0xf0a640, emissive: p ? 0x1a4422 : 0x553300 })); stage.scene.add(m); return m; }));
  let N = [1, 1, 1], TL = [10, 8];
  stage.tick((dt, tt) => beads.forEach((bs, p) => bs.forEach((b, k) => {
    const s = (tt * 0.1 * (10 / TL[p]) + k / bs.length) % 1; // position along the line, 0 … 1
    b.position.set(-4.4 + 8.8 * s, 0.25 + 0.15 * p, (p - 0.5) * 0.5 - 2.3);
  })));
  const info = stage.label(''); info.position.set(0, 0.1, 2.9);
  stage.floor(0, 24);
  stage.frame([0, 1.2, 0], 4.6, [0.45, 0.6, 1.2]);
  return {
    update(x, res) {
      const { V, B } = res.aux; N = res.aux.N; TL = res.aux.TL;
      units.forEach((col, j) => col.forEach((u, k) => {
        const on = k < N[j], r = 0.25 + 0.35 * Math.cbrt(V[j] / 2500), need = Math.max(S[0][j] * B[0], S[1][j] * B[1]);
        u.g.visible = on; u.lab.visible = false; u.set(r, 0.4 + 1.6 * Math.cbrt(V[j] / 2500));
        u.band.material.color.copy(heat(need / V[j]));
      }));
      heads.forEach((l, j) => (l.element.innerHTML = `stage ${j + 1}: ${N[j]} × ${V[j].toFixed(0)} L · t = ${t[0][j]} / ${t[1][j]} h`));
      info.element.innerHTML = `A: batch ${B[0].toFixed(1)} kg, cycle ${TL[0].toFixed(2)} h · B: batch ${B[1].toFixed(1)} kg, cycle ${TL[1].toFixed(2)} h · horizon ${((40000 * TL[0]) / B[0] + (20000 * TL[1]) / B[1]).toFixed(0)} / 6000 h`;
    },
    legend: `<div>band: largest batch volume S·B as a fraction of V (beads: A orange, B green)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1</span></div>`,
  };
}
