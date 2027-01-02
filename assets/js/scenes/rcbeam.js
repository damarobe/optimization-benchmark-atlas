import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Simply supported reinforced-concrete beam: a translucent concrete section b × h with the tension steel A_s
// drawn as #8 bars (0.79 in² each) near the soffit; colour of the bars = flexural utilisation.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.05, span = 360 * S * 0.45; // shortened span for display
  const concrete = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd8d3ca, roughness: 0.92, transparent: true, opacity: 0.38, depthWrite: false }));
  const cut = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.concrete); // solid section at the near end
  const bars = new THREE.Group();
  const supports = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1), M.concrete));
  const loads = new THREE.Group();
  scene.add(concrete, bars, loads); stage.add(cut, ...supports);
  const lab = { b: stage.label('b'), h: stage.label('h'), a: stage.label('', 'accent') };
  stage.floor(-1.6, 40);
  stage.frame([0, 0, 0], 4.4, [0.55, 0.4, 1.2]);
  return {
    update([As, b, h], res) {
      const B = b * S, H = h * S * 2; // depth exaggerated ×2 so the bars are visible
      concrete.scale.set(span, H, B); cut.scale.set(0.05, H, B); cut.position.set(-span / 2, 0, 0);
      supports.forEach((s, k) => s.position.set((k ? 1 : -1) * (span / 2 - 0.3), -H / 2 - 0.3, 0));
      bars.clear();
      const nb = Math.max(2, Math.round(As / 0.79));
      const util = 180 / Math.max(1e-9, res.aux.capacity); // design moment / capacity (from g2)
      const mat = new THREE.MeshStandardMaterial({ metalness: 0.8, roughness: 0.4, color: colormap(Math.min(1, util)) });
      for (let k = 0; k < nb; k++) {
        const z = -B / 2 + 0.25 + ((B - 0.5) * k) / Math.max(1, nb - 1);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, span - 0.1, 16), mat);
        bar.rotation.z = Math.PI / 2; bar.position.set(0, -H / 2 + 0.15, z); bar.castShadow = true; bars.add(bar);
      }
      for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(Math.min(B, H) * 0.42, 0.015, 6, 4), M.steel); st.rotation.y = Math.PI / 2; st.rotation.z = Math.PI / 4; st.scale.set(1, H / Math.min(B, H), B / Math.min(B, H)); st.position.set(-span / 2 + 0.3 + (k * (span - 0.6)) / 6, 0, 0); bars.add(st); }
      loads.clear();
      for (let k = 0; k < 9; k++) { const a = arrow([-span / 2 + 0.2 + (k * (span - 0.4)) / 8, H / 2 + 0.02, 0], [0, -1, 0], 0.5, 0.02, M.load); loads.add(a); }
      lab.b.position.set(-span / 2, -H / 2 - 0.15, B / 2 + 0.2); lab.h.position.set(-span / 2 - 0.25, 0, B / 2);
      lab.a.element.innerHTML = `A<sub>s</sub> = ${As.toFixed(2)} in² (${nb} × #8 bars) · cost ${res.f.toFixed(3)} · strength utilisation ${(util * 100).toFixed(1)} %`;
      lab.a.position.set(0, H / 2 + 0.9, 0);
    },
    legend: `<div>bar colour: design moment / flexural capacity (depth ×2)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
