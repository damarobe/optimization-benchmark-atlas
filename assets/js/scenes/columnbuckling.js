import { THREE, arrow } from '../ui/stage.js';

// Column under axial load, drawn in its first Euler buckling mode for the chosen end condition (K = 0.5 fixed–fixed,
// 0.7 fixed–pinned, 1 pinned–pinned, 2 fixed–free). Material colour: aluminium (73.1 GPa) or steel (200 GPa);
// section size grows with I. The animation pulses the load up to the critical value.
export default function (stage) {
  const { scene, M } = stage;
  const alu = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 1, roughness: 0.25 });
  const col = new THREE.Mesh(new THREE.BufferGeometry(), M.steel);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 2.2), M.concrete); base.position.y = -0.15;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 1.2), M.darkSteel);
  const pin = [new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 24), M.darkSteel), new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 24), M.darkSteel)];
  pin.forEach((p) => { p.rotation.x = Math.PI / 2; });
  const ghost = new THREE.Mesh(new THREE.BufferGeometry(), M.ghost);
  const P = arrow([0, 0, 0], [0, -1, 0], 1.4, 0.06, M.load);
  scene.add(ghost); stage.add(col, base, cap, ...pin, P);
  const lab = { p: stage.label('', 'accent'), k: stage.label('') };
  let cur = null, t = 0, anim = true;
  stage.floor(-0.3, 20);
  stage.frame([0, 2.4, 0], 3.4, [1, 0.35, 1.2]);
  // mode shapes w(s), s ∈ [0, 1] from the base
  const mode = (K, s) => K === 0.5 ? 0.5 * (1 - Math.cos(2 * Math.PI * s)) : K === 0.7 ? s * s * (1 - s) : K === 1 ? Math.sin(Math.PI * s) : 1 - Math.cos((Math.PI / 2) * s);
  function build(amp) {
    const [L, E, K, I] = cur, H = 2.2 + 2.6 * (L - 0.5), r = 0.07 + 0.012 * I;
    const norm = Math.max(...Array.from({ length: 101 }, (_, k) => Math.abs(mode(K, k / 100)))) || 1;
    const pts = Array.from({ length: 41 }, (_, k) => new THREE.Vector3(amp * mode(K, k / 40) / norm, (k / 40) * H, 0));
    col.geometry.dispose(); col.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r, 24, false);
    ghost.geometry.dispose(); ghost.geometry = new THREE.CylinderGeometry(r, r, H, 24); ghost.position.y = H / 2;
    const tip = pts[pts.length - 1];
    cap.position.set(tip.x, H + 0.1, 0); P.position.set(tip.x, H + 1.65, 0);
    pin[0].position.set(0, 0.05, 0); pin[1].position.set(tip.x, H, 0);
    pin[0].visible = K === 1; pin[1].visible = K === 1 || K === 0.7;
    return H;
  }
  stage.tick((dt) => { if (cur && anim) { t += dt; build(0.45 * Math.max(0, Math.sin(t * 1.3)) ** 2); } });
  return {
    update(x, res) {
      cur = x; const H = build(0.3);
      col.material = x[1] > 100 ? M.steel : alu;
      const names = { 0.5: 'fixed–fixed', 0.7: 'fixed–pinned', 1: 'pinned–pinned', 2: 'fixed–free (flagpole)' };
      lab.p.position.set(0, H + 2.0, 0); lab.p.element.innerHTML = `P<sub>cr</sub> = π E I / (K L)² = ${res.aux.Pcr.toFixed(1)}`;
      lab.k.position.set(0.9, H * 0.5, 0); lab.k.element.innerHTML = `K = ${x[2]} (${names[x[2]] ?? ''}) · ${x[1] > 100 ? 'steel' : 'aluminium'} · I = ${x[3]}`;
      cap.material = M.darkSteel;
    },
    toolbar: [{ label: 'Load pulse', toggle: true, on: true, set(v) { anim = v; } }],
    legend: `<div>first buckling mode for the chosen end condition; ghost = straight column</div>`,
  };
}
