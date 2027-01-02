import { THREE, rod, placeRod, arrow, diverging, DIVERGING_CSS } from '../ui/stage.js';

// Generic planar cantilever truss: FEM displacements (exaggerated), member radius ∝ √A, colour = axial stress.
export function planarTrussScene(stage, T, { supports, loadNodes, loadLabel, frame, wallH, wallY, floorY, rScale = 2, diag = [] }) {
  const { scene, M } = stage;
  const S = 0.01; // in → scene
  const P = (n, u = null, k = 0) => [(T.nodes[n][0] + (u ? u[2 * n] * k : 0)) * S, (T.nodes[n][1] + (u ? u[2 * n + 1] * k : 0)) * S, 0];
  const mats = T.members.map(() => new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.45, envMapIntensity: 0.6 }));
  const bars = T.members.map(([i, j], e) => rod(P(i), P(j), 0.02, mats[e], 24));
  const ghosts = T.members.map(([i, j]) => rod(P(i), P(j), 0.004, M.ghost, 8));
  const joints = T.nodes.map((_, n) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 16), M.steel); s.position.set(...P(n)); return s; });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, 2.2), M.concrete); wall.position.set(-0.32, wallY, 0);
  const brackets = supports.map((n) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.3), M.blued); b.position.set(-0.05, T.nodes[n][1] * S, 0); return b; });
  const loads = loadNodes.map(() => arrow([0, 0, 0], [0, -1, 0], 0.9, 0.025, M.load));
  stage.add(...bars, ...joints, wall, ...brackets, ...loads);
  ghosts.forEach((g) => scene.add(g));
  const nlabs = T.nodes.map((_, n) => stage.label(`${n + 1}`));
  const mlabs = T.members.map((_, e) => stage.label(`${e + 1}`));
  loadNodes.forEach((n) => stage.label(loadLabel, 'accent').position.set(T.nodes[n][0] * S + 0.15, T.nodes[n][1] * S - 1.0, 0));
  let exag = 25, showNums = true;
  stage.floor(floorY, 30);
  stage.frame(...frame);
  return {
    update(A, res) {
      const u = res.aux.u;
      T.members.forEach(([i, j], e) => {
        placeRod(bars[e], P(i, u, exag), P(j, u, exag), Math.max(0.008, Math.sqrt(A[e] / Math.PI) * S * rScale));
        mats[e].color.copy(diverging(res.aux.stress[e] / T.sigmaMax));
        const a = P(i, u, exag), b = P(j, u, exag);
        const f = diag.includes(e) ? (e % 2 ? 0.3 : 0.7) : 0.5;
        mlabs[e].position.set(a[0] + (b[0] - a[0]) * f + 0.08, a[1] + (b[1] - a[1]) * f + 0.08, 0.1);
        mlabs[e].element.innerHTML = `<b>${e + 1}</b> ${res.aux.stress[e] >= 0 ? '+' : '−'}${Math.abs(res.aux.stress[e]).toFixed(1)}`;
      });
      T.nodes.forEach((_, n) => { joints[n].position.set(...P(n, u, exag)); nlabs[n].position.set(P(n, u, exag)[0], P(n, u, exag)[1] - 0.22, 0.2); });
      loadNodes.forEach((n, k) => { const p = P(n, u, exag); loads[k].position.set(p[0], p[1] - 0.07, 0); });
    },
    toolbar: [
      { label: 'Displacement ×25', cycle: [1, 10, 25, 60], fmt: (v) => `Displacement ×${v}`, set(v) { exag = v; } },
      { label: 'Labels', toggle: true, on: true, set(v) { showNums = v; [...nlabs, ...mlabs].forEach((l) => (l.visible = v)); } },
    ],
    legend: `<div>axial stress σ / allowable (compression ← → tension)</div><div class="bar" style="background:${DIVERGING_CSS}"></div><div class="ends"><span>−1</span><span>0</span><span>+1</span></div>`,
  };
}
