import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Left: the code as a phasor helix (one arrow per element, cumulative phase). Right: the 2m terms φ_i; the tallest sets f.
export default function (stage) {
  const { scene, M } = stage;
  const n = 20, m = 2 * n - 1;
  const arrows = Array.from({ length: n }, () => {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 12), M.steel); s.position.y = 0.4;
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 16), M.brass); h.position.y = 0.9;
    g.add(s, h); g.traverse((o) => (o.castShadow = true));
    scene.add(g); return g;
  });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, n * 0.25 + 0.4, 16), M.darkSteel);
  spine.rotation.x = Math.PI / 2; spine.position.set(-2.4, 0, 0); scene.add(spine);
  const bars = Array.from({ length: 2 * m }, () => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.12), new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.45 })); b.castShadow = true; scene.add(b); return b; });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2 * m * 0.075 + 0.3, 0.04, 0.5), M.darkSteel); base.position.set(1.6, -0.02, 0); scene.add(base);
  const lab = stage.label('', 'accent'); lab.position.set(1.6, 2.4, 0);
  stage.label('code phasors').position.set(-2.4, 1.5, 0);
  stage.label('φ₁ … φ₂ₘ').position.set(1.6, -0.35, 0.4);
  stage.floor(-1.2, 24);
  stage.frame([0, 0.4, 0], 3.3, [0.55, 0.45, 1.2]);
  return {
    update(x, res) {
      let ph = 0;
      arrows.forEach((g, k) => {
        ph += x[k];
        g.position.set(-2.4, 0, (k - n / 2) * 0.25);
        g.rotation.set(0, 0, ph);
      });
      const phi = res.aux.phi, fmax = Math.max(...phi);
      bars.forEach((b, k) => {
        const v = phi[k], h = Math.max(0.005, Math.abs(v) * 0.35);
        b.scale.y = h; b.position.set(1.6 + (k - m) * 0.075, v >= 0 ? h / 2 : -h / 2, 0);
        const top = Math.abs(v - fmax) < 1e-9;
        b.material.color.copy(top ? new THREE.Color(1, 0.45, 0.3) : colormap(Math.abs(v) / Math.max(fmax, 1e-9) * 0.85));
        b.material.emissive = new THREE.Color(top ? 0x551100 : 0x000000);
      });
      lab.element.innerHTML = `f = max φ<sub>i</sub> = ${fmax.toFixed(4)}`;
    },
    legend: `<div>|φ<sub>i</sub>| relative to max (red = active term)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>max</span></div>`,
  };
}
