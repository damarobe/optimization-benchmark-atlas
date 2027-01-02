import { wdsScene } from './wdsscene.js';
// PES: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'PES', { marginRef: 30 });
