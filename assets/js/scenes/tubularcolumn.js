import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Pin-ended hollow tube under axial load. The first Euler mode is drawn with an amplitude that grows as the
// axial stress approaches the critical buckling stress; colour = axial stress / yield stress.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.01, Lc = 250 * S, RX = 3; // radius exaggerated ×3 for visibility
  const tube = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }));
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), M.darkSteel); base.position.y = -0.04;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), M.darkSteel);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), M.concrete); footing.position.y = -0.23;
  const P = arrow([0, 0, 0], [0, -1, 0], 0.6, 0.018, M.load);
  stage.add(tube, base, cap, footing, P);
  const lab = stage.label('', 'accent'), ld = stage.label('d'), lt = stage.label('');
  stage.label('P = 2500 kgf').position.set(0.25, Lc + 0.75, 0);
  stage.floor(-0.38, 10);
  stage.frame([0, Lc / 2 + 0.1, 0], 2.25, [1, 0.32, 1.2]);
  let cur = null, res0 = null, ph = 0, anim = true;
  function build(load) {
    const [d, t] = cur;
    const ro = ((d + t) / 2) * S * RX, ri = Math.max(1e-4, ((d - t) / 2) * S * RX);
    const ratio = res0.aux.sigma / res0.aux.sigmaCr;
    const amp = 0.02 + 0.25 * Math.min(1.2, ratio) ** 3 * load;
    // refine along the length so the buckling mode bends smoothly
    const geo = new THREE.CylinderGeometry(ro, ro, Lc, 48, 80, true);
    geo.translate(0, Lc / 2, 0);
    const inner = new THREE.CylinderGeometry(ri, ri, Lc, 48, 80, true); inner.translate(0, Lc / 2, 0);
    const merge = (a, b) => {
      const pa = a.attributes.position.array, pb = b.attributes.position.array;
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...pa, ...pb]), 3));
      const ia = [...a.index.array], ib = [...b.index.array].map((v) => v + pa.length / 3);
      for (let k = 0; k < ib.length; k += 3) [ib[k + 1], ib[k + 2]] = [ib[k + 2], ib[k + 1]];
      out.setIndex([...ia, ...ib]);
      return out;
    };
    const m = merge(geo, inner);
    const pos = m.attributes.position, col = new Float32Array(pos.count * 3);
    const c = colormap(Math.min(1, res0.aux.sigma / res0.aux.sy));
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setX(i, pos.getX(i) + amp * Math.sin((Math.PI * y) / Lc));
      col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
    }
    m.setAttribute('color', new THREE.BufferAttribute(col, 3));
    m.computeVertexNormals();
    tube.geometry.dispose(); tube.geometry = m;
    cap.position.set(0, Lc + 0.03, 0);
    P.position.set(0, Lc + 0.06, 0);
    ld.position.set(ro + 0.12 + amp, Lc * 0.5, 0);
  }
  stage.tick((dt) => { if (cur && anim) { ph += dt * 1.6; build(0.5 + 0.5 * Math.sin(ph)); } });
  return {
    update(x, res) {
      cur = x; res0 = res; build(0.5);
      lab.element.innerHTML = `σ = ${res.aux.sigma.toFixed(1)} · σ<sub>cr</sub> = ${res.aux.sigmaCr.toFixed(1)} kgf/cm²`;
      lab.position.set(0, Lc + 1.05, 0);
      lt.element.innerHTML = `t = ${x[1].toFixed(3)} cm`; lt.position.set(-0.35, Lc * 0.25, 0);
    },
    toolbar: [{ label: 'Load cycle', toggle: true, on: true, set(v) { anim = v; } }],
    legend: `<div>σ / σ<sub>y</sub> · radius ×3 · mode amplitude grows with σ/σ<sub>cr</sub></div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
