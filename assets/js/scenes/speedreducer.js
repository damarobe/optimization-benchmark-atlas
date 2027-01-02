import { THREE, rod } from '../ui/stage.js';
import { makeGear, meshAngle } from './gears.js';

// Single-stage spur reducer: pinion on shaft 1 (d1, bearing span l1), gear on shaft 2 (d2, span l2), face width b.
export default function (stage) {
  const { scene, M } = stage;
  const RATIO = 3; // drawn ratio (the Golinski model fixes gear proportions through its coefficients)
  const root = new THREE.Group(); scene.add(root);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhysicalMaterial({ color: 0x9fb4c8, metalness: 0.2, roughness: 0.15, transmission: 0.6, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x56c8dc, transparent: true, opacity: 0.45 }));
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.darkSteel);
  scene.add(housing, edges); stage.add(base);
  const lab = { b: stage.label('b'), m: stage.label('m, z'), l1: stage.label('l<sub>1</sub>'), l2: stage.label('l<sub>2</sub>'), d1: stage.label('d<sub>1</sub>'), d2: stage.label('d<sub>2</sub>') };
  let parts = null, key = '', t = 0, running = true, framed = false;
  function rebuild([b, m, z, l1, l2, d1, d2]) {
    root.clear();
    const z2 = Math.round(z * RATIO);
    const pin = makeGear(z, m, b, M.steel), gear = makeGear(z2, m, b, M.brass);
    const a = (m * (z + z2)) / 2;
    pin.position.set(0, 0, 0); gear.position.set(a, 0, 0);
    root.add(pin, gear);
    const mkShaft = (x, d, l, len) => {
      root.add(rod([x, 0, -len / 2], [x, 0, len / 2], d / 2, M.steel, 40));
      [-l / 2, l / 2].forEach((zz) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(d * 0.72, d * 0.22, 20, 48), M.darkSteel); ring.position.set(x, 0, zz); root.add(ring);
        const race = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.95, d * 0.95, d * 0.45, 48, 1, true), M.steel); race.rotation.x = Math.PI / 2; race.position.set(x, 0, zz); root.add(race);
      });
    };
    mkShaft(0, d1, l1, l1 + 6); mkShaft(a, d2, l2, l2 + 3);
    root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const W = a + gear.userData.ra + pin.userData.ra + 2, H = 2 * gear.userData.ra + 2, D = Math.max(l1, l2) + 2;
    housing.scale.set(W, H, D); housing.position.set(a / 2 + (gear.userData.ra - pin.userData.ra) / 2, 0, 0);
    edges.scale.copy(housing.scale); edges.position.copy(housing.position);
    base.scale.set(W + 2, 1, D + 3); base.position.set(housing.position.x, -H / 2 - 0.5, 0);
    parts = { pin, gear, z, z2, a };
    lab.b.position.set(0, pin.userData.ra + 0.6, 0);
    lab.m.position.set(a * 0.45, pin.userData.ra * 0.2, b);
    lab.l1.position.set(-pin.userData.ra * 0.2, -d1 * 1.6, l1 / 2);
    lab.l2.position.set(a, -d2 * 1.5, l2 / 2);
    lab.d1.position.set(0, d1, l1 / 2 + 2.6);
    lab.d2.position.set(a, d2, l2 / 2 + 1.2);
    if (!framed) { stage.floor(-H / 2 - 1, 200); stage.frame([housing.position.x, 0, 0], Math.max(W, H) * 0.72, [0.9, 0.55, 0.75]); framed = true; }
  }
  stage.tick((dt) => {
    if (!parts) return;
    if (running) t += dt;
    parts.pin.rotation.z = t * 1.2;
    parts.gear.rotation.z = meshAngle(parts.pin.rotation.z, parts.z, parts.z2, 0);
  });
  return {
    update(x) { const k = x.map((v) => v.toFixed(3)).join(); if (k !== key) { key = k; rebuild(x); } },
    toolbar: [{ label: 'Rotate', toggle: true, on: true, set(v) { running = v; } }],
  };
}
