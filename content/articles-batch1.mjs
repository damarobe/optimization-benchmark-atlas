// Articles added in v1.1 (batch 1).
const r = String.raw;
export default {
  heatexchanger: {
    tagline: 'Minimise the total area of three heat exchangers in series that raise a process stream from 100 °F to 500 °F using three hot streams.',
    context: r`<p>A cold process stream must be heated from 100 °F to 500 °F. Three hot streams are available, entering at 300, 400 and 600 °F, and each heats the cold stream in its own shell-and-tube exchanger (E1, E2, E3 in the model above). All four streams have the same heat-capacity flow rate, so every degree gained by the cold stream is a degree lost by the hot stream in the same exchanger. The designer chooses the exchanger areas \(x_1, x_2, x_3\) and the intermediate temperatures. The cold-stream temperatures after E1 and E2 are \(x_4\) and \(x_5\); the hot-stream outlet temperatures are \(x_6, x_7, x_8\). Capital cost is proportional to total area.</p>
<p>The model goes back to Avriel and Williams [@avriel1971]. It is problem 106 in Hock and Schittkowski's collection [@hock1981] and problem <strong>g10</strong> of the CEC 2006 constrained suite [@liang2006]. In the 3-D view, shell length grows with the square root of each exchanger's area, and pipes and nozzles are coloured by temperature.</p>`,
    formulation: r`$$\min_{\mathbf x} f = x_1 + x_2 + x_3$$
$$\begin{aligned}
g_1 &= -1 + 0.0025\,(x_4 + x_6) \le 0, & g_4 &= -x_1 x_6 + 833.33252\,x_4 + 100\,x_1 - 83333.333 \le 0,\\
g_2 &= -1 + 0.0025\,(x_5 + x_7 - x_4) \le 0, & g_5 &= -x_2 x_7 + 1250\,x_5 + x_2 x_4 - 1250\,x_4 \le 0,\\
g_3 &= -1 + 0.01\,(x_8 - x_5) \le 0, & g_6 &= -x_3 x_8 + 1\,250\,000 + x_3 x_5 - 2500\,x_5 \le 0
\end{aligned}$$
$$100 \le x_1 \le 10^4,\quad 1000 \le x_2, x_3 \le 10^4,\quad 10 \le x_4, \dots, x_8 \le 1000$$`,
    constraints: r`<p>Constraints \(g_1\)–\(g_3\) are the energy balances of the three hot streams. For example, \(g_1\) says that hot stream 1, entering at 300 °F, cannot leave colder than \(400 - x_4\) °F, because it gives up exactly what the cold stream gains, \(x_4 - 100\). Constraints \(g_4\)–\(g_6\) are linearised duty equations: each exchanger's area times its driving temperature difference must cover its duty. <strong>All six constraints are active at the optimum.</strong> Their intersection, together with the objective, defines a single point in eight dimensions.</p>`,
    hard: r`<p>The constraint coefficients span five orders of magnitude, and the optimum lies where all six nonlinear surfaces meet. A feasible design therefore has no slack in any direction. Stochastic optimisers find the general region quickly but approach the vertex very slowly, because nearly every perturbation violates something. The landscape slice over \((x_1, x_2)\) below shows how thin the feasible sliver is when the temperatures are held at their optimal values.</p>`,
    variants: r`<p>Older papers often quote a slightly higher best-known value. The CEC 2006 value \(7049.24802\) is lower, and it is reproduced here by sequential quadratic programming from many starting points. The CEC 2020 real-world suite also contains <em>heat exchanger network</em> problems (RC01, RC02), but they are different, equality-constrained network models.</p>`,
    refs: ['avriel1971', 'hock1981', 'liang2006'],
  },
  tubularcolumn: {
    tagline: 'Choose the diameter and wall thickness of a pin-ended tubular column that carries 2500 kgf at minimum material-plus-construction cost without yielding or buckling.',
    context: r`<p>A column of length \(L = 250\) cm, pinned at both ends, carries an axial load \(P = 2500\) kgf. It is made of a material with yield stress \(\sigma_y = 500\) kgf/cm² and modulus \(E = 0.85\times10^6\) kgf/cm². The design variables are the mean diameter \(d\) and the wall thickness \(t\) of the thin-walled tube. The cost has two parts: material, proportional to the cross-sectional area \(\pi d t\) (coefficient 9.82), and construction, proportional to the diameter (coefficient 2). This is Example 1.1 of Rao's textbook [@rao2009] and a standard small test in the metaheuristics literature [@gandomi2013].</p>
<p>The column must not yield (\(P/(\pi d t) \le \sigma_y\)), and it must not buckle. The Euler critical stress of a thin tube is \(\sigma_{cr} = \pi^2 E I/(A L^2)\), with \(I \approx \pi d t (d^2 + t^2)/8\). In the 3-D view the column is drawn with its radius exaggerated ×3. The amplitude of the first buckling mode grows as the axial stress approaches \(\sigma_{cr}\).</p>`,
    formulation: r`$$\min_{d, t} f = 9.82\,d\,t + 2\,d$$
$$g_1 = \frac{P}{\pi d t \sigma_y} - 1 \le 0,\qquad g_2 = \frac{8 P L^2}{\pi^3 E\,d\,t\,(d^2 + t^2)} - 1 \le 0$$
$$2 \le d \le 14\ \text{cm},\qquad 0.2 \le t \le 0.8\ \text{cm}$$`,
    constraints: r`<p>Both constraints are active at the optimum: the axial stress is exactly 500 kgf/cm², and it equals the buckling stress. The optimal column is therefore a balanced design, equally close to yielding and to buckling. Increasing \(d\) for the same area raises the buckling resistance but costs construction; increasing \(t\) adds material. The optimum trades these off exactly.</p>`,
    hard: r`<p>With only two variables, the optimum can be found by intersecting the two constraint curves. The problem is a useful sanity check for constraint handling, since many runs end up a few tenths of a per cent above the optimum with one constraint slack.</p>`,
    variants: r`<p>The material coefficient appears as 9.82 in Rao [@rao2009] and as 9.8 in some reproductions. With 9.8 the same optimal design costs 26.4995 instead of 26.5313, which explains much of the scatter in published tables. Some papers also add the bounds as explicit constraints \(g_3\)–\(g_6\); this does not change the optimum.</p>`,
    refs: ['rao2009', 'gandomi2013'],
  },
  ibeam: {
    tagline: 'Proportion an I-section beam to minimise its midspan deflection under a fixed cross-sectional area and a bending-stress limit.',
    context: r`<p>A simply supported beam of span 200 cm carries a vertical point load \(P = 600\) kN at midspan, together with a lateral load \(Q = 50\) kN. The designer chooses the flange width \(b\), the overall height \(h\), the web thickness \(t_w\) and the flange thickness \(t_f\). The objective is the midspan deflection \(\delta = PL^3/(48 E I)\), which with \(E = 2\times10^4\) kN/cm² reduces to \(5000/I\). Here \(I\) is the second moment of area about the strong axis. The problem was popularised as a structural benchmark by Gandomi, Yang and Alavi [@gandomi2013].</p>
<p>Two constraints apply: the cross-sectional area (a proxy for weight) may not exceed 300 cm², and the combined bending stress from the vertical and lateral loads may not exceed 6 kN/cm². The 3-D view shows the beam bending under load (exaggerated), with the I-section to scale. The colour is the vertical bending stress, which is largest at the flanges near midspan.</p>`,
    formulation: r`$$\min_{b,h,t_w,t_f} f = \frac{5000}{\frac{t_w (h - 2 t_f)^3}{12} + \frac{b t_f^3}{6} + 2 b t_f\left(\frac{h - t_f}{2}\right)^2}$$
$$g_1 = 2 b t_f + t_w (h - 2 t_f) - 300 \le 0$$
$$g_2 = \frac{18 h \times 10^4}{t_w (h - 2t_f)^3 + 2 b t_f\,(4 t_f^2 + 3h(h - 2t_f))} + \frac{15 b \times 10^3}{(h - 2t_f)\,t_w^3 + 2 t_f\, b^3} - 6 \le 0$$
$$10 \le b \le 50,\quad 10 \le h \le 80,\quad 0.9 \le t_w, t_f \le 5\ \text{(cm)}$$`,
    constraints: r`<p>At the optimum the area constraint is active and the stress constraint is at 74 % utilisation. Three bounds are also active: \(b = 50\) and \(h = 80\) at their upper limits and \(t_w = 0.9\) at its lower limit. The material is pushed as far from the neutral axis as the box allows, and the remaining area goes into the flanges: \(t_f\) is the one free variable, set by the area limit.</p>`,
    hard: r`<p>The problem is easy once you recognise that it is a corner solution: three of the four variables sit on bounds. It is mainly a test of bound handling. Optimisers that keep their populations strictly inside the box, or use reflection without allowing points on the boundary, stall a little short of the optimum.</p>`,
    variants: r`<p>Some papers maximise \(I\) instead of minimising \(5000/I\), or report the deflection in millimetres. The atlas uses the form of Gandomi et al., for which \(f^\star = 0.0130741\).</p>`,
    refs: ['gandomi2013'],
  },
  haverly: {
    tagline: 'Blend three crude oils, two of them through a shared pool, into two products with sulfur limits, so as to maximise refinery profit. This is the bilinear problem that founded the study of pooling.',
    context: r`<p>A refinery buys crudes A (3 % sulfur, $6/bbl), B (1 %, $16/bbl) and C (2 %, $10/bbl). It sells product X (at most 2.5 % sulfur, $9/bbl, demand up to 100 bbl/d) and product Y (at most 1.5 %, $15/bbl, demand up to 200 bbl/d). Crudes A and B can only reach the products through a single storage pool; crude C can be piped directly to either product. Because A and B mix in the pool before being split, both products receive pool material of the <em>same</em> sulfur quality \(x_{10}\). This single coupling makes the problem non-convex.</p>
<p>Haverly [@haverly1978] used this example to show that the recursive linear programming then used in refinery planning could converge to different local solutions depending on its starting guess. It is the archetype of the <strong>pooling problem</strong>, a central class in global optimisation [@floudas1999]. In the 3-D view, pipe radius is proportional to the square root of the flow, colours show sulfur content, and tracer beads move at a speed proportional to the flow.</p>`,
    formulation: r`$$\min_{\mathbf x} f = 6x_1 + 16x_2 + 10x_6 - 9x_5 - 15x_9\qquad(\text{negative profit})$$
$$\begin{aligned}
h_1 &= x_1 + x_2 - x_3 - x_4 = 0, & h_2 &= x_3 + x_7 - x_5 = 0,\\
h_3 &= x_4 + x_8 - x_9 = 0, & h_4 &= x_7 + x_8 - x_6 = 0,\\
h_5 &= x_{10}(x_3 + x_4) - 3x_1 - x_2 = 0 &&
\end{aligned}$$
$$g_1 = x_{10} x_3 + 2x_7 - 2.5\,x_5 \le 0,\qquad g_2 = x_{10} x_4 + 2 x_8 - 1.5\,x_9 \le 0$$
$$x_5 \le 100,\quad x_9 \le 200,\quad x_7 \le 100,\quad x_8 \le 200,\quad 1 \le x_{10} \le 3$$`,
    constraints: r`<p>The five equalities are mass and sulfur balances on the pool, the products and the crude C split; \(h_5\) is the bilinear pool-quality balance. The two inequalities are the product sulfur specifications. At the global optimum (profit $400/d) the refinery makes <strong>no product X at all</strong>. It sends 100 bbl/d of pure crude B through the pool (\(x_{10} = 1\) %) and mixes it with 100 bbl/d of crude C to make 200 bbl/d of Y at exactly 1.5 % sulfur. Only the Y specification is genuinely active; the X specification is satisfied trivially because \(x_5 = 0\).</p>`,
    hard: r`<p>The problem has a local optimum with profit $100/d, which supplies 100 bbl/d of X from crudes A and C and makes no Y. A method can be trapped there, and this is the trap that recursive LP fell into in Haverly's original study. A further difficulty for population-based optimisers is the five equality constraints. With the CEC convention \(|h_j| \le 10^{-4}\), a random population is almost never feasible, so convergence depends entirely on the constraint-violation ranking. The atlas reference runs show this clearly: only a fraction {{ref.feasibleRate}} of the 25 DE runs end feasible, and the best of those makes a loss ({{ref.min}}). This is a reminder that an equality-constrained pooling problem calls for a deterministic global solver, or at least an equality-aware method, not a plain metaheuristic.</p>`,
    variants: r`<p>Haverly's paper has two further cases: raising the price of B or the demand for X changes which optimum is global. CEC 2020 includes pooling problems as RC05 and RC06, in different but closely related formulations. Larger pooling benchmarks (Adhya, Ben-Tal, Foulds) are collected by Floudas et al. [@floudas1999].</p>`,
    refs: ['haverly1978', 'floudas1999', 'kumar2020'],
  },
  carsideimpact: {
    tagline: 'Minimise the weight of a car door and B-pillar structure while keeping a side-impact dummy within the European safety limits on abdomen load, rib deflection, viscous criteria and pubic force.',
    context: r`<p>In the European side-impact test, a 950 kg moving deformable barrier strikes the side of the stationary car at 50 km/h, and a side-impact dummy measures the injury responses. Gu et al. [@gu2001] at Ford fitted global response surfaces to finite-element crash simulations. The surfaces express the dummy's abdomen load, three upper-, middle- and lower-rib deflections, three viscous criteria (deflection velocity × compression), the pubic symphysis force, and the velocities of the B-pillar and front door, each as a quadratic function of 11 variables.</p>
<p>Seven variables are sheet-metal gauges: the B-pillar inner panel and its reinforcement, the floor side inner, the cross-members, the door beam, the door belt-line reinforcement and the roof rail. Two are material choices for the B-pillar inner and the floor side inner, taking one of two discrete values (mild or high-strength steel). The last two, barrier height and hitting position, were treated as random parameters in the original robustness study [@youn2004]; in the deterministic benchmark they are design variables. The 3-D view places each sized member inside a translucent body, coloured by its gauge, and animates the barrier striking at the height and position set by \(x_{10}\) and \(x_{11}\).</p>`,
    formulation: r`$$\min f = 1.98 + 4.90x_1 + 6.67x_2 + 6.98x_3 + 4.01x_4 + 1.78x_5 + 2.73x_7\quad(\text{weight, kg})$$
$$\begin{aligned}
F_{\text{abd}} &= 1.16 - 0.3717x_2x_4 - 0.00931x_2x_{10} - 0.484x_3x_9 + 0.01343x_6x_{10} \le 1\\
VC_u &= 0.261 - 0.0159x_1x_2 - 0.188x_1x_8 - 0.019x_2x_7 + 0.0144x_3x_5 + 0.0008757x_5x_{10} + 0.08045x_6x_9\\&\quad + 0.00139x_8x_{11} + 0.00001575x_{10}x_{11} \le 0.32\\
VC_m &= 0.214 + 0.00817x_5 - 0.131x_1x_8 - 0.0704x_1x_9 + 0.03099x_2x_6 - 0.018x_2x_7 + 0.0208x_3x_8 + 0.121x_3x_9\\&\quad - 0.00364x_5x_6 + 0.0007715x_5x_{10} - 0.0005354x_6x_{10} + 0.00121x_8x_{11} \le 0.32\\
VC_l &= 0.074 - 0.061x_2 - 0.163x_3x_8 + 0.001232x_3x_{10} - 0.166x_7x_9 + 0.227x_2^2 \le 0.32\\
D_u &= 28.98 + 3.818x_3 - 4.2x_1x_2 + 0.0207x_5x_{10} + 6.63x_6x_9 - 7.7x_7x_8 + 0.32x_9x_{10} \le 32\\
D_m &= 33.86 + 2.95x_3 + 0.1792x_{10} - 5.057x_1x_2 - 11.0x_2x_8 - 0.0215x_5x_{10} - 9.98x_7x_8 + 22.0x_8x_9 \le 32\\
D_l &= 46.36 - 9.9x_2 - 12.9x_1x_8 + 0.1107x_3x_{10} \le 32\\
F_{\text{pub}} &= 4.72 - 0.5x_4 - 0.19x_2x_3 - 0.0122x_4x_{10} + 0.009325x_6x_{10} + 0.000191x_{11}^2 \le 4\\
V_{B} &= 10.58 - 0.674x_1x_2 - 1.95x_2x_8 + 0.02054x_3x_{10} - 0.0198x_4x_{10} + 0.028x_6x_{10} \le 9.9\\
V_{D} &= 16.45 - 0.489x_3x_7 - 0.843x_5x_6 + 0.0432x_9x_{10} - 0.0556x_9x_{11} - 0.000786x_{11}^2 \le 15.7
\end{aligned}$$
$$0.5 \le x_1, \dots, x_7 \le 1.5,\qquad x_8, x_9 \in \{0.192, 0.345\},\qquad -30 \le x_{10}, x_{11} \le 30$$`,
    constraints: r`<p>At the optimum (22.843 kg), the lower-rib deflection (32 mm) and the pubic force (4 kN) are exactly at their limits. The front-door velocity is at 98 % of its limit and the B-pillar velocity at 90 %. Four gauges (\(x_1, x_3, x_5, x_7\)) sit at the 0.5 mm lower bound and the belt-line reinforcement \(x_6\) at its 1.5 mm upper bound. Both material variables take the high-strength value 0.345. In engineering terms, the optimiser removes metal wherever the response surfaces allow and concentrates it in the B-pillar reinforcement and the cross-members, which control the rib deflection and the pubic force.</p>`,
    hard: r`<p>The model is a response surface rather than a simulation, so evaluations are cheap. The difficulty comes from its mixed nature: the discrete material variables split the space into four separate continuous subproblems. The constraints are also highly coupled through bilinear terms. It is a standard test of how an optimiser handles a small categorical choice embedded in a continuous problem.</p>`,
    variants: r`<p>The two-objective version (weight and pubic force, or weight and door velocity) appears as RE41 in the RE suite [@tanabe2020], and a constrained three-objective version as CRE31. Reliability-based versions treat \(x_8\)–\(x_{11}\) as random [@youn2004]. Some single-objective papers treat \(x_8\) and \(x_9\) as continuous, which lowers the reported optimum; this is a different problem.</p>`,
    refs: ['gu2001', 'youn2004', 'gandomi2013', 'tanabe2020'],
  },
  truss25: {
    tagline: 'Size the eight member groups of the classic 25-bar transmission tower for minimum weight under two load cases, with stress limits that differ by group and a 0.35 in displacement limit.',
    context: r`<p>The 25-bar truss is a model of a small transmission tower: two top nodes carrying the lines, a square middle level and a square base, 200 in tall, with four supports on the ground. Its 25 members are linked into eight groups by symmetry, so the problem has eight design variables. Every evaluation solves a three-dimensional finite-element problem with 18 free degrees of freedom for each of the two load cases. In the 3-D view, members are coloured by stress relative to their own limit, displacements are exaggerated, and the toolbar switches between load cases.</p>
<p>The atlas follows the two-load-case formulation used by Rajeev and Krishnamoorthy [@rajeev1992] and in the particle-swarm study of Schutte and Groenwold [@schutte2003]. The tension limit is 40 ksi for every member. Compression limits differ by group (from 6.759 ksi for the slender lower diagonals to 35.092 ksi for the short top members), reflecting buckling allowables computed for each group's slenderness. All nodal displacements are limited to ±0.35 in.</p>`,
    formulation: r`$$\min_{\mathbf A} W = \rho \sum_{e=1}^{25} A_{k(e)} L_e\qquad \text{s.t. } \mathbf K(\mathbf A)\,\mathbf u_c = \mathbf F_c,\ c = 1, 2$$
$$-\sigma^{C}_{k(e)} \le \sigma_{e,c} \le 40\ \text{ksi},\qquad |u_{i,c}| \le 0.35\ \text{in},\qquad 0.01 \le A_k \le 3.4\ \text{in}^2$$
$$E = 10^4\ \text{ksi},\quad \rho = 0.1\ \text{lb/in}^3,\quad \boldsymbol\sigma^C = (35.092, 11.590, 17.305, 35.092, 35.092, 6.759, 6.959, 11.082)\ \text{ksi}$$`,
    table: r`<div class="tablewrap"><table class="data"><thead><tr><th>Load case</th><th>Node</th><th class="num">P<sub>x</sub></th><th class="num">P<sub>y</sub></th><th class="num">P<sub>z</sub> (kip)</th></tr></thead><tbody>
<tr><td>1</td><td>1</td><td class="num">1.0</td><td class="num">10.0</td><td class="num">−5.0</td></tr>
<tr><td>1</td><td>2</td><td class="num">0</td><td class="num">10.0</td><td class="num">−5.0</td></tr>
<tr><td>1</td><td>3</td><td class="num">0.5</td><td class="num">0</td><td class="num">0</td></tr>
<tr><td>1</td><td>6</td><td class="num">0.5</td><td class="num">0</td><td class="num">0</td></tr>
<tr><td>2</td><td>1</td><td class="num">0</td><td class="num">20.0</td><td class="num">−5.0</td></tr>
<tr><td>2</td><td>2</td><td class="num">0</td><td class="num">−20.0</td><td class="num">−5.0</td></tr></tbody></table></div>
<p class="gap">Groups: 1 = {1}; 2 = {2–5}; 3 = {6–9}; 4 = {10, 11}; 5 = {12, 13}; 6 = {14–17}; 7 = {18–21}; 8 = {22–25}. Node and member numbering follow the model above.</p>`,
    constraints: r`<p>There are 86 constraints: 25 stresses and 18 displacement components for each of the two load cases. The lab panel shows the 12 most critical. At the optimum the horizontal (y) displacements of the two top nodes are at the 0.35 in limit in <em>both</em> load cases, and members 18 and 21 (group 7) reach their compression limit in load case 2. Groups 1, 4 and 5 drop to the minimum gauge: the top bar and the middle-level square carry almost nothing once the diagonals are sized.</p>`,
    hard: r`<p>The problem is moderately sized but non-separable, and three bounds plus several constraints are active together. This is why it became the reference test for structural metaheuristics. The atlas reference DE reaches the literature value to about four significant digits within its budget.</p>`,
    variants: r`<p>A widely used single-load-case variant (loads of 1, −10, −10 kip at node 1 and similar, with a uniform ±40 ksi stress limit) has a much lower optimum (about 482 lb when solved with the atlas engine), so the two must never be compared. Discrete versions draw areas from a list of available sizes, and their optima are somewhat higher [@rajeev1992].</p>`,
    refs: ['rajeev1992', 'schutte2003', 'haftka1992'],
  },
};
