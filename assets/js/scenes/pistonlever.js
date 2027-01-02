import { THREE, rod, placeRod, arrow } from '../ui/stage.js';

// Piston lever: a 240 in lever pivots at O and lifts the load Q at its tip from 0° to 45°; a hydraulic cylinder of bore D
// pushes on the lever at distance X from the pivot, its base pinned at (B, −H). The lever swings continuously; the piston
// stroke is L₂ − L₁.
export default function (stage) {
  const { M } = stage;
  const S = 0.012;
  const lever = rod([0, 0, 0], [1, 0, 0], 0.06, M.steel, 24);
  const barrel = rod([0, 0, 0], [1, 0, 0], 0.1, new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.8, roughness: 0.35 }), 32);
  const piston = rod([0, 0, 0], [1, 0, 0], 0.04, M.darkSteel, 16);
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 32), M.darkSteel); pivot.rotation.x = Math.PI / 2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), M.concrete);
  const load = arrow([0, 0, 0], [0, -1, 0], 0.8, 0.04, M.load);
  stage.add(lever, barrel, piston, pivot, base, load);
  const lab = stage.label('', 'accent'), lq = stage.label('Q = 10 kip');
  let t = 0, cur = null;
  stage.floor(-1.2, 20);
  stage.frame([1.3, 0.6, 0], 2.4, [0.2, 0.25, 1.2]);
  function draw() {
    if (!cur) return;
    const [H, B, D, X] = cur, th = (Math.PI / 4) * (0.5 - 0.5 * Math.cos(t));
    const tip = [240 * Math.cos(th) * S, 240 * Math.sin(th) * S, 0], att = [X * Math.cos(th) * S, X * Math.sin(th) * S, 0], bp = [B * S, -H * S, 0];
    placeRod(lever, [0, 0, 0], tip, 0.06);
    const L1 = Math.hypot((X - B) * S, H * S), mid = [bp[0] + (att[0] - bp[0]) * (L1 * 0.9) / Math.hypot(att[0] - bp[0], att[1] - bp[1]), bp[1] + (att[1] - bp[1]) * (L1 * 0.9) / Math.hypot(att[0] - bp[0], att[1] - bp[1]), 0];
    placeRod(barrel, bp, mid, Math.max(0.03, (D / 2) * S * 2)); placeRod(piston, mid, att, Math.max(0.015, (D / 2) * S * 0.7));
    base.position.set(bp[0], bp[1] - 0.1, 0); load.position.set(tip[0], tip[1] + 0.85, 0); lq.position.set(tip[0] + 0.3, tip[1] + 0.5, 0);
  }
  stage.tick((dt) => { t += dt * 0.9; draw(); });
  return {
    update(x, res) {
      cur = x; draw();
      const m = res.aux;
      lab.position.set(1.4, 2.2, 0);
      lab.element.innerHTML = `oil volume ${res.f.toFixed(3)} in³ · stroke L₂ − L₁ = ${(m.L2 - m.L1).toFixed(3)} in · piston force ${(m.F / 1000).toFixed(2)} kip · arm ${m.R.toFixed(2)} in`;
    },
    legend: '<div>cylinder bore drawn ×2; lever swings 0–45°</div>',
  };
}
