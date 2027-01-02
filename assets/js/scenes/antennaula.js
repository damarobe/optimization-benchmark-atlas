import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';
import { arrayFactor, ULA } from '../engine/problems.js';

// 16 half-wave dipoles over a ground plane (λ/2 spacing) and the 3-D far-field pattern |AF| in dB.
export default function (stage) {
  const { scene, M } = stage;
  const N = ULA.N, d = ULA.d;
  const board = new THREE.Mesh(new THREE.BoxGeometry(N * d + 0.6, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: 0x0f3b2c, metalness: 0.3, roughness: 0.6 }));
  board.position.y = -0.03;
  const copper = new THREE.Mesh(new THREE.BoxGeometry(N * d + 0.5, 0.012, 0.8), M.copper); copper.position.y = 0.006;
  const elems = Array.from({ length: N }, (_, k) => {
    const g = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 16), M.brass);
    arm.position.y = 0.27;
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), M.darkSteel); feed.position.y = 0.02;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 10), new THREE.MeshStandardMaterial({ color: 0xf0a640, emissive: 0xf0a640, emissiveIntensity: 1 }));
    glow.position.y = 0.55;
    g.add(arm, feed, glow);
    g.position.x = (k - (N - 1) / 2) * d;
    scene.add(g); g.traverse((o) => o.isMesh && (o.castShadow = true));
    return { g, glow, arm };
  });
  scene.add(board, copper);
  const pat = new THREE.Mesh(new THREE.SphereGeometry(1, 180, 90, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.62, roughness: 0.35, clearcoat: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  const base = pat.geometry.attributes.position.array.slice();
  pat.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(base.length), 3));
  pat.scale.setScalar(2.5); pat.position.y = 0.04;
  scene.add(pat);
  const lab = stage.label('', 'accent'); lab.position.set(0, 3.7, 0);
  stage.label('array axis x').position.set(N * d / 2 + 0.4, 0.1, 0);
  stage.floor(-0.06, 30);
  stage.frame([0, 0.9, 0], 4.0, [0.75, 0.6, 1.0]);
  return {
    update(w, res) {
      const full = [...[...w].reverse(), ...w];
      const mx = Math.max(...w, 1e-9);
      elems.forEach((e, k) => { const a = full[k] / mx; e.glow.material.emissiveIntensity = 0.15 + 1.6 * a; e.glow.scale.setScalar(0.4 + a); e.arm.scale.y = 0.4 + 0.6 * a; e.arm.position.y = 0.27 * (0.4 + 0.6 * a) + 0.02; });
      const a0 = arrayFactor(w, 0);
      const p = pat.geometry.attributes.position, c = pat.geometry.attributes.color;
      for (let i = 0; i < p.count; i++) {
        const x = base[3 * i], y = base[3 * i + 1], z = base[3 * i + 2];
        const u = x; // direction cosine along the array axis = sin(θ) from broadside
        const db = 20 * Math.log10(Math.max(arrayFactor(w, u) / a0, 1e-6));
        const r = Math.max(0.004, (db + 50) / 50);
        p.setXYZ(i, x * r, y * r, z * r);
        const col = colormap(r); c.setXYZ(i, col.r, col.g, col.b);
      }
      p.needsUpdate = true; c.needsUpdate = true; pat.geometry.computeVertexNormals();
      lab.element.innerHTML = `peak sidelobe ${res.f.toFixed(2)} dB (|u| ≥ ${ULA.uSide})`;
    },
    legend: `<div>radiated field |AF| (radius ∝ dB + 50)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>−50 dB</span><span>0 dB</span></div>`,
  };
}
