import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Tapered, swept wing (both halves) built from area, aspect ratio, sweep, taper and t/c, with a NACA 4-digit section.
// Colour = structural weight per unit area relative to the worst corner of the box.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.08; // ft → scene
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xdfe4ea, metalness: 0.55, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide });
  const halves = [new THREE.Mesh(new THREE.BufferGeometry(), skin), new THREE.Mesh(new THREE.BufferGeometry(), skin)];
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.85, 12, 32), new THREE.MeshPhysicalMaterial({ color: 0xf4f5f7, metalness: 0.2, roughness: 0.35, clearcoat: 1 }));
  fus.rotation.x = Math.PI / 2; fus.position.set(0, -0.05, -0.55);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.32), fus.material); tail.position.set(0, 0.22, -1.55);
  const htail = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.26), fus.material); htail.position.set(0, 0.02, -1.58);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.02), M.darkSteel); prop.position.set(0, -0.05, 0.6);
  const fuel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xf0a640, transparent: true, opacity: 0.25, depthWrite: false }));
  scene.add(fuel); stage.add(...halves, fus, tail, htail, prop);
  stage.tick((dt) => { prop.rotation.z += dt * 25; });
  const lab = { w: stage.label('', 'accent'), b: stage.label(''), L: stage.label('') };
  stage.floor(-0.9, 20);
  stage.frame([0, 0, -0.35], 1.75, [0.45, 0.75, 1.0]);
  const naca = (t, u) => 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
  function halfGeom(span, cr, ct, sweep, tc, side) {
    const nu = 28, nv = 12, pos = [], idx = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, c = cr + (ct - cr) * v, y = side * v * span; // spanwise station
      const xle = Math.tan(sweep) * v * span - 0.25 * c; // quarter-chord line swept by Λ
      for (let i = 0; i <= 2 * nu; i++) {
        const top = i <= nu, u = top ? 1 - i / nu : (i - nu) / nu, uu = 0.5 - 0.5 * Math.cos(Math.PI * u);
        const zt = naca(tc, uu) * c;
        pos.push(y, (top ? zt : -zt) + 0.02 * v * span, -(xle + uu * c) + 0.25 * cr);
      }
    }
    const row = 2 * nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < 2 * nu; i++) { const a = j * row + i, b = a + row; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  return {
    update([Sw, Wfw, A, Gam, q, lam, tc, Nz, Wdg, Wp], res) {
      const b = Math.sqrt(A * Sw), cr = (2 * Sw) / (b * (1 + lam)), ct = lam * cr; // full span, root and tip chords
      const half = (b / 2) * S, sweep = (Gam * Math.PI) / 180;
      halves.forEach((m, k) => { m.geometry.dispose(); m.geometry = halfGeom(half, cr * S, ct * S, sweep, tc, k ? 1 : -1); });
      fuel.scale.set(half * 1.2, tc * cr * S * 0.55, cr * S * 0.4); fuel.position.set(0, 0, 0.02 * cr * S);
      fuel.material.opacity = 0.12 + 0.25 * ((Wfw - 220) / 80);
      const wa = res.aux.structure / Sw; // lb per ft² of structure
      skin.color.copy(colormap(Math.min(1, Math.max(0, (wa - 0.8) / 1.6)))).lerp(new THREE.Color(0xe8ecf0), 0.45);
      lab.w.position.set(0, 0.75, -0.4);
      lab.w.element.innerHTML = `W<sub>wing</sub> = ${res.f.toFixed(2)} lb (structure ${res.aux.structure.toFixed(1)} + paint ${res.aux.paint.toFixed(1)}) · N<sub>z</sub>W<sub>dg</sub> = ${(Nz * Wdg).toFixed(0)} lb`;
      lab.b.position.set(half, 0.12, 0.25); lab.b.element.innerHTML = `b = ${b.toFixed(1)} ft · λ = ${lam.toFixed(2)}`;
      lab.L.position.set(-half * 0.75, 0.12, -Math.tan(sweep) * half * 0.75 - 0.35); lab.L.element.innerHTML = `Λ = ${Gam.toFixed(1)}°, t/c = ${tc.toFixed(3)}`;
    },
    legend: `<div>skin tint: structural weight per ft² of wing</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0.8 lb/ft²</span><span>2.4 lb/ft²</span></div>`,
  };
}
