// Site-wide behaviour: KaTeX rendering, mobile menu, search, table-of-contents highlighting.
(function () {
  const base = document.currentScript?.dataset.base || './';
  function math() {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(document.body, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
      throwOnError: false,
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    math();
    const menu = document.getElementById('menu'), nav = document.getElementById('nav');
    menu && (menu.onclick = () => nav.classList.toggle('open'));
    // search
    const q = document.getElementById('q'), out = document.getElementById('qr');
    let idx = null;
    q && q.addEventListener('input', async () => {
      if (!idx) idx = await fetch(base + 'data/search.json').then((r) => r.json()).catch(() => []);
      const s = q.value.trim().toLowerCase();
      if (!s) { out.style.display = 'none'; return; }
      const hits = idx.map((e) => ({ e, sc: (e.t.toLowerCase().includes(s) ? 3 : 0) + (e.k.toLowerCase().includes(s) ? 2 : 0) + (e.d.toLowerCase().includes(s) ? 1 : 0) })).filter((h) => h.sc).sort((a, b) => b.sc - a.sc).slice(0, 8);
      out.innerHTML = hits.length ? hits.map(({ e }) => `<a href="${base}${e.u}">${e.t}<span>${e.d}</span></a>`).join('') : '<a>No matches</a>';
      out.style.display = 'block';
    });
    document.addEventListener('click', (e) => { if (out && !e.target.closest('.search')) out.style.display = 'none'; });
    // table of contents
    const links = [...document.querySelectorAll('.toc a')];
    if (links.length) {
      const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle('on', l.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
      links.forEach((l) => { const t = document.querySelector(l.getAttribute('href')); t && io.observe(t); });
    }
  });
  window.atlasRenderMath = math;
})();
