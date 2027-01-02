import { sepScene } from './sepnet.js';
// RC06: compositions are decision variables — top of column 1 (x₂₂, x₂₅, x₂₈), bottom (x₂₃, x₂₆, x₂₉),
// top of column 2 (x₃₁, x₃₄, x₃₇), bottom (x₃₂, x₃₅, x₃₈); the feed is 1/3 of each component.
export default (stage) => sepScene(stage, {
  cost: (x) => [0.00432 * x[4], 0.01517 * x[12]],
  comp: (x) => {
    const X = (i) => x[i - 1], f = [1 / 3, 1 / 3, 1 / 3], t1 = [X(22), X(25), X(28)], b1 = [X(23), X(26), X(29)], t2 = [X(31), X(34), X(37)], b2 = [X(32), X(35), X(38)];
    return { x1: f, x2: f, x3: f, x4: f, x7: t1, x8: t1, x10: b1, x11: b1, x12: b1, x15: t2, x16: t2, x17: t2, x19: b2, x20: b2 };
  },
});
