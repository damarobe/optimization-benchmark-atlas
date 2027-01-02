import { THREE, placeRod, colormap, CMAP_CSS } from '../ui/stage.js';

// Atomic cluster: glossy atoms coloured by per-atom pair energy, bonds drawn for r < 1.35 σ.
export default function (stage) {
  const { scene } = stage;
  const n = 13;
  const atomGeo = new THREE.SphereGeometry(0.42, 48, 24);
  const atoms = Array.from({ length: n }, () => new THREE.Mesh(atomGeo, new THREE.MeshPhysicalMaterial({ color: 0x88aacc, metalness: 0.0, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.6 })));
  const bondGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
  const bondMat = new THREE.MeshStandardMaterial({ color: 0xc9d3dd, metalness: 0.6, roughness: 0.3 });
  const bonds = Array.from({ length: 80 }, () => new THREE.Mesh(bondGeo, bondMat));
  const group = new THREE.Group(); scene.add(group);
  atoms.forEach((a) => { a.castShadow = true; group.add(a); });
  bonds.forEach((b) => { b.castShadow = true; group.add(b); });
  const lab = stage.label('', 'accent'); lab.position.set(0, 2.05, 0);
  stage.floor(-2.4, 24);
  stage.frame([0, 0, 0], 2.7, [1, 0.5, 1.2]);
  stage.controls.autoRotate = true; stage.controls.autoRotateSpeed = 0.8;
  return {
    update(x, res) {
      const c = [0, 0, 0];
      for (let k = 0; k < n; k++) for (let d = 0; d < 3; d++) c[d] += x[3 * k + d] / n;
      const p = Array.from({ length: n }, (_, k) => [x[3 * k] - c[0], x[3 * k + 1] - c[1], x[3 * k + 2] - c[2]]);
      const e = new Array(n).fill(0);
      let nb = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const r = Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]);
        const v = 4 * (r ** -12 - r ** -6); e[a] += v / 2; e[b] += v / 2;
        if (r < 1.35 && nb < bonds.length) { bonds[nb].visible = true; placeRod(bonds[nb], p[a], p[b], 0.07); nb++; }
      }
      for (let k = nb; k < bonds.length; k++) bonds[k].visible = false;
      atoms.forEach((m, k) => { m.position.set(...p[k]); m.material.color.copy(colormap((e[k] + 6) / 6)); });
      lab.element.innerHTML = `E = ${res.f.toFixed(6)} ε · ${nb} contacts`;
    },
    toolbar: [{ label: 'Spin', toggle: true, on: true, set(v) { stage.controls.autoRotate = v; } }],
    legend: `<div>per-atom energy [ε] (deep blue = strongly bound)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>−6</span><span>0</span></div>`,
  };
}
