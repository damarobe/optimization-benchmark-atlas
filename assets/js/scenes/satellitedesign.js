import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Small Earth-observation satellite in a circular orbit. Bus volume scales with total mass, the two solar wings with
// the array area A, the orbit ring with the altitude; the spacecraft moves along it at the true orbital period (sped up).
export default function (stage) {
  const { scene, M } = stage;
  const RE = 3; // Earth radius in scene units
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x1d4f8a, roughness: 0.75, metalness: 0, emissive: 0x061630, emissiveIntensity: 0.6 });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, 96, 64), earthMat);
  const land = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.002, 192, 128), new THREE.MeshStandardMaterial({ color: 0x3f7a45, roughness: 0.9, transparent: true, opacity: 0.0 }));
  // procedural continents: displace a vertex-coloured shell with a cheap value-noise mask
  { const g = land.geometry, p = g.attributes.position, col = [];
    const n3 = (x, y, z) => Math.sin(1.7 * x + 0.3) * Math.sin(2.3 * y + 1.1) * Math.sin(1.9 * z + 2.2) + 0.5 * Math.sin(4.1 * x + 2.1 * z) * Math.sin(3.7 * y);
    for (let k = 0; k < p.count; k++) { const v = n3(p.getX(k), p.getY(k), p.getZ(k)); const t = Math.min(1, Math.max(0, (v - 0.1) / 0.16)); const c = new THREE.Color(0x1d4f8a).lerp(new THREE.Color(v > 0.55 ? 0x8a7a55 : 0x4d7f45), t); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    land.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); }
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.035, 64, 48), new THREE.MeshBasicMaterial({ color: 0x5fb7ff, transparent: true, opacity: 0.12, side: THREE.BackSide }));
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 8, 256), new THREE.MeshBasicMaterial({ color: 0x56c8dc, transparent: true, opacity: 0.7 }));
  orbit.rotation.x = Math.PI / 2 - 0.5;
  const sat = new THREE.Group();
  const bus = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 1, roughness: 0.35 })); // gold MLI
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x1b2f63, metalness: 0.6, roughness: 0.25, emissive: 0x050a20 });
  const wings = [new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 1), cellMat), new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 1), cellMat)];
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), M.darkSteel);
  sat.add(bus, ...wings, dish, lens);
  const swath = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0a640, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(earth, land, atmo, orbit, swath); stage.add(sat);
  const lab = stage.label('', 'accent'), lm = stage.label('');
  let a = 1, phase = 0, period = 6000;
  stage.frame([0, 0, 0], 5.0, [0.75, 0.95, 1.15]);
  stage.tick((dt) => {
    phase += (dt * 2 * Math.PI * 600) / period; // 600× real time
    const pos = new THREE.Vector3(Math.cos(phase) * a, 0, Math.sin(phase) * a).applyEuler(new THREE.Euler(-0.5, 0, 0));
    sat.position.copy(pos); sat.lookAt(0, 0, 0);
    earth.rotation.y += dt * 0.02; land.rotation.y = earth.rotation.y;
    const h = pos.length() - RE * 1.0;
    swath.scale.set(0.12 + h * 0.15, h, 0.12 + h * 0.15);
    swath.position.copy(pos.clone().multiplyScalar(1 - h / 2 / pos.length())); swath.lookAt(pos); swath.rotateX(Math.PI / 2);
    lab.position.copy(pos.clone().multiplyScalar(1.22)).add(new THREE.Vector3(0, 0.45, 0));
  });
  return {
    update([hkm, A, Xr, mpr], res) {
      const m = res.aux;
      a = RE * 1.12 + 0.9 * ((hkm - 300) / 500); // altitude exaggerated for legibility
      orbit.scale.set(a, a, 1);
      period = m.T;
      const s = 0.3 * Math.cbrt(Math.max(0.2, m.mt)); // bus edge ∝ ∛mass (spacecraft drawn ~10⁵× enlarged)
      bus.scale.set(s, s, s);
      const w = 0.32 * Math.sqrt(A / 0.05); // each wing carries half the array
      wings.forEach((g, k) => { g.scale.set(w * 1.6, 1, w * 0.6); g.position.set((k ? 1 : -1) * (s / 2 + w * 0.8), 0, 0); });
      dish.scale.setScalar(s * 0.45); dish.position.set(0, s * 0.55, 0);
      lens.scale.set(s * 0.18, s * 0.3, s * 0.18); lens.rotation.x = Math.PI / 2; lens.position.set(0, 0, s * 0.6);
      const util = Math.max(0, Math.min(1, 1 / Math.max(1e-6, m.EN)));
      cellMat.emissive.copy(colormap(util)).multiplyScalar(0.25);
      lab.element.innerHTML = `m<sub>t</sub> = ${m.mt.toFixed(3)} kg · period ${(m.T / 60).toFixed(1)} min`;
      lm.position.set(0, -RE - 0.6, RE * 0.6);
      lm.element.innerHTML = `lifetime ${m.Lt > 1e4 ? '> 10⁴' : m.Lt.toFixed(1)} yr · E<sub>b</sub>/N<sub>0</sub> = ${m.EN.toFixed(3)} · P<sub>T</sub> = ${m.PT.toFixed(2)} W · eclipse ${(m.ecl * 100).toFixed(0)} %`;
    },
    legend: `<div>array glow: 1 / link margin (bright = margin used up); altitude exaggerated</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>large margin</span><span>E<sub>b</sub>/N<sub>0</sub> = 1</span></div>`,
  };
}
