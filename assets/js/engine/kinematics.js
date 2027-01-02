// Forward kinematics of a 6-DOF serial manipulator (standard Denavit–Hartenberg convention).
// Parameters: Universal Robots UR5 (metres, radians), as published by the manufacturer.
export const UR5_DH = {
  d: [0.089159, 0, 0, 0.10915, 0.09465, 0.0823],
  a: [0, -0.425, -0.39225, 0, 0, 0],
  alpha: [Math.PI / 2, 0, 0, Math.PI / 2, -Math.PI / 2, 0],
};

/** 4x4 row-major matrix product. */
export function matMul(A, B) {
  const C = new Array(16).fill(0);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += A[r * 4 + k] * B[k * 4 + c];
      C[r * 4 + c] = s;
    }
  return C;
}

export function dhMatrix(theta, d, a, alpha) {
  const ct = Math.cos(theta), st = Math.sin(theta), ca = Math.cos(alpha), sa = Math.sin(alpha);
  return [ct, -st * ca, st * sa, a * ct, st, ct * ca, -ct * sa, a * st, 0, sa, ca, d, 0, 0, 0, 1];
}

/** Returns the chain of homogeneous transforms T_0^1 ... T_0^6 (row-major 4x4 arrays). */
export function forwardKinematics(q, dh = UR5_DH) {
  let T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const frames = [T];
  for (let i = 0; i < 6; i++) {
    T = matMul(T, dhMatrix(q[i], dh.d[i], dh.a[i], dh.alpha[i]));
    frames.push(T);
  }
  return frames;
}

export const position = (T) => [T[3], T[7], T[11]];
export const rotation = (T) => [T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]];
