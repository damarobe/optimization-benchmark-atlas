import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Sailplane-like aircraft: rectangular wing of area S and aspect ratio A (span √(A S), chord √(S/A)); air streaks move
// past at the cruise speed V (scaled). The three drag shares are drawn as stacked bars beside the aircraft.
export default function (stage) {
  const { scene, M } = stage;
  const SC = 0.2;
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, metalness: 0.15, roughness: 0.3, clearcoat: 1 });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skin);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.9, 10, 24), skin); fus.rotation.x = Math.PI / 2; fus.position.z = -0.2;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.2, 0.14), skin); fin.position.set(0, 0.1, -0.68);
  const tp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.012, 0.1), skin); tp.position.set(0, 0.2, -0.7);
  const bars = [0xf0a640, 0x56c8dc, 0xd65f5f].map((c) => new THREE.Mesh(new THREE.BoxGeometry(0.16, 1, 0.16), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })));
  stage.add(wing, fus, fin, tp, ...bars);
  const N = 220, streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.006, 0.18), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.55 }), N);
  scene.add(streaks);
  const seeds = Array.from({ length: N }, () => [Math.random() * 6 - 3, Math.random() * 1.6 - 0.8, Math.random() * 6 - 3]);
  const tmp = new THREE.Object3D();
  let speed = 1;
  stage.tick((dt) => {
    seeds.forEach((s, k) => { s[2] -= dt * speed; if (s[2] < -3) s[2] += 6; tmp.position.set(s[0], s[1], s[2]); tmp.updateMatrix(); streaks.setMatrixAt(k, tmp.matrix); });
    streaks.instanceMatrix.needsUpdate = true;
  });
  const lab = { d: stage.label('', 'accent'), b: stage.label(''), parts: [stage.label(''), stage.label(''), stage.label('')] };
  stage.floor(-1.4, 20);
  stage.frame([0.5, -0.2, -0.2], 2.1, [0.55, 0.6, 1.1]);
  return {
    update([A, S, V], res) {
      const m = res.aux, b = Math.sqrt(A * S), c = Math.sqrt(S / A);
      wing.scale.set(b * SC, Math.max(0.012, 0.12 * c * SC), c * SC);
      speed = 0.6 + V / 20;
      skin.color.copy(colormap(Math.min(1, m.CL / 1.5))).lerp(new THREE.Color(0xf2f4f7), 0.6);
      const parts = [m.Dfus, m.Dwing, m.Dind], names = ['fuselage (CDA)', 'wing friction', 'induced'];
      let y = -1.3;
      parts.forEach((d, k) => { const h = d / 250; bars[k].scale.set(1, Math.max(0.001, h), 1); bars[k].position.set(1.55, y + h / 2, 0.3); lab.parts[k].position.set(2.05, y + h / 2, 0.3); lab.parts[k].element.innerHTML = `${names[k]} ${d.toFixed(1)} N`; y += h; });
      lab.d.position.set(0.3, 0.6, -0.2); lab.d.element.innerHTML = `D = ${m.D.toFixed(2)} N at V = ${V.toFixed(1)} m/s · W = ${m.W.toFixed(0)} N (wing ${m.Ww.toFixed(0)} N) · C<sub>L</sub> = ${m.CL.toFixed(3)}`;
      lab.b.position.set(b * SC * 0.5, 0.08, 0.1); lab.b.element.innerHTML = `b = ${b.toFixed(2)} m · c = ${c.toFixed(3)} m`;
    },
    legend: `<div>wing tint: lift coefficient C<sub>L</sub>; bars: drag breakdown</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.5</span></div>`,
  };
}
