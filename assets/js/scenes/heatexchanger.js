import { THREE, rod, colormap, CMAP_CSS } from '../ui/stage.js';

// Three shell-and-tube exchangers in series: the cold stream is heated 100 → 500 °F by three hot streams
// entering at 300, 400 and 600 °F. Shell length grows with the square root of the exchanger area.
export default function (stage) {
  const { scene, M } = stage;
  const HOT_IN = [300, 400, 600];
  const tcol = (T) => colormap((T - 100) / 500);
  const units = [0, 1, 2].map((k) => {
    const g = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xb9c1c9, metalness: 0.85, roughness: 0.32 });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 48), shellMat);
    shell.rotation.z = Math.PI / 2;
    const heads = [0, 1].map(() => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.42, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.darkSteel); return h; });
    const flanges = [0, 1].map(() => { const f = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 12, 48), M.steel); f.rotation.y = Math.PI / 2; return f; });
    const hotIn = rod([0, 0.4, 0], [0, 0.95, 0], 0.08, new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.4 }));
    const hotOut = rod([0, -0.4, 0], [0, -0.95, 0], 0.08, new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.4 }));
    const saddles = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.7), M.concrete));
    g.add(shell, ...heads, ...flanges, hotIn, hotOut, ...saddles);
    g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    scene.add(g);
    const lab = stage.label(''), lin = stage.label('', 'accent'), lout = stage.label('');
    return { g, shell, heads, flanges, hotIn, hotOut, saddles, lab, lin, lout };
  });
  const pipes = [0, 1, 2, 3].map(() => { const m = rod([0, 0, 0], [1, 0, 0], 0.09, new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.35 })); scene.add(m); m.castShadow = true; return m; });
  const plab = [0, 1, 2, 3].map(() => stage.label(''));
  stage.floor(-1.25, 30);
  stage.frame([0, 0, 0], 4.2, [0.35, 0.55, 1.2]);
  return {
    update(x, res) {
      const T = res.aux.T; // cold stream temperatures 100, x4, x5, 500
      const hotOut = [x[5], x[6], x[7]];
      const len = [0, 1, 2].map((k) => 0.6 + 2.6 * Math.sqrt(x[k] / 10000));
      const gap = 0.9;
      let cx = -(len.reduce((a, b) => a + b, 0) + 2 * gap) / 2;
      const centres = len.map((L) => { const c = cx + L / 2; cx += L + gap; return c; });
      units.forEach((u, k) => {
        const L = len[k], c = centres[k];
        u.g.position.x = c;
        u.shell.scale.set(1, L, 1);
        u.heads[0].position.x = -L / 2; u.heads[0].rotation.z = Math.PI / 2;
        u.heads[1].position.x = L / 2; u.heads[1].rotation.z = -Math.PI / 2;
        u.flanges[0].position.x = -L / 2; u.flanges[1].position.x = L / 2;
        u.saddles[0].position.set(-L * 0.3, -0.62, 0); u.saddles[1].position.set(L * 0.3, -0.62, 0);
        u.hotIn.position.x = -L * 0.32 + 0; u.hotIn.material.color.copy(tcol(HOT_IN[k]));
        u.hotOut.position.x = L * 0.32; u.hotOut.material.color.copy(tcol(hotOut[k]));
        u.hotIn.position.y = 0.675; u.hotOut.position.y = -0.675;
        u.lab.element.innerHTML = `E${k + 1} · ${x[k].toFixed(0)} ft²`; u.lab.position.set(c, 0.9, 0.5);
        u.lin.element.innerHTML = `hot in ${HOT_IN[k]} °F`; u.lin.position.set(c - L * 0.32, 1.15, 0);
        u.lout.element.innerHTML = `${hotOut[k].toFixed(1)} °F`; u.lout.position.set(c + L * 0.32, -1.05, 0.2);
      });
      // cold stream: inlet → E1 → E2 → E3 → outlet
      const xs = [centres[0] - len[0] / 2 - 1.0, ...centres.map((c, k) => [c - len[k] / 2 - 0.42, c + len[k] / 2 + 0.42]).flat(), centres[2] + len[2] / 2 + 1.0];
      for (let k = 0; k < 4; k++) {
        const a = xs[2 * k], b = xs[2 * k + 1];
        const L = Math.max(0.05, b - a);
        pipes[k].position.set((a + b) / 2, 0, 0); pipes[k].scale.set(0.09, L, 0.09); pipes[k].rotation.set(0, 0, Math.PI / 2);
        pipes[k].material.color.copy(tcol(T[k])); pipes[k].material.emissive = tcol(T[k]).multiplyScalar(0.18);
        plab[k].element.innerHTML = `${T[k].toFixed(1)} °F`; plab[k].position.set((a + b) / 2, 0.25, 0.3);
      }
    },
    legend: `<div>stream temperature</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>100 °F</span><span>600 °F</span></div>`,
  };
}
