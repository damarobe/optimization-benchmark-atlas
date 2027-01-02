import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Five-segment hollow square cantilever (constant wall thickness), tip load, segment colour = share of tip deflection.
export default function (stage) {
  const { scene, M } = stage;
  const segL = 10, wall = 2 / 3;
  const segs = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), M.steel.clone()); return m; });
  const wallM = new THREE.Mesh(new THREE.BoxGeometry(3, 26, 22), M.concrete); wallM.position.set(-1.5, 0, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 12), M.darkSteel); plate.position.set(0.3, 0, 0);
  const P = arrow([0, 0, 0], [0, -1, 0], 6, 0.15, M.load);
  stage.add(...segs, wallM, plate, P);
  const labs = segs.map((_, i) => stage.label(`x<sub>${i + 1}</sub>`));
  const pl = stage.label('P', 'accent');
  let exag = 1;
  stage.floor(-13, 140);
  stage.frame([25, -1, 0], 22, [0.6, 0.45, 1.25]);
  return {
    update(x, res) {
      const terms = res.aux.terms, total = terms.reduce((a, b) => a + b, 0);
      // tip deflection proportional to Σ c_i/x_i^3 (normalised so that g = 0 ↔ 1.0 units × exaggeration)
      const tip = total * 1.0 * exag;
      const defl = (s) => tip * (s * s * (3 * 50 - s)) / (2 * 50 ** 3);
      segs.forEach((m, i) => {
        const w = x[i], t = Math.min(wall, w / 2.2);
        const sh = new THREE.Shape(); sh.moveTo(-w / 2, -w / 2); sh.lineTo(w / 2, -w / 2); sh.lineTo(w / 2, w / 2); sh.lineTo(-w / 2, w / 2); sh.lineTo(-w / 2, -w / 2);
        const hole = new THREE.Path(); const a = w / 2 - t; hole.moveTo(-a, -a); hole.lineTo(-a, a); hole.lineTo(a, a); hole.lineTo(a, -a); hole.lineTo(-a, -a); sh.holes.push(hole);
        const g = new THREE.ExtrudeGeometry(sh, { depth: segL, steps: 12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
        g.rotateY(Math.PI / 2); // extrude along +x
        g.translate(i * segL, 0, 0);
        const p = g.attributes.position;
        for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - defl(Math.max(0, p.getX(k))));
        g.computeVertexNormals();
        m.geometry.dispose(); m.geometry = g;
        m.material.color.copy(colormap(terms[i] / Math.max(total, 1e-9) / 0.6)).lerp(new THREE.Color(0xc4c9cf), 0.25);
        labs[i].position.set(i * segL + segL / 2, w / 2 + 1.4 - defl(i * segL + segL / 2), 0);
        labs[i].element.innerHTML = `x<sub>${i + 1}</sub> = ${w.toFixed(2)}`;
      });
      P.position.set(50, x[4] / 2 + 6.3 - defl(50), 0);
      pl.position.set(51.5, x[4] / 2 + 4 - defl(50), 0);
    },
    toolbar: [{ label: 'Deflection ×1', cycle: [1, 4, 10], fmt: (v) => `Deflection ×${v}`, set(v) { exag = v; } }],
    legend: `<div>segment share of tip deflection</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0 %</span><span>≥ 60 %</span></div>`,
  };
}
