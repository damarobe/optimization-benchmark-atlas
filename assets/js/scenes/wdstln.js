import { wdsScene } from './wdsscene.js';
// TLN: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'TLN');
