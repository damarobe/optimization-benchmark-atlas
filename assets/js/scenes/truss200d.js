import { THREE, rod, placeRod, arrow, diverging, DIVERGING_CSS } from '../ui/stage.js';
import { TRUSS200D } from '../engine/problems.js';

// BoCoDe's 200-bar plane truss: a 960 × 1800 in frame hung from two pins (drawn upright, pins at the base), with a
// 1-kip lateral load at each of the 11 left-edge joints. Member radius ∝ √A; colour = stress / 10 ksi.
export default function (stage) {
  const { scene, M } = stage;
  const T = TRUSS200D, S = 0.0018, H = 1800;
  const P = (n, u = null, k = 0) => [(T.nodes[n][0] - 480 + (u ? u[2 * n] * k : 0)) * S, (H - T.nodes[n][1] - (u ? u[2 * n + 1] * k : 0)) * S, 0];
  const mats = T.members.map(() => new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.45, envMapIntensity: 0.6 }));
  const bars = T.members.map(([i, j], e) => rod(P(i), P(j), 0.01, mats[e], 12));
  T.members.forEach(([i, j]) => scene.add(rod(P(i), P(j), 0.002, M.ghost, 6)));
  const joints = T.nodes.map((_, n) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 8), M.steel); s.position.set(...P(n)); return s; });
  const pins = [75, 76].map((n) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), M.concrete); const p = P(n); b.position.set(p[0], p[1] - 0.07, 0); return b; });
  const loads = Object.keys(T.loads).map((d) => ({ n: Math.floor(+d / 2), a: arrow([0, 0, 0], [1, 0, 0], 0.25, 0.012, M.load) }));
  stage.add(...bars, ...joints, ...pins, ...loads.map((l) => l.a));
  const lab = stage.label('', 'accent');
  let exag = 0.01, last = null;
  stage.floor(-0.13, 12);
  stage.frame([0, 1.65, 0], 2.35, [0.35, 0.2, 1.2]);
  function draw() {
    if (!last) return;
    const [A, res] = last, u = res.aux.u;
    T.members.forEach(([i, j], e) => { placeRod(bars[e], P(i, u, exag), P(j, u, exag), Math.max(0.003, Math.sqrt(A[e] / Math.PI) * S * 2.2)); mats[e].color.copy(diverging(res.aux.stress[e] / T.sigmaMax)); });
    T.nodes.forEach((_, n) => joints[n].position.set(...P(n, u, exag)));
    loads.forEach((l) => { const p = P(l.n, u, exag); l.a.position.set(p[0] - 0.3, p[1], 0); });
    lab.position.set(0, 3.45, 0);
    lab.element.innerHTML = `W = ${res.f.toFixed(1)} lb · max |σ| = ${Math.max(...res.aux.stress.map(Math.abs)).toFixed(0)} psi · half-bandwidth ${res.aux.bandwidth}`;
  }
  return {
    update(A, res) { last = [A, res]; draw(); },
    toolbar: [{ label: 'Displacement ×0.01', cycle: [0.01, 0.1, 1], fmt: (v) => `Displacement ×${v}`, set(v) { exag = v; draw(); } }],
    legend: `<div>axial stress / 10 ksi (compression ← → tension); E = 3 × 10⁴ as coded, so displacements are large</div><div class="bar" style="background:${DIVERGING_CSS}"></div><div class="ends"><span>−1</span><span>0</span><span>+1</span></div>`,
  };
}
