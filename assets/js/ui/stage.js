// Shared Three.js stage: physically based rendering, image-based lighting, soft shadows, labels.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';

export { THREE };

/** Engineering colour map (perceptually ordered: deep blue → teal → yellow → red). */
export function colormap(t) {
  t = Math.min(1, Math.max(0, t));
  const stops = [[0.06, 0.16, 0.45], [0.0, 0.55, 0.75], [0.35, 0.8, 0.45], [0.98, 0.83, 0.25], [0.95, 0.3, 0.2]];
  const s = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(s)), f = s - i;
  const a = stops[i], b = stops[i + 1];
  return new THREE.Color().setRGB(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, THREE.SRGBColorSpace);
}
export const CMAP_CSS = 'linear-gradient(90deg,#0f2973,#008cbf,#59cc73,#fad440,#f24d33)';
export const DIVERGING_CSS = 'linear-gradient(90deg,#0d40f2,#5f7fc8,#8c9199,#c86a5e,#e61f14)';
export function diverging(t) { // t in [-1,1]: compression blue, tension red
  t = Math.max(-1, Math.min(1, t));
  const s = Math.pow(Math.abs(t), 0.6), n = [0.55, 0.57, 0.6], e = t < 0 ? [0.05, 0.25, 0.95] : [0.9, 0.12, 0.08];
  return new THREE.Color().setRGB(n[0] + (e[0] - n[0]) * s, n[1] + (e[1] - n[1]) * s, n[2] + (e[2] - n[2]) * s, THREE.SRGBColorSpace);
}

/** A procedurally generated brushed-metal roughness texture. */
function brushedTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const y = Math.random() * 256, v = 100 + Math.random() * 70;
    g.strokeStyle = `rgba(${v},${v},${v},0.35)`; g.lineWidth = Math.random() * 1.3;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + (Math.random() - 0.5) * 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function concreteTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'); const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 150 + Math.random() * 50; img.data[i] = v; img.data[i + 1] = v * 0.98; img.data[i + 2] = v * 0.95; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function materials() {
  const brushed = brushedTexture();
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0xc4c9cf, metalness: 1, roughness: 0.32, roughnessMap: brushed }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x5b6470, metalness: 0.9, roughness: 0.45 }),
    blued: new THREE.MeshStandardMaterial({ color: 0x3a4a5e, metalness: 0.95, roughness: 0.28 }),
    weld: new THREE.MeshStandardMaterial({ color: 0x8a6b4e, metalness: 0.85, roughness: 0.55 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd8a64a, metalness: 1, roughness: 0.27 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xd07a4a, metalness: 1, roughness: 0.3 }),
    paint: new THREE.MeshPhysicalMaterial({ color: 0xb5262a, metalness: 0.1, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 }),
    paintBlue: new THREE.MeshPhysicalMaterial({ color: 0x1f5d99, metalness: 0.1, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xffffff, map: concreteTexture(), roughness: 0.95, metalness: 0 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.85 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfd8ff, metalness: 0, roughness: 0.08, transmission: 0.9, thickness: 0.5, transparent: true, opacity: 0.35 }),
    ghost: new THREE.MeshBasicMaterial({ color: 0x56c8dc, transparent: true, opacity: 0.16, depthWrite: false }),
    vertex: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38 }),
    load: new THREE.MeshStandardMaterial({ color: 0xf0a640, emissive: 0x5a3500, metalness: 0.2, roughness: 0.4 }),
  };
}

export class Stage {
  constructor(container, { up = 'y', background = null } = {}) {
    this.container = container;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    this.labels = new CSS2DRenderer();
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    container.appendChild(this.labels.domElement);
    this.scene = new THREE.Scene();
    if (background) this.scene.background = new THREE.Color(background);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 5000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.key = new THREE.DirectionalLight(0xffffff, 2.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.scene.add(this.key, this.key.target);
    this.scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x1a1410, 0.35));
    this.rim = new THREE.DirectionalLight(0x8fd8ff, 0.8);
    this.scene.add(this.rim);
    this.M = materials();
    this.clock = new THREE.Clock();
    this.tickers = [];
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta()), t = this.clock.elapsedTime;
      this.tickers.forEach((f) => f(dt, t));
      this.controls.update();
      r.render(this.scene, this.camera);
      this.labels.render(this.scene, this.camera);
    };
    loop();
  }
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** Frame the camera on a bounding sphere and place lights/shadow camera to suit the scale. */
  frame(center, radius, dir = [1, 0.62, 1.15]) {
    const c = new THREE.Vector3(...center);
    const d = new THREE.Vector3(...dir).normalize();
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.95;
    this.camera.position.copy(c).addScaledVector(d, dist);
    this.camera.near = dist / 200; this.camera.far = dist * 20; this.camera.updateProjectionMatrix();
    this.controls.target.copy(c);
    this.controls.minDistance = radius * 0.3; this.controls.maxDistance = dist * 4;
    this.key.position.copy(c).add(new THREE.Vector3(radius * 1.6, radius * 3, radius * 1.2));
    this.key.target.position.copy(c);
    const s = this.key.shadow.camera; s.left = s.bottom = -radius * 2.2; s.right = s.top = radius * 2.2; s.near = radius * 0.1; s.far = radius * 8; s.updateProjectionMatrix();
    this.rim.position.copy(c).add(new THREE.Vector3(-radius * 2, radius, -radius * 2));
    this.radius = radius;
  }
  /** Soft shadow-catching floor with a fine engineering grid. */
  floor(y, size) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity: 0.38 }));
    g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true;
    const grid = new THREE.GridHelper(size, 40, 0x3c5266, 0x1e2b38);
    grid.position.y = y + size * 1e-4; grid.material.transparent = true; grid.material.opacity = 0.55;
    this.scene.add(g, grid);
    return g;
  }
  label(text, cls = '') {
    const el = document.createElement('div');
    el.className = 'label3d ' + cls; el.innerHTML = text;
    const o = new CSS2DObject(el);
    this.scene.add(o);
    return o;
  }
  add(...objs) { objs.forEach((o) => { o.traverse?.((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); this.scene.add(o); }); }
  tick(fn) { this.tickers.push(fn); }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.renderer.dispose(); }
}

// ------------------------------------------------------------- geometry helpers
const _up = new THREE.Vector3(0, 1, 0);
/** Cylinder mesh between two points. */
export function rod(a, b, radius, mat, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, seg), mat);
  placeRod(m, a, b, radius);
  return m;
}
export function placeRod(m, a, b, radius) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A), L = d.length();
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(_up, d.normalize());
  m.scale.set(radius, L, radius);
}
/** Load arrow (shaft + head) pointing along `dir` ending at `tip`. */
export function arrow(tip, dir, length, radius, mat) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length * 0.72, 16), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.6, length * 0.28, 20), mat);
  shaft.position.y = length * 0.28 + length * 0.36; head.position.y = length * 0.14; head.rotation.x = Math.PI;
  g.add(shaft, head);
  g.position.set(...tip);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...dir).normalize());
  return g;
}
/** Involute-approximating spur gear outline, extruded to face width. */
export function gearGeometry(teeth, module, faceWidth, bore = 0.25) {
  const rp = (module * teeth) / 2, ra = rp + module, rf = rp - 1.25 * module;
  const s = new THREE.Shape();
  const N = teeth, steps = 6;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, pitch = (Math.PI * 2) / N;
    const pts = [];
    for (let k = 0; k <= steps; k++) { const t = k / steps; const a = a0 + pitch * (0.0 + 0.22 * t); const r = rf + (ra - rf) * Math.pow(t, 0.8); pts.push([a + 0.06 * pitch * t, r]); }
    for (let k = 0; k <= steps; k++) { const t = k / steps; pts.push([a0 + pitch * (0.28 + 0.16 * t), ra]); }
    for (let k = steps; k >= 0; k--) { const t = k / steps; const r = rf + (ra - rf) * Math.pow(t, 0.8); pts.push([a0 + pitch * (0.72 - 0.22 * t) - 0.06 * pitch * t + 0.0, r]); }
    for (let k = 0; k <= 3; k++) pts.push([a0 + pitch * (0.72 + 0.28 * (k / 3)), rf]);
    pts.forEach(([a, r], k) => (i === 0 && k === 0 ? s.moveTo(r * Math.cos(a), r * Math.sin(a)) : s.lineTo(r * Math.cos(a), r * Math.sin(a))));
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, Math.max(bore, rf * 0.18), 0, Math.PI * 2, true); s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: faceWidth, bevelEnabled: true, bevelThickness: module * 0.12, bevelSize: module * 0.1, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -faceWidth / 2);
  geo.computeVertexNormals();
  return { geo, rp, ra, rf };
}
/** Triangulated height-field surface z = f(x, y) with vertex colours; returns a mesh (x→X, value→Y, y→Z). */
export function surface(nx, ny, fn, colorFn) {
  const geo = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5, v = pos.getZ(i) + 0.5;
    const { y, c } = fn(u, v);
    pos.setY(i, y);
    const cc = colorFn(c); col[3 * i] = cc.r; col[3 * i + 1] = cc.g; col[3 * i + 2] = cc.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
