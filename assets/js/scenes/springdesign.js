import { THREE } from '../ui/stage.js';

// Helical compression spring with closed (inactive) end coils, animated through a load cycle.
export default function (stage) {
  const { scene, M } = stage;
  const S = 10; // inch → scene
  const spring = new THREE.Mesh(new THREE.BufferGeometry(), M.steel);
  spring.material = M.steel.clone(); spring.material.color.set(0x9fa7b0); spring.material.roughness = 0.22;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), M.darkSteel);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), M.darkSteel);
  const rodM = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), M.steel);
  stage.add(spring, top, bot, rodM);
  const lab = { d: stage.label('d'), D: stage.label('D'), N: stage.label('N'), k: stage.label('', 'accent') };
  let cur = null, animate = true, phase = 0, framed = false;

  function build(compress) {
    const [d, D, N] = cur.map((v, i) => (i < 2 ? v * S : v));
    const nTot = N + 2; // two inactive closed ends
    const pitchFree = d + 0.32 * D; // illustrative free pitch
    const pitch = pitchFree - (pitchFree - d * 1.08) * compress;
    const pts = [];
    const seg = Math.ceil(nTot * 48);
    let z = 0;
    for (let i = 0; i <= seg; i++) {
      const c = (i / seg) * nTot; // coil count
      const a = c * Math.PI * 2;
      const local = c < 1 ? d * 1.02 : c > nTot - 1 ? d * 1.02 : pitch;
      if (i) z += (local * nTot) / seg;
      pts.push(new THREE.Vector3((D / 2) * Math.cos(a), z, (D / 2) * Math.sin(a)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    spring.geometry.dispose();
    spring.geometry = new THREE.TubeGeometry(curve, seg, d / 2, 14, false);
    const H = z;
    bot.scale.set(D * 0.75, d * 1.3, D * 0.75); bot.position.y = -d * 0.65 - d / 2;
    top.scale.set(D * 0.75, d * 1.3, D * 0.75); top.position.y = H + d * 0.65 + d / 2;
    rodM.scale.set(D * 0.12, D * 0.8, D * 0.12); rodM.position.y = top.position.y + D * 0.4;
    lab.d.position.set(D / 2 + d, H * 0.5, 0);
    lab.D.position.set(0, -d * 2 - D * 0.15, D * 0.6);
    lab.N.position.set(-D * 0.9, H * 0.5, 0);
    return H;
  }
  stage.tick((dt) => { if (cur && animate) { phase += dt * 1.4; build(0.25 + 0.25 * Math.sin(phase)); } });
  return {
    update(x, res) {
      cur = x;
      const H = build(0.25);
      if (!framed) { stage.floor(-cur[0] * S * 2.2, 40); stage.frame([0, H * 0.5, 0], Math.max(H * 0.62, x[1] * S * 1.2), [1, 0.3, 1.1]); framed = true; }
      // spring rate k = G d^4 / (8 D^3 N), G = 11.5e6 psi for spring steel
      const k = (11.5e6 * x[0] ** 4) / (8 * x[1] ** 3 * x[2]);
      lab.k.element.innerHTML = `k ≈ ${k.toFixed(1)} lb/in · C = D/d = ${res.aux.index.toFixed(2)}`;
      lab.k.position.set(0, H + x[1] * S * 1.3, 0);
    },
    toolbar: [{ label: 'Load cycle', toggle: true, on: true, set(v) { animate = v; } }],
  };
}
