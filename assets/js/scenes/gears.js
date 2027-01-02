import { THREE, gearGeometry } from '../ui/stage.js';

const C = 0.36; // tooth-centre phase within one pitch (matches gearGeometry)

/** Angle of a driven gear that keeps teeth meshed with a driver at angle th1 along centre-line direction phi. */
export function meshAngle(th1, T1, T2, phi) {
  let f1 = ((((phi - th1) * T1) / (2 * Math.PI) - C) % 1 + 1) % 1;
  return phi + Math.PI - ((2 * Math.PI) / T2) * (C + 0.5 - f1);
}

/** Spur gear mesh lying in the XY plane, rotating about +Z. */
export function makeGear(teeth, module, face, mat) {
  const { geo, rp, ra } = gearGeometry(teeth, module, face);
  const g = new THREE.Mesh(geo, mat);
  g.castShadow = g.receiveShadow = true;
  g.userData = { teeth, rp, ra };
  return g;
}
