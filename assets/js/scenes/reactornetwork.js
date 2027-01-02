import { THREE, rod, colormap, CMAP_CSS } from '../ui/stage.js';

// Two continuous stirred-tank reactors in series for the consecutive reaction A → B → C.
// Tank volume ∝ residence time; liquid colour = concentration of the desired intermediate B; impellers turn.
export default function (stage) {
  const { scene, M } = stage;
  const mk = (xc) => {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xcfe0f0, metalness: 0.1, roughness: 0.05, transmission: 0.7, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.97, 1, 48), new THREE.MeshPhysicalMaterial({ color: 0x3388cc, roughness: 0.15, transmission: 0.3, transparent: true, opacity: 0.85 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.steel);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.06, 48), M.darkSteel);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 24), M.paintBlue);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 12), M.steel);
    const imp = new THREE.Group();
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.02), M.steel); b.rotation.y = (k * Math.PI) / 2; b.position.set(Math.cos((k * Math.PI) / 2) * 0.21, 0, -Math.sin((k * Math.PI) / 2) * 0.21); imp.add(b); }
    g.add(shell, liquid, bottom, lid, motor, shaft, imp);
    g.position.x = xc;
    g.traverse((o) => { if (o.isMesh && o !== shell) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g);
    return { g, shell, liquid, bottom, lid, motor, shaft, imp, lab: stage.label('') };
  };
  const R = [mk(-1.3), mk(1.3)];
  const pipeMat = new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3 });
  const pipes = [rod([0, 0, 0], [1, 0, 0], 0.06, pipeMat.clone()), rod([0, 0, 0], [1, 0, 0], 0.06, pipeMat.clone()), rod([0, 0, 0], [1, 0, 0], 0.06, pipeMat.clone())];
  pipes.forEach((p) => { p.castShadow = true; scene.add(p); });
  const lf = stage.label('feed: 1 mol/L A'), lp = stage.label('', 'accent');
  stage.floor(-1.3, 16);
  stage.frame([0, 0.2, 0], 3.2, [0.3, 0.45, 1.2]);
  stage.tick((dt) => R.forEach((r, k) => (r.imp.rotation.y += dt * (3 + k))));
  return {
    update(x) {
      const [, , x3, x4, x5, x6] = x;
      const tau = [x5, x6];
      R.forEach((r, k) => {
        const rad = 0.35 + 0.5 * Math.cbrt(tau[k] / 16); // volume ∝ residence time
        const h = rad * 1.5;
        r.shell.scale.set(rad, h, rad); r.shell.position.y = h / 2 - 0.3;
        r.liquid.scale.set(rad, h * 0.8, rad); r.liquid.position.y = h * 0.4 - 0.3;
        r.bottom.scale.set(rad, rad * 0.4, rad); r.bottom.position.y = -0.3;
        r.lid.scale.set(rad, 1, rad); r.lid.position.y = h - 0.3;
        r.motor.position.y = h - 0.3 + 0.18;
        r.shaft.scale.set(1, h * 0.75, 1); r.shaft.position.y = h - 0.3 - h * 0.375;
        r.imp.position.y = -0.1; r.imp.scale.setScalar(rad);
        const cB = k ? x4 : x3;
        r.liquid.material.color.copy(colormap(cB / 0.45));
        r.lab.element.innerHTML = `CSTR ${k + 1} · τ = ${tau[k].toFixed(3)} · [B] = ${cB.toFixed(4)}`;
        r.lab.position.set(r.g.position.x, h + 0.25, 0);
      });
      const top = (k) => R[k].shell.scale.y - 0.3 - 0.15;
      const seg = (p, a, b) => { const d = b.map((v, i) => v - a[i]); const L = Math.hypot(...d); p.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); p.scale.set(0.06, L, 0.06); p.rotation.set(0, 0, Math.atan2(-d[0], d[1])); };
      const r0 = R[0].shell.scale.x, r1 = R[1].shell.scale.x;
      seg(pipes[0], [-3.2, top(0), 0], [-1.3 - r0, top(0), 0]);
      seg(pipes[1], [-1.3 + r0, -0.1, 0], [1.3 - r1, -0.1, 0]);
      seg(pipes[2], [1.3 + r1, -0.1, 0], [3.2, -0.1, 0]);
      pipes[0].material.color.copy(colormap(0)); pipes[1].material.color.copy(colormap(x3 / 0.45)); pipes[2].material.color.copy(colormap(x4 / 0.45));
      lf.position.set(-2.7, top(0) + 0.25, 0);
      lp.element.innerHTML = `product [B] = ${x4.toFixed(5)} mol/L`; lp.position.set(2.7, 0.2, 0);
    },
    legend: `<div>concentration of B (mol/L)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>0.45</span></div>`,
  };
}
