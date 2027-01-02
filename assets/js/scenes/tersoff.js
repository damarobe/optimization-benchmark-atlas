import { THREE, placeRod, colormap, CMAP_CSS } from '../ui/stage.js';
import { TERSOFF } from '../engine/problems.js';

// Silicon cluster under a Tersoff potential: atoms coloured by coordination number (neighbours inside the
// cut-off R); bonds drawn for every pair inside the cut-off, thinning across the smoothing shell R ± D.
export function tersoffScene(stage, variant) {
  const { scene } = stage;
  const p = TERSOFF[variant], n = 10;
  const atomGeo = new THREE.SphereGeometry(0.55, 48, 24);
  const atoms = Array.from({ length: n }, () => new THREE.Mesh(atomGeo, new THREE.MeshPhysicalMaterial({ color: 0x8899aa, metalness: 0.35, roughness: 0.25, clearcoat: 0.7, envMapIntensity: 0.7 })));
  const bondMat = new THREE.MeshStandardMaterial({ color: 0xc9d3dd, metalness: 0.6, roughness: 0.3 });
  const bonds = Array.from({ length: 45 }, () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14), bondMat));
  const group = new THREE.Group(); scene.add(group);
  atoms.forEach((a) => { a.castShadow = true; group.add(a); });
  bonds.forEach((b) => { b.castShadow = true; group.add(b); });
  const lab = stage.label('', 'accent'); lab.position.set(0, -3.0, 0);
  stage.floor(-3.2, 30);
  stage.frame([0, 0.3, 0], 4.6, [1, 0.45, 1.2]);
  stage.controls.autoRotate = true; stage.controls.autoRotateSpeed = 0.7;
  return {
    update(x, res) {
      const c = [0, 0, 0];
      for (let k = 0; k < n; k++) for (let d = 0; d < 3; d++) c[d] += x[3 * k + d] / n;
      const q = Array.from({ length: n }, (_, k) => [x[3 * k] - c[0], x[3 * k + 1] - c[1], x[3 * k + 2] - c[2]]);
      const coord = new Array(n).fill(0);
      let nb = 0, sumR = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const r = Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1], q[a][2] - q[b][2]);
        if (r < p.R + p.D && nb < bonds.length) {
          const fc = r < p.R - p.D ? 1 : 0.5 - 0.5 * Math.sin((Math.PI / 2) * (r - p.R) / p.D);
          bonds[nb].visible = true; placeRod(bonds[nb], q[a], q[b], 0.05 + 0.08 * fc); nb++;
          coord[a] += fc; coord[b] += fc; sumR += r;
        }
      }
      for (let k = nb; k < bonds.length; k++) bonds[k].visible = false;
      atoms.forEach((m, k) => { m.position.set(...q[k]); m.material.color.copy(colormap(coord[k] / 6)); });
      const mean = coord.reduce((s, v) => s + v, 0) / n;
      lab.element.innerHTML = `E = ${res.f.toFixed(5)} eV (${(res.f / n).toFixed(3)} eV/atom) · mean coordination ${mean.toFixed(2)} · ⟨r⟩ = ${nb ? (sumR / nb).toFixed(3) : '—'} Å`;
    },
    toolbar: [{ label: 'Spin', toggle: true, on: true, set(v) { stage.controls.autoRotate = v; } }],
    legend: `<div>coordination number (bulk diamond silicon: 4)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>6</span></div>`,
  };
}
