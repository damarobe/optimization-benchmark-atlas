import { wdsScene } from './wdsscene.js';
// NYT: see wdsscene.js for the encoding (discs: pressure margin; pipes: velocity; radius ∝ diameter).
export default (stage) => wdsScene(stage, 'NYT', { vRef: 10, vUnit: 'ft/s' });
