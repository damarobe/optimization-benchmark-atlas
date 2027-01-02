import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Simply supported I-beam (span 200 cm) under a vertical midspan load P = 600 kN and a lateral load Q = 50 kN.
// Deflection follows the elastic curve of a central point load; colour = |vertical bending stress| / 6 kN/cm².
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.01, Lb = 200 * S;
  const beam = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38 }));
  const supports = [0, 1].map((k) => { const s = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 3), M.darkSteel); s.position.set(k ? Lb : 0, 0, 0); return s; });
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 24), M.steel); roller.rotation.x = Math.PI / 2;
  const plinths = [0, 1].map((k) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.7), M.concrete); return p; });
  const Pv = arrow([0, 0, 0], [0, -1, 0], 0.55, 0.018, M.load), Ql = arrow([0, 0, 0], [0, 0, -1], 0.4, 0.014, M.load);
  stage.add(beam, ...supports, roller, ...plinths, Pv, Ql);
  const lab = { b: stage.label('b'), h: stage.label('h'), tw: stage.label('t<sub>w</sub>'), tf: stage.label('t<sub>f</sub>'), P: stage.label('P = 600 kN', 'accent'), Q: stage.label('Q = 50 kN', 'accent'), d: stage.label('') };
  let exag = 20;
  stage.frame([Lb / 2, 0.05, 0], 1.9, [0.5, 0.38, 1.2]);
  let floored = false;
  return {
    update([b, h, tw, tf], res) {
      const s = (v) => v * S;
      const sh = new THREE.Shape();
      const B = s(b) / 2, H = s(h) / 2, W = s(tw) / 2, F = s(tf);
      sh.moveTo(-B, -H); sh.lineTo(B, -H); sh.lineTo(B, -H + F); sh.lineTo(W, -H + F); sh.lineTo(W, H - F); sh.lineTo(B, H - F); sh.lineTo(B, H); sh.lineTo(-B, H); sh.lineTo(-B, H - F); sh.lineTo(-W, H - F); sh.lineTo(-W, -H + F); sh.lineTo(-B, -H + F); sh.lineTo(-B, -H);
      const g = new THREE.ExtrudeGeometry(sh, { depth: Lb, steps: 80, bevelEnabled: false });
      g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      const dmax = (5000 / res.aux.I) * S * exag; // midspan deflection, cm → scene, exaggerated
      for (let i = 0; i < pos.count; i++) {
        const X = pos.getX(i), xi = X / Lb, a = Math.min(xi, 1 - xi);
        const v = dmax * (3 * a - 4 * a ** 3); // central point load, normalised to 1 at midspan
        const y = pos.getY(i);
        pos.setY(i, y - v);
        const Mz = 600 * (a * 200) / 2; // kN·cm
        const sig = Math.abs((Mz * (y / S)) / res.aux.I);
        const c = colormap(sig / 6); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      beam.geometry.dispose(); beam.geometry = g;
      supports.forEach((sp, k) => (sp.position.y = -H - 0.1));
      roller.position.set(Lb, -H - 0.24, 0);
      plinths.forEach((p, k) => p.position.set(k ? Lb : 0, -H - 0.42, 0));
      if (!floored) { stage.floor(-H - 0.57, 12); floored = true; }
      Pv.position.set(Lb / 2, H - dmax + 0.02, 0); Ql.position.set(Lb / 2, -dmax, B + 0.02);
      lab.P.position.set(Lb / 2, H - dmax + 0.65, 0); lab.Q.position.set(Lb / 2 + 0.15, -dmax, B + 0.45);
      lab.b.position.set(0.02, H + 0.08, 0); lab.h.position.set(-0.1, 0, 0); lab.tw.position.set(0.05, 0, W + 0.05); lab.tf.position.set(0.05, -H + F, B + 0.05);
      lab.d.element.innerHTML = `δ<sub>mid</sub> = ${(5000 / res.aux.I).toFixed(5)} cm`; lab.d.position.set(Lb / 2, -H - dmax - 0.15, 0);
    },
    toolbar: [{ label: 'Deflection ×20', cycle: [1, 20, 100], fmt: (v) => `Deflection ×${v}`, set(v) { exag = v; } }],
    legend: `<div>|σ| / 6 kN/cm² from the vertical load</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
