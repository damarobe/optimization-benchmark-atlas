import { sepScene } from './sepnet.js';
// RC07: same superstructure as RC06, but the column costs depend on the key-component recoveries (nonsharp splits).
export default (stage) => sepScene(stage, {
  cost: (x) => {
    const X = (i) => x[i - 1];
    return [0.23947 + (-0.0139904 + 0.0093514 * X(24) + 0.0077308 * X(28) - 0.0005719 * X(33) + 0.0042656 * X(34)) * X(5),
      0.75835 + (-0.0661588 + 0.0338147 * X(26) + 0.0373349 * X(31) + 0.0016371 * X(38) + 0.0288996 * X(39)) * X(13)];
  },
});
