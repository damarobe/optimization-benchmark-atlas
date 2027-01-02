import { THREE } from '../ui/stage.js';
import { makeGear } from './gears.js';

// Two-stage planetary train (Savsani et al.): sun N₁ meshes with planets N₂; compound planets N₃ mesh with the ring N₆;
// the second sun N₄ meshes with planets N₅ that also run in the ring. p planets per stage, modules m₁ and m₂ (mm).
// Rotation follows the actual ratios; the ring is drawn as a toothed annulus.
export default function (stage) {
  const { M } = stage;
  const S = 0.012; // mm → scene
  const mats = { sun: M.steel, planet: new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.9, roughness: 0.3 }), planet2: new THREE.MeshStandardMaterial({ color: 0x8fa8c8, metalness: 0.9, roughness: 0.3 }), carrier: M.darkSteel };
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2 + 0.35; stage.add(root);
  let parts = [], t = 0, cur = null;
  const lab = stage.label('', 'accent'), lab2 = stage.label('');
  function build(N, p, m1, m2) {
    parts.forEach((o) => root.remove(o)); parts = [];
    const [N1, N2, N3, N4, N5, N6] = N;
    const sun = makeGear(N1, m1 * S, 0.18, mats.sun), sun2 = makeGear(N4, m2 * S, 0.18, mats.sun); sun2.position.z = -0.35;
    const a1 = (m1 * (N1 + N2) * S) / 2, a2 = (m2 * (N4 + N5) * S) / 2;
    const pl = [], pl3 = [], pl5 = [];
    for (let k = 0; k < p; k++) {
      const ang = (2 * Math.PI * k) / p;
      const g2 = makeGear(N2, m1 * S, 0.18, mats.planet); g2.position.set(a1 * Math.cos(ang), a1 * Math.sin(ang), 0);
      const g3 = makeGear(N3, m2 * S, 0.18, mats.planet); g3.position.set(a1 * Math.cos(ang), a1 * Math.sin(ang), 0.24);
      const g5 = makeGear(N5, m2 * S, 0.18, mats.planet2); const b = ang + Math.PI / p; g5.position.set(a2 * Math.cos(b), a2 * Math.sin(b), -0.35);
      pl.push(g2); pl3.push(g3); pl5.push(g5);
    }
    const rr = (m2 * N6 * S) / 2, ring = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.18, 128), new THREE.MeshStandardMaterial({ color: 0x7a828c, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(rr + 0.18, rr + 0.18, 0.62, 128, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a616b, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.35 }));
    rim.rotation.x = Math.PI / 2; rim.position.z = 0; ring.position.z = 0.24;
    parts = [sun, sun2, ...pl, ...pl3, ...pl5, ring, rim];
    parts.forEach((o) => root.add(o));
    cur = { sun, sun2, pl, pl3, pl5, N, rr };
    stage.frame([0, 0, 0], rr + 1.0, [0.2, 0.9, 1.0]);
  }
  stage.tick((dt) => {
    if (!cur) return;
    t += dt * 0.4;
    const [N1, N2] = cur.N;
    cur.sun.rotation.z = t; cur.sun2.rotation.z = -t * 0.3;
    cur.pl.forEach((g, k) => { g.rotation.z = (-t * N1) / N2; cur.pl3[k].rotation.z = g.rotation.z; });
    cur.pl5.forEach((g) => { g.rotation.z = t * 0.5; });
  });
  let key = '';
  return {
    update(x, res) {
      const a = res.aux, k = a.N.join(',') + a.p + a.m1 + a.m2;
      if (k !== key) { build(a.N, a.p, a.m1, a.m2); key = k; }
      lab.position.set(0, cur.rr + 0.6, 0);
      lab.element.innerHTML = `i₁ = ${a.i1.toFixed(3)} (3.11) · i₂ = ${a.i2.toFixed(3)} (1.84) · i<sub>R</sub> = ${a.iR.toFixed(3)} (−3.11)`;
      lab2.position.set(0, -cur.rr - 0.5, 0);
      lab2.element.innerHTML = `N = ${a.N.join(', ')} · p = ${a.p} · m₁ = ${a.m1} mm, m₂ = ${a.m2} mm`;
    },
    legend: '<div>steel: suns · gold: stage-1 planets · blue: stage-2 planets · grey: ring</div>',
  };
}
