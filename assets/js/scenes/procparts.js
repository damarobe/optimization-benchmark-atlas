import { THREE, colormap } from '../ui/stage.js';

// Shared plant equipment for the CEC 2020 process problems (batch 9): vessels, columns, exchangers and
// flow-scaled pipes with moving tracer beads. Every part is built once and only rescaled in update().

const shade = (o) => o.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));

/** Vertical process vessel (cylinder with dished heads and a coloured band); returns {g, body, band, lab, set(r, h)}. */
export function vessel(stage, pos, name = '', color = 0xd9dde2) {
  const { scene, M } = stage;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48), new THREE.MeshStandardMaterial({ color, metalness: 0.65, roughness: 0.33 }));
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.darkSteel);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.darkSteel);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.012, 1.012, 0.16, 48), new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.5 }));
  const legs = [0, 1, 2, 3].map((k) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10), M.steel); l.userData.a = (k * Math.PI) / 2 + Math.PI / 4; return l; });
  g.add(body, top, bot, band, ...legs); g.position.set(...pos); shade(g); scene.add(g);
  const lab = stage.label(name);
  const api = {
    g, body, band, lab, r: 0.5, h: 1,
    set(r, h, lift = 0.35) {
      api.r = r; api.h = h;
      body.scale.set(r, h, r); body.position.y = lift + r * 0.45 + h / 2;
      top.scale.set(r, r * 0.45, r); top.position.y = lift + r * 0.45 + h;
      bot.scale.set(r, r * 0.45, r); bot.position.y = lift + r * 0.45;
      band.scale.set(r, 1, r); band.position.y = lift + r * 0.45 + h * 0.5;
      legs.forEach((l) => { l.position.set(Math.cos(l.userData.a) * r * 0.8, (lift + r * 0.3) / 2, Math.sin(l.userData.a) * r * 0.8); l.scale.set(1, lift + r * 0.3, 1); });
      lab.position.set(pos[0], lift + r * 0.9 + h + 0.3, pos[2]);
    },
  };
  api.set(0.5, 1);
  return api;
}

/** Distillation column with trays and a reboiler/condenser pair. */
export function column(stage, pos, name = '') {
  const { scene, M } = stage;
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), new THREE.MeshStandardMaterial({ color: 0xe1e4e8, metalness: 0.7, roughness: 0.3 }));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.darkSteel);
  const trays = Array.from({ length: 9 }, () => new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 8, 40), M.darkSteel));
  trays.forEach((t) => (t.rotation.x = Math.PI / 2));
  const cond = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 24), M.steel); cond.rotation.z = Math.PI / 2;
  const reb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 24), M.copper); reb.rotation.z = Math.PI / 2;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.3, 40), M.concrete);
  g.add(shell, cap, ...trays, cond, reb, skirt); g.position.set(...pos); shade(g); scene.add(g);
  const lab = stage.label(name);
  const api = {
    g, shell, lab, r: 0.35, h: 2.5,
    set(r, h) {
      api.r = r; api.h = h;
      shell.scale.set(r, h, r); shell.position.y = 0.3 + h / 2;
      cap.scale.set(r, r * 0.6, r); cap.position.y = 0.3 + h;
      trays.forEach((t, k) => { t.scale.set(r, r, 1); t.position.y = 0.3 + (h * (k + 1)) / 10; });
      cond.position.set(r + 0.45, 0.3 + h * 0.92, 0); reb.position.set(r + 0.4, 0.55, 0);
      skirt.scale.set(r, 1, r); skirt.position.y = 0.15;
      lab.position.set(pos[0], 0.3 + h + r * 0.6 + 0.35, pos[2]);
    },
  };
  api.set(0.35, 2.5);
  return api;
}

/** Horizontal shell-and-tube exchanger; set(length) rescales the shell. */
export function exchanger(stage, pos, name = '') {
  const { scene, M } = stage;
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1, 40), new THREE.MeshStandardMaterial({ color: 0xb9c1c9, metalness: 0.85, roughness: 0.32 }));
  shell.rotation.z = Math.PI / 2;
  const heads = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.darkSteel));
  const flanges = [0, 1].map(() => { const f = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.03, 10, 40), M.steel); f.rotation.y = Math.PI / 2; return f; });
  const saddles = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.6), M.concrete));
  g.add(shell, ...heads, ...flanges, ...saddles); g.position.set(...pos); shade(g); scene.add(g);
  const lab = stage.label(name);
  const api = {
    g, lab, L: 1,
    set(L) {
      api.L = L;
      shell.scale.set(1, L, 1);
      heads[0].position.x = -L / 2; heads[0].rotation.z = Math.PI / 2; heads[1].position.x = L / 2; heads[1].rotation.z = -Math.PI / 2;
      flanges[0].position.x = -L / 2; flanges[1].position.x = L / 2;
      saddles[0].position.set(-L * 0.3, -0.5, 0); saddles[1].position.set(L * 0.3, -0.5, 0);
      lab.position.set(pos[0], pos[1] + 0.75, pos[2]);
    },
  };
  api.set(1);
  return api;
}

/** Pipe along a smooth path; set(flow, colour) rebuilds the tube with radius ∝ √(flow / ref). Beads move ∝ flow. */
export function pipe(stage, points, ref = 1, { rmin = 0.018, rmax = 0.1, label = true } = {}) {
  const { scene } = stage;
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.35 }));
  mesh.castShadow = true; scene.add(mesh);
  const beads = Array.from({ length: 5 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(s); return s; });
  const lab = label ? stage.label('') : null;
  if (lab) lab.position.copy(curve.getPoint(0.5)).add(new THREE.Vector3(0, 0.2, 0));
  const api = { curve, mesh, lab, flow: 0, t: 0, r: rmin };
  api.set = (flow, color = 0x8fa3b5, text = null) => {
    const q = Math.max(0, flow);
    const r = q > 1e-9 * ref ? rmin + (rmax - rmin) * Math.sqrt(Math.min(1.5, q / ref)) : rmin * 0.45;
    if (Math.abs(r - api.r) > 1e-4 || !mesh.geometry.attributes.position) { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, 48, r, 12); api.r = r; }
    mesh.material.color.set(color); mesh.material.opacity = q > 1e-9 * ref ? 1 : 0.25; mesh.material.transparent = q <= 1e-9 * ref;
    api.flow = q / ref;
    if (lab) { lab.element.innerHTML = text ?? ''; lab.visible = q > 1e-9 * ref; }
  };
  stage.tick((dt) => {
    api.t = (api.t + dt * 0.35 * Math.min(1.5, api.flow)) % 1;
    beads.forEach((b, k) => { b.visible = api.flow > 1e-6; b.position.copy(curve.getPoint((api.t + k / beads.length) % 1)); });
  });
  return api;
}

/** Plant unit drawn as an equipment skid; on = false greys it out (binary variable 0). */
export function skid(stage, pos, name = '', w = 1, d = 0.8) {
  const { scene, M } = stage;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), M.darkSteel); base.position.y = 0.05;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.6, d * 0.7), new THREE.MeshPhysicalMaterial({ color: 0x1f5d99, metalness: 0.15, roughness: 0.4, clearcoat: 0.7 }));
  box.position.y = 0.4;
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 16), M.steel); stack.position.set(w * 0.25, 0.95, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshStandardMaterial({ color: 0x59cc73, emissive: 0x59cc73, emissiveIntensity: 1 }));
  lamp.position.set(-w * 0.3, 0.75, d * 0.2);
  g.add(base, box, stack, lamp); g.position.set(...pos); shade(g); scene.add(g);
  const lab = stage.label(name); lab.position.set(pos[0], 1.45, pos[2]);
  const api = {
    g, box, lab,
    set(on, scale = 1) {
      g.scale.setScalar(on ? scale : 0.85);
      box.material.color.set(on ? 0x1f5d99 : 0x3a4048); box.material.transparent = !on; box.material.opacity = on ? 1 : 0.35;
      lamp.material.color.set(on ? 0x59cc73 : 0x773333); lamp.material.emissive.set(on ? 0x59cc73 : 0x220808);
    },
  };
  return api;
}

export const heat = (t) => colormap(Math.max(0, Math.min(1, t)));
export { shade };
