// Home-page hero: the compound gear train, rendered with the same scene module as its article.
import { PROBLEMS, evaluate } from '../engine/problems.js';
import { Stage } from './stage.js';
import geartrain from '../scenes/geartrain.js';

const el = document.getElementById('hero3d');
if (el) {
  const stage = new Stage(el);
  const P = PROBLEMS.geartrain;
  const scene = geartrain(stage, P);
  scene.update(P.best.x, evaluate(P, P.best.x));
  scene.housing.visible = false;
  stage.controls.autoRotate = true;
  stage.controls.autoRotateSpeed = 0.6;
  stage.controls.enableZoom = false;
  stage.scene.children.filter((o) => o.isCSS2DObject).forEach((o) => (o.visible = false));
}
