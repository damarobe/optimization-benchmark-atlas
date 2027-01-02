import { THREE, colormap, CMAP_CSS } from '../ui/stage.js';
import { PORT2 } from '../engine/data/portfolio-port2.js';

// The 85 DAX-100 assets as a ring of columns: height = portfolio weight, colour = mean weekly return. Unselected assets are
// short grey stubs. A gold disc in the middle grows with portfolio risk.
export default function (stage) {
  const { scene, M } = stage;
  const n = PORT2.mu.length, R = 2.2;
  const muMin = Math.min(...PORT2.mu), muMax = Math.max(...PORT2.mu);
  const cols = PORT2.mu.map((mu, i) => {
    const a = (2 * Math.PI * i) / n, m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1, 0.11), new THREE.MeshStandardMaterial({ color: colormap((mu - muMin) / (muMax - muMin)), roughness: 0.45, metalness: 0.2 }));
    m.position.set(R * Math.cos(a), 0, R * Math.sin(a)); return m;
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 64), new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 1, roughness: 0.3 }));
  stage.add(...cols, disc);
  const labs = cols.map(() => stage.label('')), lab = stage.label('', 'accent');
  stage.floor(-0.02, 14);
  stage.frame([0, 0.4, 0], 2.9, [0.6, 0.75, 1.0]);
  return {
    update(x, res) {
      const { w, sel } = res.aux;
      cols.forEach((c, i) => {
        const on = w[i] > 0, h = on ? 0.05 + 6 * w[i] : 0.03;
        c.scale.set(1, h, 1); c.position.y = h / 2; c.material.opacity = on ? 1 : 0.35; c.material.transparent = !on;
        if (!on) c.material.color.set(0x5a6370); else c.material.color.copy(colormap((PORT2.mu[i] - muMin) / (muMax - muMin)));
        labs[i].position.set(c.position.x * 1.12, h + 0.12, c.position.z * 1.12);
        labs[i].element.innerHTML = on ? `#${i + 1} ${(w[i] * 100).toFixed(1)} %` : '';
        labs[i].element.style.display = on ? '' : 'none';
      });
      const sd = Math.sqrt(res.aux.risk ?? 0);
      disc.scale.set(0.1 + sd * 25, 1, 0.1 + sd * 25); disc.position.y = 0.03;
      lab.position.set(0, 1.4, 0);
      lab.element.innerHTML = `K = ${res.aux.k} assets · risk wᵀΣw = ${(res.aux.risk ?? 0).toExponential(3)} · return μᵀw = ${(res.aux.ret ?? 0).toExponential(3)} · penalty ${(res.aux.pen ?? 0).toExponential(2)}`;
    },
    legend: `<div>column colour: mean weekly return; height: weight; gold disc: portfolio σ</div><div class="bar" style="background:${CMAP_CSS}"></div><div class="ends"><span>lowest μ</span><span>highest μ</span></div>`,
  };
}
