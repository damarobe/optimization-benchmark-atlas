import { THREE, placeRod } from '../ui/stage.js';
import { forwardKinematics, UR5_DH } from '../engine/kinematics.js';
import { IK_TARGET_Q } from '../engine/problems.js';

// UR5 rendered from its DH chain. The ghost gripper marks the target pose; joint housings rotate about z_{i−1}.
export default function (stage) {
  const { scene, M } = stage;
  const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world); // robot is Z-up
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e8, metalness: 0.1, roughness: 0.35, clearcoat: 0.6 });
  const capM = new THREE.MeshStandardMaterial({ color: 0x2f7fc1, metalness: 0.3, roughness: 0.4 });
  function makeArm(ghost) {
    const mats = ghost ? { shell: M.ghost, cap: M.ghost, steel: M.ghost } : { shell, cap: capM, steel: M.darkSteel };
    const joints = Array.from({ length: 6 }, (_, i) => {
      const r = i < 3 ? 0.062 : 0.046;
      const j = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 2.3, 40), mats.shell);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, r * 0.5, 40), mats.cap); cap.position.y = r * 1.15;
      j.add(body, cap); j.rotation.x = Math.PI / 2; // cylinder axis → local z
      const holder = new THREE.Group(); holder.add(j); world.add(holder);
      return holder;
    });
    const links = Array.from({ length: 12 }, (_, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), mats.shell); world.add(m); return m; });
    const tool = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.05), mats.steel);
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.07), mats.steel), f2 = f1.clone();
    palm.position.z = 0.015; f1.position.set(0.035, 0, 0.065); f2.position.set(-0.035, 0, 0.065);
    tool.add(palm, f1, f2); world.add(tool);
    if (!ghost) world.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return { joints, links, tool };
  }
  const arm = makeArm(false), ghost = makeArm(true);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.03, 48), M.darkSteel); base.rotation.x = Math.PI / 2; base.position.z = 0.015; world.add(base);
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), M.concrete); pedestal.position.z = -0.2; world.add(pedestal);
  pedestal.castShadow = pedestal.receiveShadow = true;
  const axes = new THREE.AxesHelper(0.12); world.add(axes);
  const lab = stage.label('', 'accent'), labT = stage.label('target pose');
  stage.floor(-0.4, 6);
  stage.frame([0.05, 0.25, 0], 0.75, [1.1, 0.7, 1.15]);
  const m4 = (T) => new THREE.Matrix4().set(...T);
  function pose(rig, q) {
    const F = forwardKinematics(q);
    let li = 0;
    for (let i = 0; i < 6; i++) {
      const Ti = m4(F[i]);
      rig.joints[i].matrixAutoUpdate = false; rig.joints[i].matrix.copy(Ti);
      // link: origin_i-1 → +d_i z_{i-1} → +a_i x_i
      const o = new THREE.Vector3().setFromMatrixPosition(Ti);
      const z = new THREE.Vector3(F[i][2], F[i][6], F[i][10]);
      const mid = o.clone().addScaledVector(z, UR5_DH.d[i]);
      const end = new THREE.Vector3().setFromMatrixPosition(m4(F[i + 1]));
      const r = i < 3 ? 0.045 : 0.035;
      [[o, mid], [mid, end]].forEach(([a, b]) => {
        const L = a.distanceTo(b), m = rig.links[li++];
        m.visible = L > 1e-4; if (m.visible) placeRod(m, a.toArray(), b.toArray(), r);
      });
    }
    rig.tool.matrixAutoUpdate = false; rig.tool.matrix.copy(m4(F[6]));
    return F;
  }
  const FT = pose(ghost, IK_TARGET_Q);
  const tp = new THREE.Vector3(FT[6][3], FT[6][7], FT[6][11]).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  labT.position.copy(tp).add(new THREE.Vector3(0, 0.12, 0));
  // show only the ghost gripper, not the ghost arm
  ghost.joints.forEach((j) => (j.visible = false)); ghost.links.forEach((l) => (l.visible = false));
  return {
    update(q, res) {
      const F = pose(arm, q);
      const p = new THREE.Vector3(F[6][3], F[6][7], F[6][11]).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      lab.position.copy(p).add(new THREE.Vector3(0, -0.1, 0));
      lab.element.innerHTML = `‖Δp‖ = ${(res.aux.posErr * 1000).toFixed(1)} mm · ‖ΔR‖<sub>F</sub> = ${res.aux.rotErr.toFixed(3)}`;
    },
  };
}
