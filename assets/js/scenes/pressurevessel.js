import { THREE } from '../ui/stage.js';

// Cylindrical vessel with hemispherical heads, shown with a 90° cut-away revealing shell and head thickness.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.02; // inch → scene units
  const group = new THREE.Group(); group.rotation.z = -Math.PI / 2; scene.add(group);
  const outer = new THREE.Mesh(new THREE.BufferGeometry(), M.paint);
  const inner = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.5, side: THREE.BackSide }));
  const capA = new THREE.Mesh(new THREE.BufferGeometry(), M.steel), capB = new THREE.Mesh(new THREE.BufferGeometry(), M.steel);
  group.add(outer, inner, capA, capB);
  const extras = new THREE.Group(); scene.add(extras);
  const lab = { Ts: stage.label('T<sub>s</sub>'), Th: stage.label('T<sub>h</sub>'), R: stage.label('R'), L: stage.label('L'), V: stage.label('', 'accent') };
  const PHI0 = Math.PI * 0.25, PHIL = Math.PI * 1.5;
  let floorY = null, framed = false;

  function profile(R, L, Ts, Th, n = 40) {
    const out = [], inn = [];
    for (let k = 0; k <= n; k++) { const p = (k / n) * Math.PI / 2; out.push(new THREE.Vector2((R + Th) * Math.sin(p), -L / 2 - (R + Th) * Math.cos(p))); }
    out.push(new THREE.Vector2(R + Ts, -L / 2), new THREE.Vector2(R + Ts, L / 2));
    for (let k = n; k >= 0; k--) { const p = (k / n) * Math.PI / 2; out.push(new THREE.Vector2((R + Th) * Math.sin(p), L / 2 + (R + Th) * Math.cos(p))); }
    for (let k = 0; k <= n; k++) { const p = (k / n) * Math.PI / 2; inn.push(new THREE.Vector2(R * Math.sin(p), L / 2 + R * Math.cos(p))); }
    inn.push(new THREE.Vector2(R, L / 2), new THREE.Vector2(R, -L / 2));
    for (let k = n; k >= 0; k--) { const p = (k / n) * Math.PI / 2; inn.push(new THREE.Vector2(R * Math.sin(p), -L / 2 - R * Math.cos(p))); }
    return { out, inn };
  }

  function update(x, res) {
    const [Ts, Th, R, L] = x.map((v) => v * S);
    const { out, inn } = profile(R, L, Ts, Th);
    outer.geometry.dispose(); outer.geometry = new THREE.LatheGeometry(out, 128, PHI0, PHIL);
    inner.geometry.dispose(); inner.geometry = new THREE.LatheGeometry([...inn].reverse(), 128, PHI0, PHIL);
    // wall cross-section caps on the two cut planes
    const shape = new THREE.Shape([...out, ...inn]);
    [capA, capB].forEach((c, k) => {
      c.geometry.dispose();
      const g = new THREE.ShapeGeometry(shape, 1);
      const a = PHI0 + (k ? PHIL : 0);
      // Lathe maps (r, y) to (r sin φ, y, r cos φ)
      g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))));
      c.geometry = g; c.material.side = THREE.DoubleSide;
    });
    // saddles, nozzle, ground
    extras.clear();
    const H = R + Th;
    [-0.3, 0.3].forEach((f) => {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18 * H + 0.05, H * 0.9, H * 1.5), M.darkSteel);
      saddle.position.set(f * L, -H * 0.95, 0);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5 * H + 0.1, 0.12 * H, H * 1.9), M.concrete);
      base.position.set(f * L, -H * 1.45, 0);
      extras.add(saddle, base);
    });
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.12, H * 0.12, H * 0.45, 32), M.steel);
    noz.position.set(L * 0.15, H + H * 0.12, 0);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.2, H * 0.2, H * 0.05, 40), M.steel);
    flange.position.set(L * 0.15, H + H * 0.36, 0);
    extras.add(noz, flange);
    extras.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
    [outer, inner, capA, capB].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    if (floorY === null) { floorY = -H * 1.51; stage.floor(floorY, 40); }
    lab.Ts.position.set(-L * 0.25, R * 0.65, R * 0.75);
    lab.Th.position.set(L / 2 + H * 0.75, H * 0.65, 0);
    lab.R.position.set(-L * 0.05, R * 0.5, 0);
    lab.L.position.set(0, -H * 1.2, H * 0.9);
    lab.V.element.innerHTML = `V = ${(res.aux.volume / 1728).toFixed(0)} ft³ (min 750)`;
    lab.V.position.set(0, H * 1.6, 0);
    if (!framed) { stage.frame([0, -H * 0.2, 0], Math.max(L / 2 + H, 1.6 * H), [0.75, 0.5, 1.2]); framed = true; }
  }
  return { update };
}
