import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// PEARL spar buoy in section: solar float (diameter D_f from the array area, thickness t_f, draft h_f), spar (D_s × t_s)
// and damper plate (D_d × t_d from the mass balance). The platform floats with its draft at the water plane and bobs.
export default function (stage) {
  const { scene, M } = stage;
  const SC = 0.32, HX = 2.5; // horizontal dimensions drawn 2.5× for legibility
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.6, 96), new THREE.MeshPhysicalMaterial({ color: 0x1f6fa8, transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  water.rotation.x = -Math.PI / 2;
  const sea = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.2, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x1a5a8a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); sea.position.y = -2.1;
  const buoy = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.45, metalness: 0.1 });
  const floatM = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), yellow);
  const panel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.02, 64), new THREE.MeshStandardMaterial({ color: 0x1b2f63, metalness: 0.6, roughness: 0.25, emissive: 0x050a20 }));
  const spar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.6, roughness: 0.35 }));
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48), new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.9, roughness: 0.3 }));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, side: THREE.DoubleSide }));
  buoy.add(floatM, panel, spar, plate, dish);
  scene.add(water, sea); stage.add(buoy);
  const lab = { m: stage.label('', 'accent'), f: stage.label(''), s: stage.label(''), d: stage.label('') };
  let t = 0, amp = 0.04;
  stage.tick((dt) => { t += dt; buoy.position.y = amp * Math.sin(t * 1.1); buoy.rotation.z = 0.02 * Math.sin(t * 0.8); });
  stage.frame([0, -1.5, 0], 2.7, [0.9, 0.45, 1.2]);
  return {
    update([v, EN, hf, tf, ts, Ds, Dd], res) {
      const m = res.aux, Df = m.Df ?? 1, td = Math.max(0.02, m.td ?? 0.1);
      const H = Math.min(ts, 12) * SC; // spar length (capped for display)
      floatM.scale.set((Df / 2) * SC * HX, tf * SC, (Df / 2) * SC * HX); floatM.position.y = (tf / 2 - hf) * SC;
      panel.scale.set((Df / 2) * SC * HX * 0.98, 1, (Df / 2) * SC * HX * 0.98); panel.position.y = (tf - hf) * SC + 0.012;
      dish.scale.setScalar(0.1 * Df * SC * HX); dish.position.y = (tf - hf) * SC + 0.06; dish.rotation.x = -0.4;
      spar.scale.set((Ds / 2) * SC * HX, H, (Ds / 2) * SC * HX); spar.position.y = -hf * SC - H / 2;
      plate.scale.set((Dd / 2) * SC * HX, td * SC, (Dd / 2) * SC * HX); plate.position.y = -hf * SC - H - (td * SC) / 2;
      yellow.color.copy(colormap(Math.min(1, m.mtot / 3000))).lerp(new THREE.Color(0xf2c230), 0.5);
      amp = 0.02 + 0.05 * Math.min(1, v);
      lab.m.position.set(0, (tf - hf) * SC + 0.7, 0);
      lab.m.element.innerHTML = Number.isFinite(m.mtot) ? `m<sub>tot</sub> = ${m.mtot.toFixed(1)} kg · battery ${m.mbatt.toFixed(1)} · solar ${m.msolar.toFixed(1)} · structure ${m.mstruct.toFixed(1)} kg` : 'no consistent design (MDA did not converge)';
      lab.f.position.set((Df / 2) * SC * HX + 0.4, 0.05, 0); lab.f.element.innerHTML = `float D<sub>f</sub> = ${Df.toFixed(2)} m, A<sub>solar</sub> = ${(m.As ?? 0).toFixed(2)} m²`;
      lab.s.position.set((Ds / 2) * SC * HX + 0.3, -hf * SC - H / 2, 0); lab.s.element.innerHTML = `spar ${Ds.toFixed(3)} × ${ts.toFixed(2)} m · P<sub>move</sub> = ${(m.Pmove ?? 0).toFixed(3)} W`;
      lab.d.position.set((Dd / 2) * SC * HX + 0.3, -hf * SC - H, 0); lab.d.element.innerHTML = `damper D<sub>d</sub> = ${Dd.toFixed(3)} m, t<sub>d</sub> = ${(m.td ?? 0).toFixed(3)} m`;
    },
    legend: `<div>float tint: platform mass; water plane at the draft h<sub>f</sub>; diameters drawn 2.5×</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>≥ 3000 kg</span></div>`,
  };
}
