import { THREE, arrow, colormap, CMAP_CSS } from '../ui/stage.js';

// Multiple-disc clutch brake: Z friction surfaces between steel discs on a splined shaft, clamped by force F.
// Friction annuli are coloured by contact pressure; the pack spins down in the stopping time T.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.02; // mm → scene
  const pack = new THREE.Group(); pack.rotation.z = Math.PI / 2; scene.add(pack);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48), M.steel); pack.add(shaft);
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x5b6470, metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.35, depthWrite: false }));
  pack.add(housing);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), M.darkSteel); pack.add(plate);
  const discs = [];
  const P = arrow([0, 0, 0], [1, 0, 0], 0.6, 0.02, M.load); scene.add(P);
  const lab = stage.label('', 'accent'), lr = stage.label('r<sub>i</sub>, r<sub>o</sub>'), lf = stage.label('F');
  stage.floor(-2.6, 20);
  stage.frame([0, 0, 0], 3.0, [1.25, 0.45, 0.75]);
  let omega = 0, t = 0, key = '', T = 1, anim = true;
  stage.tick((dt) => {
    if (!anim) return;
    t += dt;
    const cyc = 2 + T * 0.25; // spin up, then brake over a scaled stopping time
    const ph = t % cyc;
    omega = ph < 0.6 ? 6 * (ph / 0.6) : Math.max(0, 6 * (1 - (ph - 0.6) / (cyc - 0.6)));
    pack.rotation.x += omega * dt;
  });
  return {
    update(x, res) {
      const [ri, ro, th, F, Z] = x;
      const k = x.map((v) => v.toFixed(3)).join();
      if (k !== key) {
        key = k;
        discs.forEach((d) => pack.remove(d)); discs.length = 0;
        const n = Z + 1; // steel discs bounding Z friction surfaces
        const gap = 0.5 * S * 3; // δ (exaggerated ×3)
        const tt = Math.max(th * S * 3, 0.03);
        const total = n * tt + (n - 1) * gap;
        for (let i = 0; i < n; i++) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(ro * S, ro * S, tt, 72, 1, false), i % 2 ? M.steel : M.blued);
          const hole = new THREE.Mesh(new THREE.CylinderGeometry(ri * S * 0.55, ri * S * 0.55, tt * 1.02, 48), M.darkSteel);
          ring.position.y = -total / 2 + tt / 2 + i * (tt + gap); hole.position.y = ring.position.y;
          pack.add(ring, hole); discs.push(ring, hole);
          if (i < n - 1) {
            const face = new THREE.Mesh(new THREE.RingGeometry(ri * S, ro * S, 72), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9, side: THREE.DoubleSide }));
            face.rotation.x = -Math.PI / 2; face.position.y = ring.position.y + tt / 2 + gap / 2;
            face.material.color.copy(colormap(res.aux.prz / 1)).lerp(new THREE.Color(0x8a5a3a), 0.35);
            pack.add(face); discs.push(face);
          }
        }
        shaft.scale.set(ri * S * 0.42, total + 1.6, ri * S * 0.42);
        housing.scale.set(ro * S * 1.12, total + 0.4, ro * S * 1.12);
        plate.scale.set(ro * S * 1.05, 0.06, ro * S * 1.05); plate.position.y = total / 2 + 0.06;
        discs.forEach((d) => (d.castShadow = d.receiveShadow = true));
        P.position.set(-(total / 2 + 0.1), 0, 0);
        lf.element.innerHTML = `F = ${F.toFixed(0)} N`; lf.position.set(-(total / 2 + 0.9), 0.15, 0);
        lr.position.set(0, ro * S + 0.25, 0.3);
      }
      T = res.aux.T;
      lab.element.innerHTML = `M<sub>h</sub> = ${res.aux.Mh.toFixed(1)} N·m · T<sub>stop</sub> = ${T.toFixed(2)} s · p = ${res.aux.prz.toFixed(3)} MPa`;
      lab.position.set(0, ro * S + 0.65, 0);
    },
    toolbar: [{ label: 'Brake cycle', toggle: true, on: true, set(v) { anim = v; } }],
    legend: `<div>contact pressure / 1 MPa (axial gaps ×3)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1</span></div>`,
  };
}
