import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Refinery pooling network: crudes A and B share one pool; crude C bypasses it. Pipe radius ∝ √flow,
// pipe colour = sulfur content, and tracer beads move at a speed proportional to the flow.
export default function (stage) {
  const { scene, M } = stage;
  const sulCol = (q) => colormap((q - 1) / 2);
  const P = { A: [-3, 0, -1.2], B: [-3, 0, 1.2], pool: [-0.6, 0, 0], C: [-0.6, 0, -3.2], X: [2.6, 0, -1.6], Y: [2.6, 0, 1.6] };
  const tanks = {};
  const tank = (key, r, hgt, name) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 48), new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.6, roughness: 0.35 }));
    body.position.y = hgt / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, r * 0.35, 48), M.darkSteel); roof.position.y = hgt + r * 0.17;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, hgt * 0.18, 48), new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.5 }));
    band.position.y = hgt * 0.5;
    g.add(body, roof, band); g.position.set(...P[key]);
    g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    scene.add(g);
    const lab = stage.label(name); lab.position.set(P[key][0], hgt + r + 0.25, P[key][2]);
    tanks[key] = { g, band, lab, hgt };
  };
  tank('A', 0.55, 0.9, 'Crude A · 3 % S'); tank('B', 0.55, 0.9, 'Crude B · 1 % S'); tank('C', 0.55, 0.9, 'Crude C · 2 % S');
  tank('pool', 0.7, 1.15, 'Pool'); tank('X', 0.6, 1.0, 'Product X'); tank('Y', 0.6, 1.0, 'Product Y');
  const pad = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.08, 7), M.concrete); pad.position.y = -0.04; pad.receiveShadow = true; scene.add(pad);
  const links = [['A', 'pool', 0], ['B', 'pool', 1], ['pool', 'X', 2], ['pool', 'Y', 3], ['C', 'X', 6], ['C', 'Y', 7]];
  const pipes = links.map(([a, b]) => {
    const A = new THREE.Vector3(P[a][0], 0.25, P[a][2]), B = new THREE.Vector3(P[b][0], 0.25, P[b][2]);
    const curve = new THREE.CatmullRomCurve3([A, A.clone().lerp(B, 0.5).setY(0.55), B]);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.35 }));
    mesh.castShadow = true; scene.add(mesh);
    const beads = Array.from({ length: 6 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(s); return s; });
    const lab = stage.label(''); lab.position.copy(curve.getPoint(0.5)).add(new THREE.Vector3(0, 0.25, 0));
    return { curve, mesh, beads, lab, flow: 0, t: 0 };
  });
  stage.floor(-0.09, 24);
  stage.frame([0, 0.4, 0], 4.2, [0.55, 0.75, 1.1]);
  stage.tick((dt) => pipes.forEach((p) => {
    p.t = (p.t + dt * 0.002 * p.flow) % 1;
    p.beads.forEach((b, k) => { b.visible = p.flow > 0.5; b.position.copy(p.curve.getPoint((p.t + k / p.beads.length) % 1)); });
  }));
  return {
    update(x, res) {
      const q = res.aux.q;
      const flows = [x[0], x[1], x[2], x[3], x[6], x[7]];
      const sul = [3, 1, q, q, 2, 2];
      pipes.forEach((p, k) => {
        const r = 0.025 + 0.11 * Math.sqrt(Math.max(0, flows[k]) / 300);
        p.mesh.geometry.dispose(); p.mesh.geometry = new THREE.TubeGeometry(p.curve, 40, r, 14);
        p.mesh.material.color.copy(sulCol(sul[k]));
        p.flow = flows[k];
        p.lab.element.innerHTML = `${flows[k].toFixed(1)} bbl/d`;
      });
      const sx = res.x[4] > 1e-9 ? (q * x[2] + 2 * x[6]) / x[4] : null, sy = x[8] > 1e-9 ? (q * x[3] + 2 * x[7]) / x[8] : null;
      tanks.pool.band.material.color.copy(sulCol(q)); tanks.pool.lab.element.innerHTML = `Pool · ${q.toFixed(3)} % S`;
      tanks.X.band.material.color.copy(sulCol(sx ?? 1)); tanks.X.lab.element.innerHTML = `Product X · ${x[4].toFixed(1)} bbl/d${sx !== null ? ` · ${sx.toFixed(2)} % S` : ''}`;
      tanks.Y.band.material.color.copy(sulCol(sy ?? 1)); tanks.Y.lab.element.innerHTML = `Product Y · ${x[8].toFixed(1)} bbl/d${sy !== null ? ` · ${sy.toFixed(2)} % S` : ''}`;
    },
    legend: `<div>sulfur content (pipe radius ∝ √flow)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>1 %</span><span>3 %</span></div>`,
  };
}
