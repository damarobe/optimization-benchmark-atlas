import { THREE, rod, placeRod, arrow, diverging, DIVERGING_CSS } from '../ui/stage.js';

// Generic 3-D space-truss scene: FEM displacements for the selected load case (exaggerated), member radius ∝ √A,
// colour = axial stress relative to its tension or compression limit. Supports are the nodes in T.supports.
export function spaceTrussScene(stage, T, { frame, supports, limit, exag: ex0 = 60, labelY = 2.45, rScale = 2.2 }) {
  const { scene, M } = stage;
  const S = 0.01;
  // engine coordinates are (x, y, z-up); three.js is y-up
  const P = (n, u = null, k = 0) => { const [x, y, z] = T.nodes[n]; const d = u ? [u[3 * n] * k, u[3 * n + 1] * k, u[3 * n + 2] * k] : [0, 0, 0]; return [(x + d[0]) * S, (z + d[2]) * S, -(y + d[1]) * S]; };
  const mats = T.members.map(() => new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.45, envMapIntensity: 0.6 }));
  const bars = T.members.map(([i, j], e) => rod(P(i), P(j), 0.01, mats[e], 20));
  const ghosts = T.members.map(([i, j]) => rod(P(i), P(j), 0.003, M.ghost, 6));
  const joints = T.nodes.map((_, n) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 12), M.steel); s.position.set(...P(n)); return s; });
  const feet = supports.map((n) => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.28), M.concrete); const p = P(n); f.position.set(p[0], -0.06, p[2]); return f; });
  stage.add(...bars, ...joints, ...feet);
  ghosts.forEach((g) => scene.add(g));
  const loads = [];
  const lab = stage.label('', 'accent');
  let exag = ex0, lc = 0, last = null;
  stage.floor(-0.12, 10);
  stage.frame(...frame);
  function draw() {
    if (!last) return;
    const [A, res] = last;
    const sol = res.aux.cases[lc];
    T.members.forEach(([i, j], e) => {
      placeRod(bars[e], P(i, sol.u, exag), P(j, sol.u, exag), Math.max(0.004, Math.sqrt(A[e] / Math.PI) * S * rScale));
      const s = sol.stress[e], lim = limit(s, e);
      mats[e].color.copy(diverging(s / lim));
    });
    T.nodes.forEach((_, n) => joints[n].position.set(...P(n, sol.u, exag)));
    loads.forEach((l) => scene.remove(l)); loads.length = 0;
    const byNode = {};
    for (const [dof, v] of Object.entries(T.cases[lc])) { const n = Math.floor(dof / 3); (byNode[n] ||= [0, 0, 0])[dof % 3] = v; }
    for (const [n, f] of Object.entries(byNode)) {
      const dir = [f[0], f[2], -f[1]], mag = Math.hypot(...dir);
      const p = P(+n, sol.u, exag);
      const a = arrow(p, dir, 0.18 + 0.02 * mag, 0.008, M.load); scene.add(a); loads.push(a);
    }
    lab.element.innerHTML = `load case ${lc + 1} · max |u| = ${Math.max(...sol.u.map(Math.abs)).toFixed(3)} in`;
    lab.position.set(frame[0][0], labelY, frame[0][2]);
  }
  return {
    update(a, res) { last = [res.aux.A, res]; draw(); },
    toolbar: [
      { label: 'Load case 1', cycle: [1, 2], fmt: (v) => `Load case ${v}`, set(v) { lc = v - 1; draw(); } },
      { label: `Displacement ×${ex0}`, cycle: [1, 20, 60, 150], fmt: (v) => `Displacement ×${v}`, set(v) { exag = v; draw(); } },
    ],
    legend: `<div>axial stress / allowable (compression ← → tension)</div><div class="bar" style="background:${DIVERGING_CSS}"></div><div class="ends"><span>−1</span><span>0</span><span>+1</span></div>`,
  };
}
