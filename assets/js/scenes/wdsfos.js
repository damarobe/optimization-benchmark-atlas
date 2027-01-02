import { wdsScene } from './wdsscene.js';
// FOS: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'FOS', { vRef: 1, marginRef: 15 });
