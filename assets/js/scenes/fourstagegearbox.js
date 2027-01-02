import { THREE } from '../ui/stage.js';
import { makeGear, meshAngle } from './gears.js';

// Four-stage reduction inside a 127 mm square housing. In the coded model every centre distance c_k is measured from pinion 1
// at (x_p1, y_p1), so the four pinions are drawn stacked on that axis and gear k at (x_gk, y_gk). Face widths from the catalogue.
export default function (stage) {
  const { M } = stage;
  const S = 0.03; // mm → scene
  const housing = new THREE.Mesh(new THREE.BoxGeometry(127 * S, 127 * S, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a3240, roughness: 0.8 }));
  housing.position.set(63.5 * S, 63.5 * S, -0.6);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(127 * S, 127 * S, 1.6)), new THREE.LineBasicMaterial({ color: 0x56c8dc }));
  frame.position.set(63.5 * S, 63.5 * S, 0.15);
  const root = new THREE.Group(); root.add(housing, frame); root.rotation.x = -Math.PI / 2 + 0.5; root.position.set(-63.5 * S, 0, 63.5 * S * 0.5);
  stage.add(root);
  const matP = M.steel, matG = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.9, roughness: 0.3 });
  let gears = [], t = 0, cur = null, key = '';
  const lab = stage.label('', 'accent');
  stage.frame([0, 0.2, 0], 3.2, [0.3, 0.9, 1.0]);
  stage.tick((dt) => { if (!cur) return; t += dt * 0.6; let th = t; cur.forEach((st, k) => { st.p.rotation.z = th; const phi = Math.atan2(st.gy - st.py, st.gx - st.px); st.g.rotation.z = meshAngle(th, st.Np, st.Ng, phi); th = st.g.rotation.z; }); });
  return {
    update(x, res) {
      const G = res.aux, k = G.r.join(',');
      if (k !== key) {
        gears.forEach((m) => root.remove(m)); gears = []; cur = [];
        const px = [G.xp1, G.xp1, G.xp1, G.xp1], py = [G.yp1, G.yp1, G.yp1, G.yp1]; // every centre distance c_k is measured from pinion 1 in the coded model
        for (let s = 0; s < 4; s++) {
          const c = G.c[s], mod = (2 * c) / (G.Np[s] + G.Ng[s]); // module implied by the centre distance
          const p = makeGear(G.Np[s], mod * S, G.b[s] * S * 0.6, matP), g = makeGear(G.Ng[s], mod * S, G.b[s] * S * 0.6, matG);
          p.position.set(px[s] * S, py[s] * S, s * 0.35); g.position.set(G.xg[s] * S, G.yg[s] * S, s * 0.35);
          root.add(p, g); gears.push(p, g); cur.push({ p, g, Np: G.Np[s], Ng: G.Ng[s], px: px[s], py: py[s], gx: G.xg[s], gy: G.yg[s] });
        }
        key = k;
      }
      const w = (5000 * G.Np.reduce((a, b) => a * b, 1)) / G.Ng.reduce((a, b) => a * b, 1);
      lab.position.set(0, 2.6, 0);
      lab.element.innerHTML = `volume proxy f = ${res.f.toFixed(3)} · output ${w.toFixed(1)} rpm (245–255) · teeth ${G.Np.map((n, s) => `${n}/${G.Ng[s]}`).join(' · ')}`;
    },
    legend: '<div>steel: pinions · gold: gears · cyan: 127 mm housing; stages stacked along the shafts</div>',
  };
}
