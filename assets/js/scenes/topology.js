import { THREE, CMAP_CSS, colormap, arrow } from '../ui/stage.js';

// RC33: 3 × 10 four-node plane-stress elements, left edge clamped, a downward load of 10⁴ at the bottom-right node.
// Each element is a slab whose height and colour show its density ρ (SIMP stiffness ρ³E); the wireframe shows the
// deformed mesh, displacements magnified. Node numbering follows Sigmund's 99-line code (column-wise, top to bottom).
export default function (stage) {
  const { scene, M } = stage;
  const nelx = 3, nely = 10, h = 0.32;
  const slabs = [];
  for (let ex = 0; ex < nelx; ex++) for (let ey = 0; ey < nely; ey++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(h * 0.96, 1, h * 0.96), new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.55 }));
    m.position.set((ex - nelx / 2 + 0.5) * h, 0, (ey - nely / 2 + 0.5) * h); m.castShadow = m.receiveShadow = true; scene.add(m); slabs.push(m);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, nely * h + 0.2), M.concrete); wall.position.set(-nelx * h / 2 - 0.08, 0.1, 0); scene.add(wall);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff })); scene.add(lines);
  const tip = [nelx * h / 2, 0.5, nely * h / 2];
  scene.add(arrow([tip[0], 0.36, tip[2]], [0, 0, 1], 0.7, 0.03, M.load));
  const lf = stage.label('F = 10⁴', 'accent'); lf.position.set(tip[0] + 0.15, 0.6, tip[2] + 0.5);
  const lc = stage.label('');  lc.position.set(0, 0.9, -nely * h / 2 - 0.5);
  stage.floor(-0.02, 12);
  stage.frame([0, 0.2, 0], 2.3, [1.2, 1.4, 0.45]);
  return {
    update(x, res) {
      const { U, c } = res.aux;
      slabs.forEach((m, e) => { const r = x[e]; m.scale.y = 0.03 + 0.3 * r; m.position.y = m.scale.y / 2; m.material.color.copy(colormap(r)); });
      // deformed mesh in the horizontal plane: model x → scene x, model y (down) → scene +z
      const umax = Math.max(1e-12, ...Array.from(U, Math.abs)), s = (0.25 * h) / umax;
      const node = (ix, iy) => { const n = (nely + 1) * ix + iy; return [(ix - nelx / 2) * h + s * U[2 * n], 0.36, (iy - nely / 2) * h - s * U[2 * n + 1]]; };
      const pts = [];
      for (let ix = 0; ix <= nelx; ix++) for (let iy = 0; iy <= nely; iy++) { if (ix < nelx) pts.push(...node(ix, iy), ...node(ix + 1, iy)); if (iy < nely) pts.push(...node(ix, iy), ...node(ix, iy + 1)); }
      lines.geometry.dispose(); lines.geometry = new THREE.BufferGeometry(); lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      lc.element.innerHTML = `compliance c = ${c.toPrecision(6)} · tip displacement ${Math.abs(U[U.length - 1]).toExponential(3)}`;
    },
    legend: `<div>element density ρ (slab height and colour); white: deformed mesh</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0.001</span><span>1</span></div>`,
  };
}
