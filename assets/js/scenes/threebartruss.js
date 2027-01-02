import { THREE, rod, placeRod, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Three-bar truss suspended from a ceiling beam; bar thickness ∝ √A, colour = stress / allowable.
export default function (stage) {
  const { scene, M } = stage;
  const l = 1; // 100 cm → 1 scene unit
  const tops = [[-l, l, 0], [0, l, 0], [l, l, 0]], node = [0, 0, 0];
  const bars = tops.map((p) => { const m = rod(p, node, 0.02, M.vertex.clone()); m.material.vertexColors = false; return m; });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.32), M.blued);
  beam.position.set(0, l + 0.11, 0);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 1.6), M.concrete);
  slab.position.set(0, l + 0.3, 0);
  const pins = [...tops, node].map((p) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 16), M.steel); s.position.set(...p); return s; });
  const clevis = tops.map((p) => { const c = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.1), M.darkSteel); c.position.set(p[0], p[1] + 0.02, 0); return c; });
  const P = arrow([0, -0.06, 0], [0, -1, 0], 0.45, 0.012, M.load);
  stage.add(...bars, beam, slab, ...pins, ...clevis, P);
  const labs = bars.map((_, i) => stage.label(`A<sub>${i === 1 ? 2 : 1}</sub>`));
  stage.label('P = 2 kN', 'accent').position.set(0.12, -0.42, 0);
  stage.label('l = 100 cm').position.set(0.6, l + 0.5, 0);
  stage.floor(-0.75, 12);
  stage.frame([0, 0.35, 0], 1.45, [0.35, 0.22, 1.2]);
  const RS = 0.06; // radius exaggeration, documented in the legend
  return {
    update([A1, A2], res) {
      const A = [A1, A2, A1];
      bars.forEach((b, i) => {
        placeRod(b, tops[i], node, Math.max(0.006, Math.sqrt(A[i] / Math.PI) * RS * 1.4));
        b.material.color.copy(colormap(Math.abs(res.aux.stress[i]) / 2));
        b.material.metalness = 0.5; b.material.roughness = 0.35;
        labs[i].position.set(tops[i][0] * 0.55 + (i === 1 ? 0.08 : 0), 0.5, 0);
        labs[i].element.innerHTML = `A<sub>${i === 1 ? 2 : 1}</sub> · σ=${res.aux.stress[i].toFixed(2)}`;
      });
    },
    legend: `<div>|σ| / σ<sub>allow</sub> (radius ∝ √A)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
