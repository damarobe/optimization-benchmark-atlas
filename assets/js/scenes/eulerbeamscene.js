import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';
import { EULER } from '../engine/problems.js';

// Cantilever of length L with an extruded cross-section, deflected under the tip load P (shape exaggerated).
// Catalogue: 4 shapes (square, circle, I-beam, cross) × 3 hollowness levels; profile k ↔ EULER.INERTIA[k].
export function eulerBeamScene(stage, { catalogue }) {
  const { M } = stage;
  const SC = 0.3; // length unit → scene
  const beamMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd3, metalness: 0.85, roughness: 0.3 });
  const beam = new THREE.Mesh(new THREE.BufferGeometry(), beamMat);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 3), M.concrete); wall.position.set(-0.25, 0, 0);
  const P = arrow([0, 0, 0], [0, -1, 0], 1.2, 0.045, M.load);
  const sec = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xf0a640, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide }));
  stage.add(beam, wall, P, sec);
  const lab = stage.label('', 'accent'), ls = stage.label('');
  stage.floor(-2.2, 30);
  stage.frame([3.0, -0.2, 0], 3.9, [0.55, 0.35, 1.2]);
  const shapes = ['square', 'circle', 'I-beam', 'cross'], holl = ['solid', 'hollow', 'thin-walled'];
  function profile(kind, h, a) { // a: half-size, h: hollowness level 0..2
    const s = new THREE.Shape(), r = [0, 0.55, 0.8][h];
    const rect = (sh, w, t, dir = 1) => { sh.moveTo(-w, -t); if (dir > 0) { sh.lineTo(w, -t); sh.lineTo(w, t); sh.lineTo(-w, t); } else { sh.lineTo(-w, t); sh.lineTo(w, t); sh.lineTo(w, -t); } sh.closePath(); };
    if (kind === 0) { rect(s, a, a); if (r) { const p = new THREE.Path(); rect(p, a * r, a * r, -1); s.holes.push(p); } }
    else if (kind === 1) { s.absarc(0, 0, a, 0, Math.PI * 2, false); if (r) { const p = new THREE.Path(); p.absarc(0, 0, a * r, 0, Math.PI * 2, true); s.holes.push(p); } }
    else if (kind === 2) { const t = a * [0.32, 0.2, 0.12][h], w = a * [0.32, 0.2, 0.12][h]; s.moveTo(-a, -a); s.lineTo(a, -a); s.lineTo(a, -a + t); s.lineTo(w / 2, -a + t); s.lineTo(w / 2, a - t); s.lineTo(a, a - t); s.lineTo(a, a); s.lineTo(-a, a); s.lineTo(-a, a - t); s.lineTo(-w / 2, a - t); s.lineTo(-w / 2, -a + t); s.lineTo(-a, -a + t); s.closePath(); }
    else { const t = a * [0.36, 0.24, 0.14][h]; s.moveTo(-t, -a); s.lineTo(t, -a); s.lineTo(t, -t); s.lineTo(a, -t); s.lineTo(a, t); s.lineTo(t, t); s.lineTo(t, a); s.lineTo(-t, a); s.lineTo(-t, t); s.lineTo(-a, t); s.lineTo(-a, -t); s.lineTo(-t, -t); s.closePath(); }
    return s;
  }
  return {
    update([x1, x2, I], res) {
      const b = res.aux, L = b.L * SC;
      let kind = 0, h = 0;
      if (catalogue) { const k = EULER.INERTIA.reduce((bi, v, i) => (Math.abs(v - I) < Math.abs(EULER.INERTIA[bi] - I) ? i : bi), 0); kind = Math.floor(k / 3); h = k % 3; }
      else h = I > 0.3 ? 2 : I > 0.12 ? 1 : 0;
      const a = 0.22 * Math.sqrt(b.S) * [1, 1.25, 1.6][h];
      const g = new THREE.ExtrudeGeometry(profile(kind, h, a), { depth: L, bevelEnabled: false, steps: 40, curveSegments: 32 });
      g.rotateY(Math.PI / 2); // extrusion along +x
      const tip = Math.min(1.6, Number.isFinite(b.deflection) ? b.deflection / 350 : 1.6);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const s = Math.max(0, p.getX(k)) / L; p.setY(k, p.getY(k) - tip * s * s * (3 - s) / 2); }
      g.computeVertexNormals(); beam.geometry.dispose(); beam.geometry = g;
      sec.geometry.dispose(); sec.geometry = new THREE.ShapeGeometry(profile(kind, h, a), 32); sec.rotation.y = Math.PI / 2; sec.position.set(L + 0.005, -tip, 0);
      beamMat.color.copy(colormap(Math.min(1, b.deflection / (b.deflection + b.weight)))).lerp(new THREE.Color(0xc7ccd3), 0.55);
      P.position.set(L, -tip + a + 1.25, 0);
      lab.position.set(L * 0.5, 1.9, 0);
      lab.element.innerHTML = `y = ${(b.deflection + b.weight).toFixed(2)} = deflection ${b.deflection.toFixed(1)} + α·L·S ${b.weight.toFixed(1)}`;
      ls.position.set(L + 0.4, -tip - a - 0.5, 0);
      ls.element.innerHTML = catalogue ? `${shapes[kind]}, ${holl[h]} · Ĩ = ${I.toFixed(3)} · L = ${b.L.toFixed(2)}, S = ${b.S.toFixed(3)}` : `Ĩ = ${I.toFixed(3)} · L = ${b.L.toFixed(2)}, S = ${b.S.toFixed(3)}`;
    },
    legend: `<div>beam tint: deflection share of the objective</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>weight-dominated</span><span>deflection-dominated</span></div>`,
  };
}
