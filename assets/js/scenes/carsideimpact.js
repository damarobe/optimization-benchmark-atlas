import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Side-impact load path of a passenger car: the structural members that the 11 variables size are drawn inside a
// translucent body; colour = gauge thickness. A moving deformable barrier strikes the side at height x10 and
// longitudinal position x11 (the two random-parameter variables of the original study).
export default function (stage) {
  const { scene, M } = stage;
  // side profile of a compact sedan (metres), extruded across the 1.7 m width
  const prof = [[0, 0.25], [0.15, 0.62], [0.95, 0.72], [1.45, 1.38], [2.85, 1.42], [3.45, 0.85], [4.25, 0.78], [4.35, 0.3], [4.1, 0.2], [0.2, 0.2]];
  const sh = new THREE.Shape(prof.map(([a, b]) => new THREE.Vector2(a, b)));
  const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 6 });
  bodyGeo.translate(-2.17, 0, -0.85);
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0x9fc3e6, metalness: 0.1, roughness: 0.08, transmission: 0.4, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 25), new THREE.LineBasicMaterial({ color: 0x8fd8ea, transparent: true, opacity: 0.7 }));
  scene.add(body, edges);
  const wheels = [[-1.0, 0.85], [-1.0, -0.85], [1.35, 0.85], [1.35, -0.85]].map(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 40), M.rubber); w.rotation.x = Math.PI / 2; w.position.set(x, 0.31, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.23, 24), M.steel); rim.rotation.x = Math.PI / 2; rim.position.copy(w.position);
    stage.add(w, rim); return w;
  });
  // structural members [variable index, from, to, base radius]
  const near = 0.86;
  const defs = [
    [0, [-0.35, 0.3, near], [-0.35, 1.36, near], 'B-pillar inner'],
    [1, [-0.28, 0.35, near + 0.03], [-0.28, 1.1, near + 0.03], 'B-pillar reinf.'],
    [2, [-1.9, 0.27, near], [1.9, 0.27, near], 'floor side inner'],
    [3, [-0.4, 0.24, -near], [-0.4, 0.24, near], 'cross member'],
    [3, [0.6, 0.24, -near], [0.6, 0.24, near], ''],
    [4, [-1.2, 0.55, near + 0.05], [0.5, 0.55, near + 0.05], 'door beam'],
    [5, [-1.2, 0.78, near + 0.04], [0.5, 0.78, near + 0.04], 'belt-line reinf.'],
    [6, [-0.75, 1.38, near - 0.05], [0.65, 1.4, near - 0.05], 'roof rail'],
  ];
  const mats = defs.map(() => new THREE.MeshStandardMaterial({ metalness: 0.45, roughness: 0.4 }));
  const members = defs.map(([, a, b], k) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats[k]);
    m.position.copy(A).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize());
    m.userData.L = d.length(); m.castShadow = true; scene.add(m); return m;
  });
  const lpos = [[-0.55, 1.62, 1.0], [-0.05, 1.05, 1.15], [1.7, 0.12, 1.0], [-0.4, 0.1, -1.0], null, [-1.75, 0.45, 1.05], [-1.75, 0.88, 1.05], [0.9, 1.62, 0.8]];
  const labs = defs.map(([, , , n], k) => { const l = stage.label(n); if (lpos[k]) l.position.set(...lpos[k]); else l.visible = false; return l; });
  const barrier = new THREE.Group();
  const face = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.45), new THREE.MeshStandardMaterial({ color: 0xc8a24a, metalness: 0.1, roughness: 0.7 }));
  const cart = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 1.4), new THREE.MeshPhysicalMaterial({ color: 0x1f5d99, roughness: 0.35, clearcoat: 0.8 }));
  cart.position.z = 0.92;
  barrier.add(face, cart); barrier.traverse((o) => o.isMesh && (o.castShadow = true)); scene.add(barrier);
  const bl = stage.label('moving deformable barrier', 'accent');
  stage.floor(0, 26);
  stage.frame([0, 0.7, 0], 3.1, [1.15, 0.28, -0.95]);
  let t = 0, anim = true, cur = null;
  stage.tick((dt) => {
    if (!cur) return;
    if (anim) t = (t + dt * 0.35) % 1;
    const s = t < 0.6 ? t / 0.6 : 1;
    barrier.position.set(cur[10] / 100, 0.5 + cur[9] / 1000 + 0.05, near + 0.33 + 2.2 * (1 - s));
    bl.position.set(barrier.position.x, barrier.position.y + 0.55, barrier.position.z + 0.9);
  });
  return {
    update(x) {
      cur = x;
      members.forEach((m, k) => {
        const v = defs[k][0], th = x[v];
        const r = 0.025 + 0.05 * (th - 0.5);
        m.scale.set(m.userData.L, r * 2, r * 1.4);
        mats[k].color.copy(colormap((th - 0.5) / 1.0));
        if (k < 2) mats[k].emissive = new THREE.Color(x[7] > 0.3 ? 0x2a1500 : 0x000000);
      });
      labs.forEach((l, k) => { if (defs[k][3]) l.element.innerHTML = `${defs[k][3]} · ${x[defs[k][0]].toFixed(2)} mm`; });
    },
    toolbar: [{ label: 'Impact', toggle: true, on: true, set(v) { anim = v; } }],
    legend: `<div>member gauge thickness (glow: high-strength steel)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0.5 mm</span><span>1.5 mm</span></div>`,
  };
}
