import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';
import { fmWave, FM_TARGET } from '../engine/problems.js';

// Target and candidate FM waveforms as glowing tubes; the error curtain between them is coloured by |Δy|.
export default function (stage) {
  const { scene } = stage;
  const W = 7, A = 0.45;
  const target = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xf0a640, emissive: 0x6a3a00, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.3 }));
  const cand = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x56c8dc, emissive: 0x0b4652, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.3 }));
  const curtain = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.6 }));
  const axis = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.01, 1.6), new THREE.MeshStandardMaterial({ color: 0x1b2633, metalness: 0.3, roughness: 0.8 }));
  axis.position.y = -1.9; axis.receiveShadow = true;
  scene.add(target, cand, curtain, axis);
  [target, cand].forEach((m) => (m.castShadow = true));
  const lt = stage.label('target y₀(t)', 'accent'), lc = stage.label('candidate y(t)');
  lt.position.set(-W / 2, 1.3, -0.5); lc.position.set(-W / 2, 1.3, 0.5);
  stage.floor(-1.95, 30);
  stage.frame([0, 0, 0], 3.6, [0.25, 0.55, 1.2]);
  const curve = (p, z) => new THREE.CatmullRomCurve3(Array.from({ length: 301 }, (_, k) => { const t = (k / 300) * 100; return new THREE.Vector3((t / 100 - 0.5) * W, fmWave(p, t) * A, z); }));
  target.geometry = new THREE.TubeGeometry(curve(FM_TARGET, -0.5), 600, 0.025, 10);
  let cur = FM_TARGET, ctx = null, src = null;
  function play(p) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (src) { try { src.stop(); } catch {} }
    // one 101-sample period looped at 44.1 kHz ≈ 437 Hz fundamental
    const sr = ctx.sampleRate, len = Math.round(sr * 1.2), per = 101, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let peak = 1e-9; for (let t = 0; t < per; t++) peak = Math.max(peak, Math.abs(fmWave(p, t)));
    for (let k = 0; k < len; k++) { const env = Math.min(1, k / 800, (len - k) / 2000); d[k] = (fmWave(p, k % per) / peak) * 0.25 * env; }
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start();
  }
  return {
    update(x) {
      cur = x;
      cand.geometry.dispose(); cand.geometry = new THREE.TubeGeometry(curve(x, 0.5), 600, 0.025, 10);
      const n = 101, pos = new Float32Array(n * 2 * 3), col = new Float32Array(n * 2 * 3), idx = [];
      for (let t = 0; t < n; t++) {
        const X = (t / 100 - 0.5) * W, y0 = fmWave(FM_TARGET, t) * A, y1 = fmWave(x, t) * A;
        pos.set([X, y0, -0.5, X, y1, 0.5], t * 6);
        const c = colormap(Math.abs(y1 - y0) / (2 * A * 3));
        col.set([c.r, c.g, c.b, c.r, c.g, c.b], t * 6);
        if (t < n - 1) { const a = 2 * t; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      curtain.geometry.dispose(); curtain.geometry = g;
    },
    toolbar: [
      { label: '▶ Target', action() { play(FM_TARGET); } },
      { label: '▶ Candidate', action() { play(cur); } },
    ],
    legend: `<div>pointwise error |y(t) − y₀(t)|</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>0</span><span>≥ 6</span></div>`,
  };
}
