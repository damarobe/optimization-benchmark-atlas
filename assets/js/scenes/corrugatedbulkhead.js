import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';

// Trapezoidal corrugated bulkhead between two tanks: flange width b, depth h, web length l, plate thickness t.
// Four corrugation pitches are shown, spanning a deck-to-deck height; colour = local plate slenderness.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.02; // in → scene
  const plate = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42, side: THREE.DoubleSide }));
  const decks = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 1), M.darkSteel));
  const fluid = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhysicalMaterial({ color: 0x2a6f9e, transparent: true, opacity: 0.28, roughness: 0.1, transmission: 0.4, depthWrite: false }));
  stage.add(plate, ...decks); scene.add(fluid);
  const lab = { b: stage.label('b'), h: stage.label('h'), l: stage.label('l'), t: stage.label(''), f: stage.label('', 'accent') };
  const Hs = 6; // panel height in scene units
  stage.floor(-0.1, 30);
  let framed = false;
  return {
    update([b, h, l, t], res) {
      const B = b * S, Hh = h * S, L = l * S, S2 = res.aux.S * S;
      const pitch = 2 * (B + S2);
      const nP = 4;
      // trapezoidal profile in the x–z plane (x along the bulkhead, z through its depth)
      const pts = [];
      for (let k = 0; k < nP; k++) {
        const x0 = k * pitch;
        pts.push([x0, 0], [x0 + B, 0], [x0 + B + S2, Hh], [x0 + 2 * B + S2, Hh], [x0 + pitch, 0]);
      }
      const shape = new THREE.Shape();
      const T = Math.max(t * S * 2, 0.02); // thickness ×2 for visibility
      pts.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
      [...pts].reverse().forEach(([x, z]) => shape.lineTo(x, z + T));
      const g = new THREE.ExtrudeGeometry(shape, { depth: Hs, bevelEnabled: false, curveSegments: 2, steps: 1 });
      g.rotateX(-Math.PI / 2); // extrude upward (y)
      g.translate(-(nP * pitch) / 2, 0, -Hh / 2);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      // flange vs web colouring by buckling slenderness (width / thickness) of that plate element
      const steel = new THREE.Color(0xb9c1c9);
      const cf = colormap((0.0156 * b + 0.15) / t).lerp(steel, 0.45), cw = colormap((0.0156 * l + 0.15) / t).lerp(steel, 0.45);
      for (let i = 0; i < pos.count; i++) { const zz = pos.getZ(i) + Hh / 2; const onFlange = zz < T * 1.5 || zz > Hh - T * 0.5; const c = onFlange ? cf : cw; col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      plate.geometry.dispose(); plate.geometry = g;
      const W = nP * pitch;
      decks.forEach((d, k) => { d.scale.set(W + 0.6, 1, Hh + 2.4); d.position.set(0, k ? Hs + 0.04 : 0.04, 0); });
      fluid.scale.set(W, Hs * 0.8, 1.0); fluid.position.set(0, Hs * 0.4, -Hh / 2 - 0.55);
      lab.b.position.set(-W / 2 + B / 2, Hs + 0.25, -Hh / 2);
      lab.l.position.set(-W / 2 + B + S2 / 2, Hs + 0.25, 0);
      lab.h.position.set(-W / 2 + B + S2 + B / 2, Hs + 0.25, Hh / 2 + 0.2);
      lab.t.element.innerHTML = `t = ${t.toFixed(3)} in`; lab.t.position.set(W / 2 + 0.3, Hs / 2, 0);
      lab.f.element.innerHTML = `weight index ${res.f.toFixed(4)} · pitch ${(pitch / S).toFixed(1)} in`; lab.f.position.set(0, Hs + 0.9, 0);
      if (!framed) { stage.frame([0, Hs * 0.55, 0], Math.max(W, Hs) * 0.6, [0.45, 1.1, 0.9]); framed = true; }
    },
    legend: `<div>plate slenderness relative to the buckling limit (thickness ×2)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>1.0</span></div>`,
  };
}
