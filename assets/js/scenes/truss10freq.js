import { THREE, rod, placeRod } from '../ui/stage.js';
import { TRUSS10F } from '../engine/problems.js';

// Ten-bar aluminium truss (18.288 m × 9.144 m) with a 454 kg non-structural mass at each free joint, vibrating in the
// mode selected in the toolbar (shape from the generalised eigenproblem, amplitude exaggerated). Member radius ∝ √A.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.2, T = TRUSS10F;
  const P = (n, u = null, k = 0) => [(T.nodes[n][0] + (u ? u[2 * n] * k : 0)) * S, (T.nodes[n][1] + (u ? u[2 * n + 1] * k : 0)) * S, 0];
  const bars = T.members.map(([i, j]) => rod(P(i), P(j), 0.03, M.steel, 20));
  const masses = T.nodes.map((_, n) => { const s = new THREE.Mesh(new THREE.SphereGeometry(n >= 4 ? 0.08 : 0.16, 24, 12), n >= 4 ? M.darkSteel : new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.8, roughness: 0.3 })); s.position.set(...P(n)); return s; });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 1.6), M.concrete); wall.position.set(-0.2, 0.9, 0);
  T.members.forEach(([i, j]) => scene.add(rod(P(i), P(j), 0.006, M.ghost, 6)));
  stage.add(...bars, ...masses, wall);
  const lab = stage.label('', 'accent');
  let mode = 0, t = 0, cur = null;
  stage.floor(-0.6, 20);
  stage.frame([1.8, 0.9, 0], 2.6, [0.15, 0.2, 1.2]);
  function draw() {
    if (!cur) return;
    const [A, res] = cur, u = res.aux.modes[mode], mx = Math.max(...u.map(Math.abs)) || 1, k = (0.9 / S / mx) * Math.sin(t);
    T.members.forEach(([i, j], e) => placeRod(bars[e], P(i, u, k), P(j, u, k), Math.max(0.01, Math.sqrt(A[e] / Math.PI) * S * 6)));
    T.nodes.forEach((_, n) => masses[n].position.set(...P(n, u, k)));
  }
  stage.tick((dt) => { t += dt * 3; draw(); });
  return {
    update(A, res) {
      cur = [A, res]; draw();
      const f = res.aux.freq;
      lab.position.set(1.8, 2.4, 0);
      lab.element.innerHTML = `mass ${res.f.toFixed(2)} kg · f₁ = ${f[0].toFixed(3)} Hz (≥ 7) · f₂ = ${f[1].toFixed(3)} Hz (≥ 15) · f₃ = ${f[2].toFixed(3)} Hz (≥ 20)`;
    },
    toolbar: [{ label: 'Mode 1', cycle: [1, 2, 3], fmt: (v) => `Mode ${v}`, set(v) { mode = v - 1; draw(); } }],
    legend: '<div>gold spheres: 454 kg added masses; mode shape exaggerated</div>',
  };
}
