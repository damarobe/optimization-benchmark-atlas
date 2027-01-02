import { CMAP_CSS } from '../ui/stage.js';
import { exchanger, pipe, heat } from './procparts.js';

// Exchangers in series on one cold stream; each exchanger has its own hot stream. Shell length ∝ √area,
// pipe colour = temperature, pipe radius ∝ √duty. spec: { n, Tmin, Tmax, area(x), duty(x), cold(x), hotIn, hotOut(x), dutyRef }.
export function henScene(stage, spec) {
  const { n } = spec, gap = 3.1, x0 = -((n - 1) * gap) / 2;
  const ex = Array.from({ length: n }, (_, k) => exchanger(stage, [x0 + k * gap, 0.8, 0], `E${k + 1}`));
  const cold = Array.from({ length: n + 1 }, (_, k) => {
    const a = k === 0 ? x0 - 2.2 : x0 + (k - 1) * gap + 0.9, b = k === n ? x0 + (n - 1) * gap + 2.2 : x0 + k * gap - 0.9;
    return pipe(stage, [[a, 0.8, 0], [(a + b) / 2, 0.8, 0.02], [b, 0.8, 0]], 1, { rmin: 0.05, rmax: 0.05 });
  });
  const hotIn = ex.map((e, k) => pipe(stage, [[x0 + k * gap - 0.35, 2.4, -0.6], [x0 + k * gap - 0.35, 1.6, -0.2], [x0 + k * gap - 0.35, 1.15, 0]], spec.dutyRef));
  const hotOut = ex.map((e, k) => pipe(stage, [[x0 + k * gap + 0.35, 0.45, 0], [x0 + k * gap + 0.35, 0.2, 0.5], [x0 + k * gap + 0.35, 0.15, 1.5]], spec.dutyRef));
  const tc = (T) => heat((T - spec.Tmin) / (spec.Tmax - spec.Tmin));
  stage.floor(-0.02, 30);
  stage.frame([0, 0.9, 0], 2.2 + n * 1.1, [0.35, 0.5, 1.2]);
  return {
    update(x) {
      const A = spec.area(x), Q = spec.duty(x), Tc = spec.cold(x), Th = spec.hotOut(x), Amax = spec.Aref;
      ex.forEach((e, k) => {
        e.set(0.5 + 1.3 * Math.sqrt(Math.max(0, A[k]) / Amax));
        e.lab.element.innerHTML = `E${k + 1} · area ${fmt(A[k])} · duty ${fmt(Q[k])}`;
        hotIn[k].set(Q[k], tc(spec.hotIn[k]).getHex(), `hot in ${fmt(spec.hotIn[k])}`);
        hotOut[k].set(Q[k], tc(Th[k]).getHex(), `hot out ${fmt(Th[k])}`);
      });
      cold.forEach((p, k) => p.set(1, tc(Tc[k]).getHex(), `cold ${fmt(Tc[k])}`));
    },
    legend: `<div>stream temperature (shell length ∝ √area, hot-pipe radius ∝ √duty)</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>${spec.Tmin}</span><span>${spec.Tmax}</span></div>`,
  };
}
const fmt = (v) => (Math.abs(v) >= 1e5 ? v.toExponential(3) : Math.abs(v) >= 100 ? v.toFixed(1) : v.toPrecision(4));
