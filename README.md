# Real-World Optimization Benchmark Atlas

An interactive, static website documenting the real-world problems used to test optimisation algorithms: welded beam, pressure vessel, spring, trusses, gearboxes, economic dispatch, atomic clusters, FM synthesis, radar codes, antenna arrays and robot kinematics. Each problem has:

- a **3-D physical model** (Three.js, physically based rendering) driven by the problem's own equations: beam deflection, finite-element truss displacements, meshing gears, true antenna array factor, UR5 forward kinematics;
- a **live lab**: sliders for every design variable, constraint-utilisation gauges, and eight optimisers running in the browser (DE, SHADE, CMA-ES, PSO, GA, simulated annealing, Nelder–Mead, random search) with a *Compare all* race on a common seed and budget;
- a **typeset formulation** (KaTeX), constraint analysis, a clickable 2-D landscape slice, and pitfalls such as variant bounds and copied optima;
- **reproducible reference statistics** from 25 seeded runs, regression-tested in CI.

Version 1.11.0 contains 86 illustrated articles and a catalogue of 149 problems drawn from ENOPPY, BoCoDe, CEC 2011, CEC 2020, RE/CRE, ESA GTOP and the MOEA Framework RealWorldBenchmarks (water distribution networks of Wang et al. 2015).

## Publish on GitHub Pages

1. Create a repository, for example `optimization-benchmark-atlas`, and push this folder to `main`.
2. In the repository, go to **Settings → Pages → Build and deployment** and set **Source: GitHub Actions**.
3. The `Deploy to GitHub Pages` workflow runs the tests, builds the pages and publishes `_site/`.
4. Replace `OWNER` in `scripts/build.mjs` (`SITE.repo`) and `CITATION.cff` with your GitHub user or organisation, then run `npm run build`.

Alternatively, choose **Deploy from a branch → main / root**. The generated HTML is committed, and `.nojekyll` is included.

## Local development

```bash
npm test                # engine + statistics + regression tests (node:test, no dependencies)
npm run build           # regenerate HTML from content/ and data/results.json
npm run results         # regenerate the 25-seed reference runs (≈ 2–3 min)
npm run check:results   # fail if stored results differ from a fresh run
npm run serve           # http://localhost:8000
```

Node ≥ 20 is required. Three.js 0.170 and KaTeX 0.16 are vendored in `assets/vendor/` (with their licences), so no `npm install` is needed to serve or test the site.

## Repository layout

```
assets/js/engine/     problems.js (definitions), fem.js, kinematics.js, astro.js, optimizer.js (seeded DE), methods.js (SHADE, CMA-ES, PSO, GA, SA, NM, RS), stats.js
assets/js/scenes/     one Three.js scene per problem
assets/js/ui/         stage (renderer, materials, helpers), charts, problem-page runtime, hero
assets/css/atlas.css  design system
assets/vendor/        three/, katex/ (bundled)
content/              article text, bibliography, catalogue, glossary
data/results.json     reference runs (generated)
scripts/              build.mjs (static generator), reference.mjs (benchmark runner), thumbs.py (card images)
tests/                node:test suites
.github/workflows/    ci.yml (tests, results check, pages check), pages.yml (deploy)
```

## Continuous integration

`ci.yml` runs three jobs on every push and pull request:

| Job | What it guarantees |
| --- | --- |
| **unit-tests** | Every best-known design reproduces its published value; analytic optima (three-bar truss, cantilever KKT point); gear train certified by enumeration; FEM against a closed-form two-bar truss and global equilibrium; LJ₁₃ icosahedron to 10⁻⁶; Dolph–Chebyshev equal sidelobes; UR5 kinematics invariants; statistics against R/SciPy values; PRNG and DE determinism. |
| **reference-results** | All 800 seeded runs regenerate bit-for-bit to `data/results.json`. |
| **pages-up-to-date** | The committed HTML matches what `build.mjs` produces from `content/`. |

A change to a formula, a constant or the optimiser therefore cannot silently change a published number.

## Adding a problem

1. Add the definition to `assets/js/engine/problems.js` with a verified best-known design and its source.
2. Add a test reproducing the published value.
3. Write `assets/js/scenes/<id>.js` (export a default `(stage, problem) => ({ update(x, res), toolbar?, legend? })`).
4. Add article text in `content/` and the id to `ORDER` in `scripts/build.mjs`.
5. Run `npm run results && npm run build && npm test`, then regenerate card images with `python3 scripts/thumbs.py`.

## Licence

Code: MIT. Text and figures: CC BY 4.0. Three.js and KaTeX: MIT (see `assets/vendor/*/LICENSE`).

Network data in `assets/js/engine/data/wds-networks.js` (junction elevations and demands, pipe lengths, diameters and roughness, map coordinates) were extracted from the EPANET input files of the Exeter benchmark networks (Wang et al. 2015), as distributed with the MOEA Framework RealWorldBenchmarks. No code from the MOEA Framework (LGPL-3.0) or from EPANET is included; the hydraulic solver is the atlas's own.
