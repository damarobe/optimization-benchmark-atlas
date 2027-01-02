import { THREE, surface, colormap, CMAP_CSS } from '../ui/stage.js';
import { evaluate } from '../engine/problems.js';

/**
 * Generic 3-D objective landscape over two chosen variables (others held at the current point).
 * Infeasible region is tinted dark red so the feasible basin reads clearly.
 */
export function landscapeScene(stage, problem, { i = 0, j = 1, n = 90, title = '', transform = (f) => f } = {}) {
  const { scene, M } = stage;
  const W = 4, H = 1.6;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.35 }));
  const veil = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.scale.set(W, H, W); veil.scale.set(W, H, W);
  mesh.castShadow = mesh.receiveShadow = true;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf0a640, emissiveIntensity: 0.9 }));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), new THREE.MeshBasicMaterial({ color: 0xf0a640 }));
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, W)), new THREE.LineBasicMaterial({ color: 0x2f4152 }));
  box.position.y = H / 2;
  scene.add(mesh, marker, stem, box);
  const v = problem.vars;
  const lx = stage.label(""), lz = stage.label(""), lf = stage.label('f(x)'), lp = stage.label('', 'accent');
  lx.element.innerHTML = v[i][0].replace(/_(\d)/, '<sub>$1</sub>'); lz.element.innerHTML = v[j][0].replace(/_(\d)/, '<sub>$1</sub>');
  lx.position.set(0, -0.08, W / 2 + 0.3); lz.position.set(W / 2 + 0.3, -0.08, 0); lf.position.set(-W / 2 - 0.1, H + 0.15, -W / 2);
  stage.floor(-0.02, 14);
  stage.frame([0, 0.55, 0], 2.7, [1, 0.85, 1.25]);
  let key = null, fr = null;
  stage.key.intensity = 1.0; stage.renderer.toneMappingExposure = 0.95;
  const toUV = (x) => [(x[i] - problem.lower[i]) / (problem.upper[i] - problem.lower[i]), (x[j] - problem.lower[j]) / (problem.upper[j] - problem.lower[j])];
  function rebuild(x) {
    const grid = [];
    let lo = Infinity, hi = -Infinity;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const y = [...x];
      y[i] = problem.lower[i] + (a / (n - 1)) * (problem.upper[i] - problem.lower[i]);
      y[j] = problem.lower[j] + (b / (n - 1)) * (problem.upper[j] - problem.lower[j]);
      const r = evaluate(problem, y);
      const f = transform(r.f);
      grid.push({ f, cv: r.cv });
      if (Number.isFinite(f)) { lo = Math.min(lo, f); hi = Math.max(hi, f); }
    }
    fr = { lo, hi };
    const at = (u, w) => grid[Math.round(w * (n - 1)) * n + Math.round(u * (n - 1))];
    const bad = new THREE.Color().setRGB(0.32, 0.04, 0.05, THREE.SRGBColorSpace);
    const geoS = surface(n, n, (u, w) => { const g = at(u, w); const t = (g.f - lo) / (hi - lo || 1); return { y: t, c: g.cv > 0 ? -1 - t : t }; }, (c) => (c < 0 ? colormap(-c - 1).lerp(bad, 0.82) : colormap(c)));
    mesh.geometry.dispose(); mesh.geometry = geoS;
  }
  return {
    update(x, res) {
      const k = x.filter((_, q) => q !== i && q !== j).map((v) => v.toPrecision(6)).join();
      if (k !== key) { key = k; rebuild(x); }
      const [u, w] = toUV(x);
      const t = (transform(res.f) - fr.lo) / (fr.hi - fr.lo || 1);
      const px = (u - 0.5) * W, pz = (w - 0.5) * W, py = Math.max(0, Math.min(1.2, t)) * H;
      marker.position.set(px, py + 0.07, pz);
      stem.scale.set(1, py + 0.07, 1); stem.position.set(px, (py + 0.07) / 2, pz);
      lp.position.set(px, py + 0.35, pz);
      lp.element.innerHTML = res.cv > 0 ? 'infeasible' : 'feasible';
    },
    legend: `<div>${title || 'objective (normalised)'} · <span style="color:#ff6f6f">dark red = infeasible</span></div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>low</span><span>high</span></div>`,
  };
}
