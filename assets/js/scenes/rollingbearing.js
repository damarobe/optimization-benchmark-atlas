import { THREE } from '../ui/stage.js';
import { BEARING } from '../engine/problems.js';

// Deep-groove ball bearing (bore d = 90 mm, outside D = 160 mm, width 30 mm) with Z balls of diameter Db on the
// pitch circle Dm. Rings are sectioned to show the raceway grooves; the inner ring and cage turn.
export default function (stage) {
  const { scene, M } = stage;
  const S = 0.02, { D, d, Bw } = BEARING;
  const root = new THREE.Group(); root.rotation.x = Math.PI / 2; scene.add(root);
  const inner = new THREE.Group(), cage = new THREE.Group();
  root.add(inner, cage);
  const ringMat = M.steel.clone(); ringMat.side = THREE.DoubleSide;
  const outerMesh = new THREE.Mesh(new THREE.BufferGeometry(), ringMat); root.add(outerMesh);
  const innerMesh = new THREE.Mesh(new THREE.BufferGeometry(), ringMat); inner.add(innerMesh);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 1, roughness: 0.08 });
  const cageMat = new THREE.MeshStandardMaterial({ color: 0xb8863b, metalness: 0.9, roughness: 0.35 });
  const lab = stage.label('', 'accent'), lz = stage.label('');
  stage.floor(-2.2, 20);
  stage.frame([0, 0, 0], 2.0, [0.75, 0.6, 1.1]);
  let key = '', spin = true;
  stage.tick((dt) => { if (spin) { inner.rotation.y += dt * 1.2; cage.rotation.y += dt * 0.48; } });
  // ring cross-section with a circular raceway groove (radius rg about the pitch circle), revolved 300° so it shows
  const ringGeo = (rIn, rOut, rp, rg, outer) => {
    const w = (Bw * S) / 2, pts = [];
    const rFace = outer ? rIn : rOut;            // the face that carries the groove
    const zg = Math.sqrt(Math.max(0, rg * rg - (rFace - rp) ** 2));
    const arc = [];
    const N = 28, c0 = Math.acos(Math.min(1, Math.abs(rFace - rp) / rg));
    for (let k = 0; k <= N; k++) {
      const phi = -c0 + (2 * c0 * k) / N;     // angle measured from the radial direction
      const r = outer ? rp + rg * Math.cos(phi) : rp - rg * Math.cos(phi);
      arc.push(new THREE.Vector2(r, rg * Math.sin(phi)));
    }
    if (outer) {
      pts.push(new THREE.Vector2(rOut, -w), new THREE.Vector2(rOut, w), new THREE.Vector2(rIn, w), new THREE.Vector2(rIn, zg), ...[...arc].reverse(), new THREE.Vector2(rIn, -zg), new THREE.Vector2(rIn, -w), new THREE.Vector2(rOut, -w));
    } else {
      pts.push(new THREE.Vector2(rIn, -w), new THREE.Vector2(rOut, -w), new THREE.Vector2(rOut, -zg), ...arc, new THREE.Vector2(rOut, zg), new THREE.Vector2(rOut, w), new THREE.Vector2(rIn, w), new THREE.Vector2(rIn, -w));
    }
    const geo = new THREE.LatheGeometry(pts, 120, 0, Math.PI * 2 * (300 / 360));
    geo.computeVertexNormals();
    return geo;
  };
  return {
    update(x, res) {
      const [Dm, Db, Z] = x;
      const k = `${Dm.toFixed(2)},${Db.toFixed(2)},${Z}`;
      if (k !== key) {
        key = k;
        const rp = (Dm / 2) * S, rb = (Db / 2) * S;
        outerMesh.geometry.dispose(); outerMesh.geometry = ringGeo(rp + rb * 0.55, (D / 2) * S, rp, rb * 1.03, true);
        innerMesh.geometry.dispose(); innerMesh.geometry = ringGeo((d / 2) * S, rp - rb * 0.55, rp, rb * 1.03, false);
        cage.clear();
        const cageRing = new THREE.Mesh(new THREE.TorusGeometry(rp, rb * 0.16, 12, 120), cageMat); cageRing.rotation.x = Math.PI / 2;
        cageRing.position.y = rb * 0.62; cage.add(cageRing);
        const cageRing2 = cageRing.clone(); cageRing2.position.y = -rb * 0.62; cage.add(cageRing2);
        for (let i = 0; i < Z; i++) {
          const a = (i / Z) * Math.PI * 2;
          const ball = new THREE.Mesh(new THREE.SphereGeometry(rb, 40, 24), ballMat);
          ball.position.set(rp * Math.cos(a), 0, rp * Math.sin(a));
          ball.castShadow = true; cage.add(ball);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(rb * 0.25, rb * 1.3, rb * 0.25), cageMat);
          const a2 = a + Math.PI / Z; bar.position.set(rp * Math.cos(a2), 0, rp * Math.sin(a2)); cage.add(bar);
        }
        [outerMesh, innerMesh].forEach((m) => (m.castShadow = m.receiveShadow = true));
        lz.element.innerHTML = `Z = ${Z} balls · D<sub>b</sub> = ${Db.toFixed(2)} mm · D<sub>m</sub> = ${Dm.toFixed(2)} mm`;
        lz.position.set(0, -(D / 2) * S - 0.35, 0);
      }
      lab.element.innerHTML = `dynamic load rating C<sub>d</sub> = ${(-res.f).toFixed(1)} N`;
      lab.position.set(0, (D / 2) * S + 0.4, 0);
    },
    toolbar: [{ label: 'Rotate', toggle: true, on: true, set(v) { spin = v; } }],
  };
}
