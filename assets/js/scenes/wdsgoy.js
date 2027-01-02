import { wdsScene } from './wdsscene.js';
// GOY: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'GOY', { marginRef: 20 });
