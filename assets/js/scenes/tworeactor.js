import { CMAP_CSS } from '../ui/stage.js';
import { vessel, pipe, heat } from './procparts.js';

// RC11: feed x splits between two candidate reactors; binaries y₁, y₂ decide which one is built. Conversion of
// reactor i: zᵢ = cᵢ(1 − e^(−kᵢvᵢ))xᵢ with (c, k) = (0.9, 0.5) and (0.8, 0.4); 10 units of product are required.
export default function (stage) {
  const R = [vessel(stage, [0, 0, -1.4], 'reactor 1'), vessel(stage, [0, 0, 1.4], 'reactor 2')];
  const Fd = vessel(stage, [-3.2, 0, 0], 'feed'), P = vessel(stage, [3.2, 0, 0], 'product');
  Fd.set(0.45, 0.8); P.set(0.45, 0.8);
  const fin = [pipe(stage, [[-2.75, 0.7, 0], [-1.6, 1.0, -1.0], [-0.55, 1.0, -1.4]], 20), pipe(stage, [[-2.75, 0.7, 0], [-1.6, 1.0, 1.0], [-0.55, 1.0, 1.4]], 20)];
  const fout = [pipe(stage, [[0.55, 0.7, -1.4], [1.6, 0.9, -1.0], [2.75, 0.8, 0]], 10), pipe(stage, [[0.55, 0.7, 1.4], [1.6, 0.9, 1.0], [2.75, 0.8, 0]], 10)];
  stage.floor(0, 22);
  stage.frame([0, 1, 0], 3.6, [0.45, 0.6, 1.2]);
  return {
    update(x, res) {
      const { y1, y2, z1, z2 } = res.aux, v = [x[2], x[3]], y = [y1, y2], z = [z1, z2], xf = [x[0], x[1]];
      R.forEach((r, k) => {
        r.set(0.25 + 0.35 * Math.cbrt(v[k] / 10 + 1e-3), 0.3 + 1.2 * (v[k] / 10));
        r.body.material.transparent = !y[k]; r.body.material.opacity = y[k] ? 1 : 0.25;
        r.band.material.color.copy(heat(xf[k] > 0 ? z[k] / xf[k] : 0));
        r.lab.element.innerHTML = `reactor ${k + 1} · ${y[k] ? 'built' : 'not built'} · v = ${v[k].toFixed(3)} · conversion ${xf[k] > 0 ? ((100 * z[k]) / xf[k]).toFixed(1) : '—'} %`;
        fin[k].set(xf[k], 0xc9a24a, `feed ${xf[k].toFixed(3)}`);
        fout[k].set(z[k], 0x59cc73, `product ${z[k].toFixed(3)}`);
      });
      Fd.lab.element.innerHTML = `feed x = ${x[6].toFixed(3)}`;
      P.lab.element.innerHTML = `product ${(z1 * y1 + z2 * y2).toFixed(3)} (required 10)`;
    },
    legend: `<div>reactor band: conversion zᵢ / xᵢ</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>100 %</span></div>`,
  };
}
