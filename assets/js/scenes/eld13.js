import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';
import { ELD13, unitCost } from '../engine/problems.js';

// A 13-unit thermal fleet: each plant's turbine hall carries an output column (height ∝ P/Pmax) and is coloured
// by its marginal position on the rippled valve-point cost curve; unit 1 is the slack unit.
export default function (stage) {
  const { scene, M } = stage;
  const U = ELD13.units;
  const plants = U.map((u, k) => {
    const g = new THREE.Group();
    const size = 0.45 + 0.5 * Math.sqrt(u.pmax / 680);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(size, 0.3, size * 0.8), M.concrete); hall.position.y = 0.15;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.5 + 0.6 * size, 16), M.concrete); stack.position.set(size * 0.35, 0.45 + 0.3 * size, -size * 0.2);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * size + 0.05, 0.16 * size + 0.08, 0.45 * size + 0.2, 32, 1, true), M.concrete); tower.position.set(-size * 0.32, 0.2 + 0.2 * size, -size * 0.15);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.4, emissiveIntensity: 0.6 }));
    col.position.set(size * 0.45, 0, size * 0.35);
    g.add(hall, stack, tower, col);
    g.position.set(((k % 7) - 3) * 1.9 + (Math.floor(k / 7) ? 0.95 : 0), 0, Math.floor(k / 7) * 2.6 - 1.3);
    g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    scene.add(g);
    const lab = stage.label(''); lab.position.set(g.position.x, 1.45 + (k % 2) * 0.28, g.position.z);
    return { g, col, lab, size };
  });
  const tot = stage.label('', 'accent'); tot.position.set(0, 2.6, -2.2);
  stage.floor(0, 24);
  stage.frame([0, 0.4, 0], 7.0, [0.25, 0.75, 1.1]);
  return {
    update(x, res) {
      res.aux.P.forEach((p, k) => {
        const u = U[k], pl = plants[k];
        const h = Math.max(0.02, (p / u.pmax) * 1.2);
        pl.col.scale.y = h; pl.col.position.y = h / 2;
        // distance to the nearest valve point (where the rectified sine is zero): 0 = at a valve point
        const ph = Math.abs(Math.sin(u.f * (u.pmin - p)));
        const c = colormap(ph); pl.col.material.color.copy(c); pl.col.material.emissive = c.clone().multiplyScalar(0.25);
        pl.lab.element.innerHTML = `${k + 1}${k === 0 ? ' (slack)' : ''} · ${p.toFixed(1)}`;
      });
      tot.element.innerHTML = `Σ P = ${res.aux.P.reduce((a, b) => a + b, 0).toFixed(1)} MW · F = $${res.f.toFixed(2)}/h`;
    },
    legend: `<div>|sin f(P<sub>min</sub> − P)|: 0 at a valve point, 1 midway between two</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>at valve point</span><span>between</span></div>`,
  };
}
