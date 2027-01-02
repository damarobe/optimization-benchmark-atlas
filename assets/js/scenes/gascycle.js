import { THREE, rod, colormap, CMAP_CSS } from '../ui/stage.js';

// Gas pipeline with compressor stations every x1 miles. Each station raises the pressure by the ratio x2;
// friction lowers it again along the next span (sawtooth profile, colour = relative pressure).
export default function (stage) {
  const { scene, M } = stage;
  const NS = 3; // stations shown
  const stations = Array.from({ length: NS }, () => {
    const g = new THREE.Group();
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.55), M.paintBlue); hall.position.y = 0.21;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.6), M.darkSteel); roof.position.y = 0.44;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 20), M.steel); stack.position.set(0.22, 0.7, -0.12);
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.38), M.steel); cooler.position.set(-0.12, 0.5, 0);
    g.add(hall, roof, stack, cooler); g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    scene.add(g);
    return g;
  });
  const pipe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 }));
  pipe.castShadow = true; scene.add(pipe);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 8, 120, 24), new THREE.MeshStandardMaterial({ color: 0x3b4a35, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  { const p = ground.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (Math.abs(y) > 0.6) p.setZ(i, 0.12 * Math.sin(x * 0.7) * Math.cos(y * 0.9) + 0.06 * Math.sin(x * 2.1 + y)); } ground.geometry.computeVertexNormals(); }
  ground.receiveShadow = true; scene.add(ground);
  const labs = stations.map(() => stage.label(''));
  const cost = stage.label('', 'accent');
  stage.frame([0, 0.3, 0], 6.8, [0.2, 0.75, 1.2]);
  return {
    update(x, res) {
      const [L, r, D] = x;
      const span = 1.2 + 4.2 * ((L - 20) / 30); // scene length of one station spacing
      const rad = 0.04 + 0.11 * ((D - 20) / 30);
      const total = span * NS;
      const x0 = -total / 2;
      stations.forEach((g, k) => { g.position.set(x0 + k * span, 0, -0.55); labs[k].element.innerHTML = `station ${k + 1} · ratio ${r.toFixed(3)}`; labs[k].position.set(x0 + k * span, 1.05, -0.55); });
      // pressure: after compression p = r, decays (Weymouth-type square-root profile) back to 1 at the next station
      const pts = [], N = 240;
      for (let i = 0; i <= N; i++) pts.push(new THREE.Vector3(x0 + (i / N) * total, 0.12 + rad, 0));
      const curve = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(curve, N, rad, 16);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const s = (((pos.getX(i) - x0) / span) % 1 + 1) % 1;
        const p = Math.sqrt(r * r - (r * r - 1) * s); // p² falls linearly along a span
        const c = colormap((p - 1) / Math.max(1e-6, r - 1 + 1e-9) * 0.85 + 0.1);
        col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      pipe.geometry.dispose(); pipe.geometry = g;
      const [a, b, c, d] = res.aux.parts;
      cost.element.innerHTML = `annual cost ${(res.f / 1e6).toFixed(4)} M · stations ${(a / 1e6).toFixed(2)} + pipe ${(b / 1e6).toFixed(2)} + ${((c + d) / 1e6).toFixed(2)} (spacing terms)`;
      cost.position.set(0, 2.1, 0);
    },
    legend: `<div>pressure between stations, relative to suction pressure</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>p<sub>in</sub></span><span>x₂·p<sub>in</sub></span></div>`,
  };
}
