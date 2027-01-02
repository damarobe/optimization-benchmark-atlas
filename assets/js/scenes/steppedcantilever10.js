import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Five solid rectangular segments b_i × h_i (segment 1 at the wall), tip load P; colour = bending-stress utilisation.
export default function (stage) {
  const { M } = stage;
  const S = 0.05, segL = 100 * S; // 1 cm → 0.05 scene units
  const segs = Array.from({ length: 5 }, () => new THREE.Mesh(new THREE.BufferGeometry(), M.steel.clone()));
  const wallM = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 6), M.concrete); wallM.position.set(-0.6, 0, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 2.2), M.darkSteel); plate.position.set(0.12, 0, 0);
  const P = arrow([0, 0, 0], [0, -1, 0], 2.5, 0.07, M.load);
  stage.add(...segs, wallM, plate, P);
  const labs = segs.map(() => stage.label(''));
  const pl = stage.label('P = 50 kN', 'accent'), dl = stage.label('', 'accent');
  let exag = 1;
  stage.floor(-5, 70);
  stage.frame([12.8, -0.6, 0], 13.5, [0.3, 0.32, 1.25]);
  return {
    update(x, res) {
      const { stress, defl } = res.aux; // stress[k] for segments 5..1
      const tip = defl * S * exag;
      const L = 5 * segL, w = (s) => tip * (s * s * (3 * L - s)) / (2 * L ** 3); // cubic shape, display only
      segs.forEach((m, i) => {
        const b = x[i] * S, h = x[5 + i] * S;
        const g = new THREE.BoxGeometry(segL, h, b, 16, 1, 1); g.translate(i * segL + segL / 2, 0, 0);
        const p = g.attributes.position;
        for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - w(Math.max(0, p.getX(k))));
        g.computeVertexNormals(); m.geometry.dispose(); m.geometry = g;
        const u = stress[4 - i] / 14000;
        m.material.color.copy(colormap(Math.min(1, u))).lerp(new THREE.Color(0xc4c9cf), 0.2);
        labs[i].position.set(i * segL + segL / 2, (i % 2 ? -h / 2 - 0.9 : h / 2 + 0.9) - w(i * segL + segL / 2), b / 2);
        labs[i].element.innerHTML = `${x[i].toFixed(2)} × ${x[5 + i].toFixed(1)} cm<br>σ/σ<sub>a</sub> ${(u * 100).toFixed(1)} %`;
      });
      const hT = x[9] * S;
      P.position.set(L, hT / 2 + 2.6 - w(L), 0); pl.position.set(L + 0.9, hT / 2 + 1.6 - w(L), 0);
      dl.position.set(L - 3, -hT / 2 - 2.6 - w(L), 0);
      dl.element.innerHTML = `tip deflection ${defl.toFixed(3)} cm (limit 2.7)${exag > 1 ? ` · drawn ×${exag}` : ''}`;
    },
    toolbar: [{ label: 'Deflection ×1', cycle: [1, 5, 20], fmt: (v) => `Deflection ×${v}`, set(v) { exag = v; } }],
    legend: `<div>bending stress / allowable 14 kN/cm²</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
