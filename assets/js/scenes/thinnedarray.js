import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// 100-element linear array along x (λ/2 spacing): active elements are lit dipoles, tinted by excitation phase; inactive
// ones are dark. Above it, the array factor |AF(θ)| in dB (floor −50 dB) as a polar curve in the vertical plane, main lobe
// in gold and the sidelobe region in cyan.
export default function (stage) {
  const { scene, M } = stage;
  const n = 100, L = 5, dx = L / (n - 1);
  const els = Array.from({ length: n }, (_, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.4, metalness: 0.7 })); m.position.set(-L / 2 + k * dx, 0.11, 0); return m; });
  const boom = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, 0.03, 0.06), M.darkSteel);
  stage.add(...els, boom);
  const lineMain = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0a640 }));
  const sideMat = new THREE.LineBasicMaterial({ color: 0x56c8dc }), lineSide = new THREE.Line(new THREE.BufferGeometry(), sideMat), lineSide2 = new THREE.Line(new THREE.BufferGeometry(), sideMat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.49, 2.5, 128, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x3a4a5a, side: THREE.DoubleSide }));
  scene.add(lineMain, lineSide, lineSide2, ring);
  const lab = stage.label('', 'accent');
  stage.floor(-0.02, 16);
  stage.frame([0, 1.2, 0], 2.8, [0.2, 0.35, 1.2]);
  return {
    update(x, res) {
      els.forEach((e, k) => { const on = x[k] > 0.5; e.material.color.copy(on ? colormap(x[n + k] / (2 * Math.PI)) : new THREE.Color(0x30343a)); e.material.emissive = on ? colormap(x[n + k] / (2 * Math.PI)).multiplyScalar(0.35) : new THREE.Color(0); e.scale.y = on ? 1 : 0.4; });
      const { mag, lo, hi } = res.aux, mx = Math.max(...mag), N = mag.length, R = 2.5;
      const main = [], side = [], side2 = [];
      for (let i = 0; i < N; i++) {
        const u = -1 + (2 * i) / (N - 1), th = Math.acos(u), db = Math.max(-50, 20 * Math.log10(Math.max(1e-12, mag[i] / mx)));
        const r = (R * (db + 50)) / 50, p = new THREE.Vector3(r * Math.cos(th), 0.25 + r * Math.sin(th), 0);
        (i >= lo && i <= hi ? main : i < lo ? side : side2).push(p);
      }
      lineMain.geometry.dispose(); lineMain.geometry = new THREE.BufferGeometry().setFromPoints(main);
      lineSide.geometry.dispose(); lineSide.geometry = new THREE.BufferGeometry().setFromPoints(side);
      lineSide2.geometry.dispose(); lineSide2.geometry = new THREE.BufferGeometry().setFromPoints(side2);
      ring.position.y = 0.25;
      lab.position.set(0, 3.1, 0);
      lab.element.innerHTML = `PSLL = ${res.f.toFixed(2)} dB · ${res.aux.on} of 100 elements on`;
    },
    legend: `<div>element tint: excitation phase 0 → 2π; pattern: |AF| in dB (floor −50 dB)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>2π</span></div>`,
  };
}
