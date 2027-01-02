import { wdsScene } from './wdsscene.js';
// BLA: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'BLA');
