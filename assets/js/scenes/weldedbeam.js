import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Lap-welded cantilever bar: two fillet welds of throat h and length l join a bar (t × b) to a support plate.
export default function (stage) {
  const { scene, M } = stage;
  const L = 14;
  const root = new THREE.Group(); scene.add(root);
  let exag = 25;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.blued);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.concrete);
  const bar = new THREE.Mesh(new THREE.BufferGeometry(), M.vertex);
  const welds = [new THREE.Mesh(new THREE.BufferGeometry(), M.weld), new THREE.Mesh(new THREE.BufferGeometry(), M.weld)];
  const load = arrow([0, 0, 0], [0, -1, 0], 4, 0.12, M.load);
  stage.add(plate, footing, bar, ...welds, load);
  const lab = { h: stage.label('h'), l: stage.label('l'), t: stage.label('t'), b: stage.label('b'), P: stage.label('P = 6000 lb', 'accent') };
  stage.floor(-14, 120);
  stage.frame([12, -2, 0], 17, [0.9, 0.35, 1.25]);

  function weldGeo(h, l, top, t, b) {
    // fillet in the corner between plate face (z = -b/2) and the bar's top/bottom face
    const s = new THREE.Shape();
    const ys = top ? 1 : -1;
    s.moveTo(0, 0); s.lineTo(h, 0);
    s.quadraticCurveTo(h * 0.42, h * 0.42, 0, h); s.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 8, steps: 24 });
    // ripple the bead surface to mimic weld passes
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), r = Math.hypot(p.getX(i), p.getY(i)); if (r > 0.2 * h) { const k = 1 + 0.06 * Math.sin(zz * 9); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } }
    g.computeVertexNormals();
    // local (u along z-out, v along y) → world
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, ys, 0), new THREE.Vector3(1, 0, 0));
    g.applyMatrix4(m);
    g.translate(0, ys * t / 2, -b / 2);
    return g;
  }

  function update(x, res) {
    const [h, l, t, b] = x;
    const m = res.aux;
    const len = l + L;
    // support plate behind the bar
    plate.scale.set(l + 3, 26, 1.2); plate.position.set((l + 3) / 2 - 3, -1, -b / 2 - 0.6);
    footing.scale.set(l + 7, 2, 7); footing.position.set((l + 3) / 2 - 3, -13, -b / 2 - 0.6);
    // bar with bending deflection and stress colouring
    const nx = 80;
    const g = new THREE.BoxGeometry(len, t, b, nx, 6, 2);
    g.translate(len / 2, 0, 0);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const I = (b * t ** 3) / 12, dTip = m.delta * exag;
    for (let i = 0; i < pos.count; i++) {
      const X = pos.getX(i), Yy = pos.getY(i);
      const s = Math.max(0, X - l);
      const v = dTip * (s * s * (3 * L - s)) / (2 * L ** 3);
      pos.setY(i, Yy - v);
      const Mx = X < l ? 6000 * (L + (l - X) * 0.5) * (X / Math.max(l, 1e-9)) : 6000 * (L - s);
      const sig = Math.abs((Mx * Yy) / I);
      const c = colormap(sig / 30000); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    bar.geometry.dispose(); bar.geometry = g;
    welds.forEach((w, k) => { w.geometry.dispose(); w.geometry = weldGeo(h, l, k === 0, t, b); });
    load.position.set(len, t / 2 - dTip + 4.2, 0);
    lab.h.position.set(l * 0.5, t / 2 + h + 0.6, -b / 2);
    lab.l.position.set(l * 0.5, -t / 2 - h - 1.1, -b / 2);
    lab.t.position.set(len + 1.2, -dTip, 0);
    lab.b.position.set(len * 0.8, t / 2 - dTip * 0.55 + 0.6, b / 2 + 0.4);
    lab.P.position.set(len, t / 2 - dTip + 9, 0);
  }
  return {
    update,
    toolbar: [{ label: 'Deflection ×25', cycle: [1, 25, 100], fmt: (v) => `Deflection ×${v}`, set(v) { exag = v; } }],
    legend: `<div>|σ<sub>x</sub>| / σ<sub>max</sub></div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
