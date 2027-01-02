import { THREE, colormap, diverging, CMAP_CSS, DIVERGING_CSS } from '../ui/stage.js';
import { REACTIVITY_DATA } from '../engine/data/reactivity-data.js';

// HOLOS-Quad-style microreactor seen from above: a cylindrical core divided into four quadrants and ringed by eight
// control drums. Each drum is a beryllium reflector cylinder with a B₄C absorber coating over a 130° or 145° sector;
// rotating the drum turns the absorber towards or away from the core.
// mode 'power': quadrant tint = power fraction (deviation from 1/4); mode 'reactivity': drum tint = its worth.
export function microreactorScene(stage, { mode }) {
  const { M } = stage;
  const quad = [0, 1, 2, 3].map((q) => new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.6, 48, 1, false, (q * Math.PI) / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.55, metalness: 0.1 })));
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 1.7, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.25 }));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.15, 96), M.darkSteel); base.position.y = -0.9;
  const C = REACTIVITY_DATA.cangles;
  const drums = [], coats = [], coatMats = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(), ang = Math.PI / 8 + (i * Math.PI) / 4; // drums evenly around the core
    g.position.set(2.15 * Math.cos(ang), 0, -2.15 * Math.sin(ang));
    const be = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 48), new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.4, roughness: 0.4 }));
    const cm = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 1.62, 48, 1, true, -C[i] / 2, C[i]), cm);
    g.add(be, coat); drums.push({ g, ang }); coats.push(coat); coatMats.push(cm);
  }
  stage.add(...quad, vessel, base, ...drums.map((d) => d.g));
  const qlab = [0, 1, 2, 3].map(() => stage.label('')), dlab = drums.map(() => stage.label('')), lab = stage.label('', 'accent');
  stage.floor(-0.98, 20);
  stage.frame([0, 0, 0], 3.6, [0.25, 1.0, 0.75]);
  return {
    update(x, res) {
      drums.forEach((d, i) => { d.g.rotation.y = d.ang - Math.PI / 2 + x[i]; }); // θ = 0: absorber facing the core
      if (mode === 'power') {
        const P = res.aux.powers;
        quad.forEach((q, k) => { q.material.color.copy(diverging((P[k] - 0.25) / 0.02)); const a = (k + 0.5) * (Math.PI / 2); qlab[k].position.set(0.9 * Math.sin(a), 0.95, 0.9 * Math.cos(a)); qlab[k].element.innerHTML = `${(P[k] * 100).toFixed(2)} %`; });
        lab.position.set(0, 1.6, 0); lab.element.innerHTML = `Σ |P<sub>q</sub> − 1/4| = ${res.f.toExponential(3)}`;
        coatMats.forEach((m) => m.color.set(0x2b2b2e));
      } else {
        const parts = res.aux.parts, mx = Math.max(1e-6, ...parts.map(Math.abs));
        coatMats.forEach((m, i) => m.color.copy(diverging(parts[i] / mx)));
        drums.forEach((d, i) => { dlab[i].position.set(d.g.position.x * 1.28, 0.95, d.g.position.z * 1.28); dlab[i].element.innerHTML = `${(parts[i] * 1e3).toFixed(2)}`; });
        quad.forEach((q) => q.material.color.set(0x8899aa));
        lab.position.set(0, 1.6, 0); lab.element.innerHTML = `ρ = ${res.aux.rho.toFixed(6)} (target 0.03308) · |ρ − ρ<sub>t</sub>| = ${res.f.toExponential(3)}`;
      }
    },
    legend: mode === 'power'
      ? `<div>quadrant tint: power fraction − 1/4</div><div class="bar" style="background:${DIVERGING_CSS}"></div><div class="ends"><span>−2 %</span><span>0</span><span>+2 %</span></div>`
      : `<div>absorber tint: drum reactivity worth (labels in 10⁻³)</div><div class="bar" style="background:${DIVERGING_CSS}"></div><div class="ends"><span>−</span><span>0</span><span>+</span></div>`,
  };
}
