import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Pair of four-step cone pulleys 3 m apart (drawn closer). The driving cone has steps d₁…d₄; the driven cone has the
// matching steps d_i·N_i/N, so the same belt length fits every step. The belt runs on the step selected in the toolbar.
export default function (stage) {
  const { M } = stage;
  const S = 0.011, gap = 3.2, Nin = 350, Ns = [750, 450, 250, 150];
  const iron = new THREE.MeshStandardMaterial({ color: 0x7a828c, metalness: 0.85, roughness: 0.35 });
  const A = new THREE.Group(), B = new THREE.Group(); A.position.set(-gap / 2, 1, 0); B.position.set(gap / 2, 1, 0);
  const belt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.8 }));
  const shaftA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 16), M.darkSteel), shaftB = shaftA.clone();
  shaftA.rotation.x = shaftB.rotation.x = Math.PI / 2; A.add(shaftA); B.add(shaftB);
  stage.add(A, B, belt);
  const labs = [0, 1, 2, 3].map(() => stage.label('')), lab = stage.label('', 'accent');
  let step = 0, cur = null;
  stage.floor(-0.3, 20);
  stage.frame([0, 1, 0], 3.3, [0.3, 0.55, 1.25]);
  function drawBelt() {
    if (!cur) return;
    const { d, w, zs } = cur, r1 = (d[step] * S) / 2, r2 = (d[step] * Ns[step] / Nin * S) / 2;
    const shape = new THREE.Shape(); const pts = [];
    for (let k = 0; k <= 48; k++) { const a = Math.PI / 2 + (Math.PI * k) / 48; pts.push(new THREE.Vector2(-gap / 2 + (r1 + 0.02) * Math.cos(a), (r1 + 0.02) * Math.sin(a))); }
    for (let k = 0; k <= 48; k++) { const a = -Math.PI / 2 + (Math.PI * k) / 48; pts.push(new THREE.Vector2(gap / 2 + (r2 + 0.02) * Math.cos(a), (r2 + 0.02) * Math.sin(a))); }
    const outer = new THREE.Shape(pts); const inner = new THREE.Path(pts.map((p) => { const c = p.x < 0 ? -gap / 2 : gap / 2; const v = new THREE.Vector2(p.x - c, p.y); const L = v.length(); return new THREE.Vector2(c + v.x * (L - 0.03) / L, v.y * (L - 0.03) / L); }).reverse());
    outer.holes.push(inner);
    belt.geometry.dispose(); belt.geometry = new THREE.ExtrudeGeometry(outer, { depth: Math.max(0.02, w * S), bevelEnabled: false });
    belt.position.set(0, 1, zs[step] - (w * S) / 2);
  }
  return {
    update(x, res) {
      const d = x.slice(0, 4), w = x[4];
      [A, B].forEach((g) => { while (g.children.length > 1) g.remove(g.children[1]); });
      const zs = []; let z = -1.0;
      d.forEach((di, k) => {
        const wz = Math.max(0.05, w * S), dA = di * S, dB = (di * Ns[k]) / Nin * S;
        const ca = new THREE.Mesh(new THREE.CylinderGeometry(dA / 2, dA / 2, wz, 48), iron), cb = new THREE.Mesh(new THREE.CylinderGeometry(dB / 2, dB / 2, wz, 48), iron);
        ca.rotation.x = cb.rotation.x = Math.PI / 2; ca.position.z = cb.position.z = z + wz / 2; A.add(ca); B.add(cb);
        zs.push(z + wz / 2); z += wz + 0.02;
        const u = Math.min(1, (0.75 * 745.6998) / Math.max(1e-9, res.aux.P[k]));
        ca.material = iron.clone(); ca.material.color.copy(colormap(u)).lerp(new THREE.Color(0x7a828c), 0.4);
        labs[k].position.set(-gap / 2 - dA / 2 - 0.35, 1, zs[k]); labs[k].element.innerHTML = `d${k + 1} ${di.toFixed(1)} mm · ${(res.aux.P[k] / 745.7).toFixed(2)} hp · R ${res.aux.R[k].toFixed(2)}`;
      });
      cur = { d, w, zs }; drawBelt();
      lab.position.set(0, 2.6, 0); lab.element.innerHTML = `mass ${res.f.toFixed(3)} kg · belt length spread ${(Math.max(...res.aux.C) - Math.min(...res.aux.C)).toExponential(2)} m`;
    },
    toolbar: [{ label: 'Belt on step 1', cycle: [1, 2, 3, 4], fmt: (v) => `Belt on step ${v}`, set(v) { step = v - 1; drawBelt(); } }],
    legend: `<div>driving-step tint: 0.75 hp requirement / transmitted power</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>ample</span><span>at the limit</span></div>`,
  };
}
