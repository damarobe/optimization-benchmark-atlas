import { THREE, rod } from '../ui/stage.js';
import { makeGear, meshAngle } from './gears.js';

// Compound train: input D drives A; A and B share a shaft; B drives output F. Ratio ω_F/ω_D = T_d T_b /(T_a T_f).
export default function (stage) {
  const { scene, M } = stage;
  const mod = 0.1, face = 0.6;
  const root = new THREE.Group(); scene.add(root);
  let gears = {}, key = '', omega = 0.9, t = 0, running = true, layout = null;
  const lab = { D: stage.label('D · input'), A: stage.label('A'), B: stage.label('B'), F: stage.label('F · output'), r: stage.label('', 'accent') };
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.25), M.blued);
  stage.add(housing);
  stage.floor(-4.2, 60);
  let framed = false;

  function rebuild([Ta, Tb, Td, Tf]) {
    root.clear();
    const mk = (n, mat) => makeGear(n, mod, face, mat);
    const gD = mk(Td, M.steel), gA = mk(Ta, M.brass), gB = mk(Tb, M.steel), gF = mk(Tf, M.brass);
    const cD = new THREE.Vector3(0, 0, 0);
    const dDA = (mod * (Td + Ta)) / 2, dBF = (mod * (Tb + Tf)) / 2;
    const cA = new THREE.Vector3(dDA, 0, 0);
    const phiBF = Math.PI / 3; // F placed at 60° from the A–B shaft to keep the train compact
    const cF = cA.clone().add(new THREE.Vector3(Math.cos(phiBF) * dBF, Math.sin(phiBF) * dBF, 0));
    gD.position.copy(cD).setZ(0); gA.position.copy(cA).setZ(0);
    gB.position.copy(cA).setZ(-face * 1.5); gF.position.copy(cF).setZ(-face * 1.5);
    root.add(gD, gA, gB, gF);
    [[cD, 0], [cA, -face * 1.5], [cF, -face * 1.5]].forEach(([c, z]) => {
      const s = rod([c.x, c.y, z - face * 1.6], [c.x, c.y, face * 1.5], 0.16, M.steel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 40), M.darkSteel);
      hub.rotation.x = Math.PI / 2; hub.position.set(c.x, c.y, z - face * 1.6);
      root.add(s, hub);
    });
    root.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    const minX = -gD.userData.ra - 0.5, maxX = Math.max(cA.x + gA.userData.ra, cF.x + gF.userData.ra) + 0.5;
    const minY = -Math.max(gD.userData.ra, gA.userData.ra, gB.userData.ra) - 0.4, maxY = Math.max(cF.y + gF.userData.ra, gA.userData.ra) + 0.4;
    housing.scale.set(maxX - minX, maxY - minY, 1); housing.position.set((minX + maxX) / 2, (minY + maxY) / 2, -face * 4.4);
    gears = { gD, gA, gB, gF }; layout = { cD, cA, cF, phiBF, T: { Ta, Tb, Td, Tf } };
    lab.D.position.set(0, gD.userData.ra + 0.35, 0.5);
    lab.A.position.set(cA.x, -gA.userData.ra - 0.35, 0.5);
    lab.B.position.set(cA.x + 0.2, -0.2, -face * 1.5);
    lab.F.position.set(cF.x, cF.y + gF.userData.ra + 0.35, -face * 1.5);
    if (!framed) { stage.frame([(minX + maxX) / 2, (minY + maxY) / 2, -face], Math.max(maxX - minX, maxY - minY) * 0.78, [0.5, 0.15, 1.2]); framed = true; }
  }
  function pose() {
    if (!layout) return;
    const { Ta, Tb, Td, Tf } = layout.T;
    const thD = omega * t;
    const thA = meshAngle(thD, Td, Ta, 0);
    const thF = meshAngle(thA, Tb, Tf, layout.phiBF);
    gears.gD.rotation.z = thD; gears.gA.rotation.z = thA; gears.gB.rotation.z = thA; gears.gF.rotation.z = thF;
  }
  stage.tick((dt) => { if (running) t += dt; pose(); });
  return {
    update(x, res) {
      const k = x.join(',');
      if (k !== key) { key = k; rebuild(x); }
      const r = res.aux.ratio;
      lab.r.element.innerHTML = `i = ${(1 / r).toFixed(4)} : 1 (target 6.931 : 1)`;
      lab.r.position.set(layout.cA.x, layout.cF.y + 1.4, 0);
    },
    toolbar: [{ label: 'Rotate', toggle: true, on: true, set(v) { running = v; } }],
    housing,
  };
}
