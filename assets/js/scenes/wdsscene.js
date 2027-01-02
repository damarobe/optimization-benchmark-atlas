import { THREE, rod, placeRod, colormap, CMAP_CSS } from '../ui/stage.js';
import { WDS_MODELS } from '../engine/wds.js';

// Water distribution network in 3-D: junctions at their map coordinates and (exaggerated) elevations; a thin stem
// rises from each junction to its hydraulic grade (head), and the disc at the top is coloured by the pressure margin
// over the minimum (dark red where a limit is violated). Pipe radius ∝ diameter, pipe colour = flow velocity, and
// tracer beads move with the flow. Reservoirs are drawn as tanks at their fixed head.
export function wdsScene(stage, key, { vRef = 2, marginRef = 30, vUnit = 'm/s' } = {}) {
  const { scene, M } = stage, m = WDS_MODELS[key], net = m.net, spec = m.spec;
  const N = net.nodes.length, xs = net.nodes.map((n) => n[5]), ys = net.nodes.map((n) => n[6]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), span = Math.max(x1 - x0, y1 - y0) || 1, S = 9 / span;
  const zs = net.nodes.map((n) => (n[1] === 0 ? n[2] : n[4]));
  const zmin = Math.min(...zs), zmax = Math.max(...zs), Z = 2.2 / Math.max(1e-9, zmax - zmin);
  const P = (i, z) => new THREE.Vector3((xs[i] - (x0 + x1) / 2) * S, 0.15 + (z - zmin) * Z, -(ys[i] - (y0 + y1) / 2) * S);
  const J = [];
  const discs = [], stems = [];
  net.nodes.forEach((n, i) => {
    if (n[1] !== 0) {
      const t = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 40), new THREE.MeshStandardMaterial({ color: 0x5b8fc0, metalness: 0.3, roughness: 0.4 }));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 10, 40), M.darkSteel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.25;
      t.add(body, rim); t.position.copy(P(i, n[4])); stage.add(t);
      const l = stage.label(`reservoir ${n[0]} · head ${n[4].toFixed(1)}`, 'accent'); l.position.copy(P(i, n[4])).add(new THREE.Vector3(0, 0.5, 0));
      return;
    }
    J.push(i);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), M.steel); s.position.copy(P(i, n[2])); stage.add(s);
    const st = rod([0, 0, 0], [0, 1, 0], 0.012, new THREE.MeshBasicMaterial({ color: 0x9fb3c8, transparent: true, opacity: 0.55 })); scene.add(st); stems[i] = st;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x111111 })); scene.add(d); discs[i] = d;
  });
  const pipes = net.links.map((l, k) => {
    const a = P(l[2], zs[l[2]]), b = P(l[3], zs[l[3]]);
    if (l[1] === 2) { // pump
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.3), M.paint); box.position.copy(a.clone().lerp(b, 0.5)); stage.add(box);
      const lb = stage.label('pump', 'accent'); lb.position.copy(box.position).add(new THREE.Vector3(0, 0.35, 0));
      return null;
    }
    const mesh = rod([0, 0, 0], [0, 1, 0], 1, new THREE.MeshStandardMaterial({ metalness: 0.45, roughness: 0.35 }), 14); scene.add(mesh); mesh.castShadow = true;
    const bead = Array.from({ length: 2 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(s); return s; });
    return { mesh, a, b, bead, t: Math.random(), v: 0, dir: 1 };
  });
  // parallel links (duplicates): offset sideways so both are visible
  const seen = new Map();
  net.links.forEach((l, k) => { if (!pipes[k]) return; const key2 = [l[2], l[3]].sort().join('-'); const n = seen.get(key2) ?? 0; seen.set(key2, n + 1); if (n) { const off = new THREE.Vector3().subVectors(pipes[k].b, pipes[k].a).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.12 * n); pipes[k].a = pipes[k].a.clone().add(off); pipes[k].b = pipes[k].b.clone().add(off); } });
  const info = stage.label(''); info.position.set(0, 0.05, 5.4);
  let cs = 0, last = null;
  stage.tick((dt) => pipes.forEach((p) => { if (!p || !p.mesh.visible) return; p.t = (p.t + dt * 0.25 * Math.min(2, p.v / vRef + 0.05) * p.dir + 1) % 1; p.bead.forEach((b, j) => { b.visible = p.v > 1e-3; b.position.copy(p.a).lerp(p.b, (p.t + j / 2) % 1); }); }));
  stage.floor(0, 16);
  stage.frame([0, 1.1, 0], 5.6, [0.55, 0.75, 1.05]);
  function draw() {
    if (!last) return;
    const { x, res } = last, sol = res.aux.sols?.[cs];
    if (!sol) { info.element.innerHTML = 'hydraulic system singular: a junction is disconnected'; return; }
    const D = res.aux.D, open = res.aux.open;
    const dmax = Math.max(1e-9, ...net.links.map((l, k) => (l[1] === 1 && open[k] ? D[k] : 0)));
    const nJ = J.length, np = net.links.filter((l) => l[1] === 1).length;
    let off = 0; for (let c = 0; c < cs; c++) off += nJ + (spec.cases[c].maxP ? nJ : 0) + (spec.vmax ? np : 0);
    let worst = Infinity, wi = -1;
    J.forEach((i, j) => {
      const gmin = res.g[off + j], gmax = spec.cases[cs].maxP ? res.g[off + nJ + j] : -Infinity, margin = -Math.max(gmin, gmax);
      if (-gmin < worst) { worst = -gmin; wi = i; }
      const top = P(i, sol.head[i]), base = P(i, net.nodes[i][2]);
      placeRodV(stems[i], base, top);
      discs[i].position.copy(top);
      const c = margin < 0 ? new THREE.Color(0x7a0d12) : colormap(Math.min(1, margin / marginRef));
      discs[i].material.color.copy(c); discs[i].material.emissive.copy(c).multiplyScalar(0.25);
    });
    net.links.forEach((l, k) => {
      const p = pipes[k]; if (!p) return;
      p.mesh.visible = !!open[k] && D[k] > 0.01;
      if (!p.mesh.visible) return;
      const r = 0.015 + 0.075 * (D[k] / dmax);
      placeRod(p.mesh, p.a.toArray(), p.b.toArray(), r);
      p.v = sol.velocity[k]; p.dir = sol.flow[k] >= 0 ? 1 : -1;
      p.mesh.material.color.copy(colormap(Math.min(1, p.v / vRef)));
    });
    const wn = net.nodes[wi];
    info.element.innerHTML = `cost ${res.f.toFixed(6)} M · resilience ${res.aux.resilience.toFixed(4)} · tightest node ${wn ? wn[0] : '—'} (margin ${worst.toFixed(2)})${spec.cases.length > 1 ? ` · demand case ${cs + 1}` : ''}`;
  }
  const placeRodV = (mesh, a, b) => placeRod(mesh, a.toArray(), (b.distanceTo(a) < 1e-4 ? b.clone().add(new THREE.Vector3(0, 1e-4, 0)) : b).toArray(), 0.012);
  return {
    update(x, res) { last = { x, res }; draw(); },
    toolbar: spec.cases.length > 1 ? [{ label: 'Case 1', cycle: spec.cases.map((_, i) => i + 1), fmt: (v) => `Case ${v}`, set(v) { cs = v - 1; draw(); } }] : [],
    legend: `<div>pipe colour: velocity (0 – ${vRef} ${vUnit}) · disc colour: pressure margin (0 – ${marginRef}; <span style="color:#ff6f6f">dark red = violated</span>)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>low</span><span>high</span></div>`,
  };
}
