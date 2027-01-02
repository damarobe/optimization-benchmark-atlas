import { THREE } from '../ui/stage.js';
import { landscapeScene } from './landscape.js';
import { ELD3 } from '../engine/problems.js';

// Valve-point cost surface over (P1, P2) with the slack unit closing the balance, plus three generating units.
export default function (stage, problem) {
  const base = landscapeScene(stage, problem, { i: 0, j: 1, n: 140, title: 'total fuel cost F(P₁, P₂) [$/h]' });
  const { scene, M } = stage;
  const units = ELD3.units.map((u, k) => {
    const g = new THREE.Group();
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.4), M.concrete);
    hall.position.y = 0.16;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.75, 24), M.concrete);
    stack.position.set(0.15, 0.55, -0.08);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.5, 40, 1, true), M.concrete);
    tower.position.set(-0.12, 0.25, -0.05);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), new THREE.MeshStandardMaterial({ color: 0xf0a640, emissive: 0x7a4300, emissiveIntensity: 0.6 }));
    gauge.position.set(0.32, 0, 0.16);
    g.add(hall, stack, tower, gauge);
    g.position.set(-1.8 + k * 1.8, 0, -3.1);
    g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    scene.add(g);
    const lab = stage.label(`Unit ${k + 1}`); lab.position.set(g.position.x, 1.0, g.position.z);
    return { g, gauge, lab, u };
  });
  stage.frame([0, 0.5, -0.6], 3.4, [0.9, 0.95, 1.4]);
  return {
    update(x, res) {
      base.update(x, res);
      res.aux.P.forEach((p, k) => {
        const { gauge, lab, u } = units[k];
        const h = Math.max(0.01, (p / u.pmax) * 0.8);
        gauge.scale.y = h; gauge.position.y = h / 2;
        lab.element.innerHTML = `U${k + 1}${k === 2 ? ' (slack)' : ''} · <b>${p.toFixed(1)}</b> MW`;
      });
    },
    legend: base.legend,
  };
}
