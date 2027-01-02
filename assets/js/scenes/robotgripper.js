import { THREE, rod, placeRod } from '../ui/stage.js';
import { gripperForce } from '../engine/problems.js';

// Robot gripper (Osyczka): an actuator at distance l − z drives link b, which rotates link a about the fixed pivot O; the
// finger of length c (set at angle δ) carries the jaw at height e + f + c·sin(β + δ). The two jaws are mirror images. The
// animation runs the actuator through its full stroke z = 0 … 100 mm and shows the gripping force there.
export default function (stage) {
  const { M } = stage;
  const S = 0.01;
  const mk = (r, m) => rod([0, 0, 0], [1, 0, 0], r, m, 16);
  const blue = new THREE.MeshStandardMaterial({ color: 0x8fa8c8, metalness: 0.7, roughness: 0.35 });
  const top = { a: mk(0.03, M.steel), b: mk(0.03, blue), c: mk(0.04, M.steel), jaw: new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.25), M.darkSteel) };
  const bot = { a: mk(0.03, M.steel), b: mk(0.03, blue), c: mk(0.04, M.steel), jaw: new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.25), M.darkSteel) };
  const act = mk(0.06, new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.8, roughness: 0.35 }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.3), M.concrete);
  stage.add(...Object.values(top), ...Object.values(bot), act, body);
  const lab = stage.label('', 'accent');
  let t = 0, cur = null, res0 = null;
  stage.frame([1.2, 0, 0], 2.4, [0.15, 0.3, 1.2]);
  function draw() {
    if (!cur) return;
    const [a, b, c, e, f, l, delta] = cur, z = 99.9999 * (0.5 - 0.5 * Math.cos(t));
    const g = Math.hypot(l - z, e), phi = Math.atan2(e, l - z);
    const al = phi + Math.acos(Math.max(-1, Math.min(1, (a * a + g * g - b * b) / (2 * a * g))));
    const be = Math.acos(Math.max(-1, Math.min(1, (b * b + (l - z) ** 2 + e * e - a * a) / (2 * b * g)))) - Math.atan(e / (l - z));
    for (const [side, sg] of [[top, 1], [bot, -1]]) {
      const J = [a * Math.cos(al) * S, sg * a * Math.sin(al) * S, 0], Q = [(l - z) * S, sg * e * S, 0];
      placeRod(side.a, [0, 0, 0], J, 0.03); placeRod(side.b, J, Q, 0.03);
      const tipY = sg * (e + f + c * Math.sin(be + delta)) * S, tip = [c * Math.cos(be + delta) * S, tipY, 0];
      placeRod(side.c, [0, sg * (e + f) * S, 0], tip, 0.04);
      side.jaw.position.set(tip[0] + 0.25, tipY - sg * 0.03, 0);
    }
    placeRod(act, [(l + 60) * S, 0, 0], [(l - z) * S, 0, 0], 0.06);
    body.position.set((l + 60) * S + 0.15, 0, 0);
    const F = gripperForce(cur, z);
    lab.position.set(1.2, 1.9, 0);
    lab.element.innerHTML = `z = ${z.toFixed(1)} mm · F(z) = ${Number.isFinite(F) ? F.toFixed(2) : '—'} · f = F<sub>max</sub> − F<sub>min</sub> = ${res0 ? res0.f.toFixed(4) : ''}`;
  }
  stage.tick((dt) => { t += dt * 0.7; draw(); });
  return { update(x, res) { cur = x; res0 = res; draw(); }, legend: '<div>steel: links a and fingers c · blue: links b · gold: actuator rod</div>' };
}
