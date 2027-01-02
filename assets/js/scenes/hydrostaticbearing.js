import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Hydrostatic thrust bearing in section: rotating runner on a stationary pad with a central recess of radius R₀ fed with oil at
// pressure P₀; the film (thickness h, exaggerated) carries the 101 000 lb thrust. The pad is tinted by the pressure profile,
// which falls logarithmically from P₀ at R₀ to zero at R.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.22;
  const pad = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }));
  const runner = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 96), new THREE.MeshStandardMaterial({ color: 0xc7ccd3, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.45 }));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.2, 32), M.darkSteel);
  const oil = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0a640, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  const load = arrow([0, 0, 0], [0, -1, 0], 1.1, 0.05, M.load);
  scene.add(oil); stage.add(pad, runner, shaft, load);
  const lab = stage.label('', 'accent'), lf = stage.label('');
  let spin = 0;
  stage.tick((dt) => { spin += dt * 2; runner.rotation.y = spin; });
  stage.floor(-0.4, 20);
  stage.frame([0, 0.5, 0], 2.6, [0.6, 0.55, 1.1]);
  return {
    update([R, Ro], res) {
      const m = res.aux, r = R * S, r0 = Ro * S, n = 64, g = new THREE.RingGeometry(0, r, 96, n);
      const pos = g.attributes.position, col = [];
      for (let k = 0; k < pos.count; k++) { const rr = Math.hypot(pos.getX(k), pos.getY(k)) / S; const p = rr <= Ro ? 1 : Math.log(R / rr) / Math.log(R / Ro); const c = colormap(Math.max(0, Math.min(1, p))); col.push(c.r, c.g, c.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.rotateX(-Math.PI / 2);
      pad.geometry.dispose(); pad.geometry = g; pad.position.y = 0;
      const film = Math.max(0.02, m.h * 60); // film thickness exaggerated
      runner.scale.set(r, 1, r); runner.position.y = film + 0.125;
      shaft.position.y = film + 1.3;
      oil.scale.set(r, film, r); oil.position.y = film / 2;
      load.position.set(0, film + 3.0, 0);
      lab.position.set(0, film + 2.6, 0);
      lab.element.innerHTML = `power loss f = ${res.f.toFixed(1)} · W = ${m.W.toFixed(0)} lb · P₀ = ${m.Po.toFixed(0)} psi · ΔT = ${m.delT.toFixed(1)} °F`;
      lf.position.set(r + 0.3, 0.1, 0); lf.element.innerHTML = `R = ${R.toFixed(3)} in, R₀ = ${Ro.toFixed(3)} in · h = ${(m.h * 1000).toFixed(3)} mil`;
    },
    legend: `<div>pad tint: film pressure / P₀ (recess at P₀, log decay to the rim); film thickness exaggerated</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>P₀</span></div>`,
  };
}
