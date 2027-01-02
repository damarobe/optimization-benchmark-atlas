import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Vertical section through two aquifers connected by a borehole. Layer thicknesses are illustrative; the borehole
// radius, the radius of influence (log scale), the two potentiometric heads and the flow rate follow the design.
export default function (stage) {
  const { scene, M } = stage;
  const W = 9, depth = 6;
  // cut-away: the ground is drawn behind the section plane z = 0, which passes through the borehole axis
  const layer = (y0, y1, color, rough = 0.95) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, y1 - y0, 3), new THREE.MeshStandardMaterial({ color, roughness: rough })); m.position.set(0, (y0 + y1) / 2, -1.5); return m; };
  const upper = layer(-1.4, 0, 0xb59b6a), seal = layer(-3.4, -1.4, 0x6f6458), lower = layer(-5, -3.4, 0xc9b27e), soil = layer(0, 0.3, 0x4a6b35);
  const well = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5.3, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
  well.position.y = -2.35;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.02, 1, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x56c8dc, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  const hu = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, 3.02), new THREE.MeshBasicMaterial({ color: 0x56c8dc, transparent: true, opacity: 0.85 })); hu.position.z = -1.5;
  const hl = hu.clone(); hl.material = hu.material.clone(); hl.material.color.set(0xf0a640);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 32), M.darkSteel); cap.position.y = 0.42;
  scene.add(cone, hu, hl, well); stage.add(upper, seal, lower, soil, cap);
  const N = 160, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0x7fd3ff, emissive: 0x0f4060 }), N);
  scene.add(drops);
  const seeds = Array.from({ length: N }, (_, k) => [Math.random(), Math.random() * Math.PI * 2, Math.random()]);
  const lab = { f: stage.label('', 'accent'), u: stage.label('upper aquifer T<sub>u</sub>, H<sub>u</sub>'), l: stage.label('lower aquifer T<sub>l</sub>, H<sub>l</sub>'), r: stage.label('') };
  let rw = 0.1, speed = 1, dir = 1, Q = 50;
  const tmp = new THREE.Object3D();
  stage.tick((dt) => {
    seeds.forEach((s, k) => {
      s[0] = (s[0] + dt * speed * 0.25) % 1;
      const y = dir > 0 ? -4.9 + s[0] * 4.9 : -s[0] * 4.9; // water rises from the lower aquifer if H_l > H_u
      const rr = rw * 0.7 * s[2];
      tmp.position.set(Math.cos(s[1]) * rr, y, Math.sin(s[1]) * rr); tmp.updateMatrix(); drops.setMatrixAt(k, tmp.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
  });
  stage.floor(-5.02, 30);
  stage.frame([0, -2.2, -0.5], 5.0, [0.45, 0.3, 1.2]);
  return {
    update([rwv, r, Tu, Hu, Tl, Hl, L, Kw], res) {
      rw = 0.25 + 2.2 * (rwv - 0.05); well.scale.set(rw, 1, rw); cap.scale.set(rw * 1.25, 1, rw * 1.25);
      const R = 0.6 + 3.6 * Math.log(r / 100) / Math.log(500); // log-scaled radius of influence
      cone.scale.set(R, 1.3, R); cone.position.y = -0.65;
      const y = (H) => -3.4 + ((H - 700) / 410) * 3.6; // heads 700–1110 m mapped onto the section
      hu.position.y = y(Hu); hl.position.y = y(Hl);
      Q = res.f; dir = Hu >= Hl ? -1 : 1; speed = 0.2 + Q / 120;
      drops.material.emissive.copy(colormap(Math.min(1, Q / 300))).multiplyScalar(0.5);
      lab.f.position.set(0, 1.1, 0); lab.f.element.innerHTML = `Q = ${Q.toFixed(2)} m³/yr · head difference H<sub>u</sub> − H<sub>l</sub> = ${(Hu - Hl).toFixed(0)} m`;
      lab.u.position.set(-W / 2 + 1.7, -0.7, 0.05); lab.l.position.set(-W / 2 + 1.7, -4.2, 0.05);
      lab.r.position.set(R, 0.4, 0); lab.r.element.innerHTML = `r = ${r.toFixed(0)} m`;
    },
    legend: `<div>cyan / orange planes: heads H<sub>u</sub>, H<sub>l</sub>; droplet glow: flow rate</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>≥ 300 m³/yr</span></div>`,
  };
}
