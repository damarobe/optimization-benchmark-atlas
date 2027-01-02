// Articles added in v1.10 (batch 9): CEC 2020 process problems RC01–RC03, RC06–RC14 and RC16, and RC33.
// Ported from the official CEC 2020 code (cec20_func.m, Kumar et al. 2020) and cross-checked against the enoppy implementations.
const r = String.raw;
const port = (rc, extra = '') => r`<p class="note cyan">Ported line by line from problem ${rc} of the official CEC 2020 real-world constrained suite (<code>cec20_func.m</code>, bounds from <code>Cal_par.m</code>, [@kumar2020]). At 20 random points the atlas implementation agrees with the independent enoppy implementation [@enoppy] to machine precision in \(f\) and every constraint${extra}.</p>`;
const portOnly = (rc, why) => r`<p class="note cyan">Ported line by line from problem ${rc} of the official CEC 2020 real-world constrained suite (<code>cec20_func.m</code>, bounds from <code>Cal_par.m</code>, [@kumar2020]). ${why}</p>`;

export default {
  hen1: {
    tagline: 'Two heat exchangers in series heat one cold stream from 100 to 300 with two hot streams. The cost is 35·A^0.6 per exchanger, and eight equality constraints tie areas, duties and temperatures together.',
    context: r`<p>Heat-exchanger network design chooses how much heat each exchanger moves and how large it must be. This small instance, RC01 of CEC 2020, belongs to the heat-exchanger-network family of the test collection of Floudas et al. [@floudas1999]. A cold stream is heated from 100 to 300 in two stages. Exchanger 1 uses a hot stream entering at 600 and exchanger 2 one entering at 900. The nine variables are the two areas \(A_1, A_2\), the two duties \(Q_1, Q_2\), two variables \(\Delta_1, \Delta_2\) that play the role of mean temperature differences, the intermediate cold temperature \(T_1\) and the two hot outlet temperatures \(T_2, T_3\). The 3-D view shows both exchangers with shell length proportional to \(\sqrt{A}\) and every pipe coloured by its temperature.</p>${port('RC01')}`,
    formulation: r`$$\min f = 35 A_1^{0.6} + 35 A_2^{0.6}$$
$$\begin{aligned}
h_1: &\ 200 A_1 \Delta_1 - Q_1 = 0, & h_2: &\ 200 A_2 \Delta_2 - Q_2 = 0,\\
h_3: &\ Q_1 - 10^4 (T_1 - 100) = 0, & h_4: &\ Q_2 - 10^4 (300 - T_1) = 0,\\
h_5: &\ Q_1 - 10^4 (600 - T_2) = 0, & h_6: &\ Q_2 - 10^4 (900 - T_3) = 0,\\
h_7: &\ \Delta_1 \ln|T_2 - 100| - \Delta_1 \ln(600 - T_1) - T_2 + T_1 + 500 = 0, & &\\
h_8: &\ \Delta_2 \ln|T_3 - T_1| - \Delta_2 \ln 600 - T_3 + T_1 + 600 = 0 & &
\end{aligned}$$
$$A_1 \in [0, 10],\ A_2 \in [0, 200],\ Q_1 \in [0, 100],\ \Delta_1 \in [0, 200],\ Q_2 \in [1000, 2\times10^6],\ \Delta_2 \in [0, 600],\ T_1, T_2 \in [100, 600],\ T_3 \in [100, 900]$$`,
    table: r`<p class="gap">The code adds 10⁻⁸ inside each logarithm to avoid \(\ln 0\). The enthalpy balances \(h_3\)–\(h_6\) use a heat-capacity flow rate of 10⁴ for every stream.</p>`,
    constraints: r`<p>The optimum can be found by hand. Substituting the balances \(h_3\) and \(h_5\) into \(h_7\) makes both logarithms equal to \(\ln(500 - Q_1/10^4)\), so they cancel and \(h_7\) reduces to \(2Q_1/10^4 = 0\). Exchanger 1 must therefore carry no heat: \(Q_1 = 0\), \(T_1 = 100\), \(T_2 = 600\), and \(A_1 = 0\) is optimal. The cold stream is heated entirely in exchanger 2, with \(Q_2 = 2\times10^6\) and \(T_3 = 700\). With these values \(h_8\) holds for every \(\Delta_2\), so the best choice is \(\Delta_2 = 600\), its upper bound, which gives \(A_2 = 10^4/600 = 50/3\) through \(h_2\). The result is</p>
<p>\(f^\star = 35\,(50/3)^{0.6} = \mathbf{189.311630}\),</p>
<p>which matches CEC 2020's best-known 189.31162966. The design satisfies all eight equalities to 10⁻⁸.</p>`,
    hard: r`<p>For a population-based optimiser the problem is hard even though its solution is a closed form: there are nine variables and eight equality constraints, so the feasible set is a curve. A random point meets the equality tolerance of 10⁻⁴ with probability zero, and the balances mix quantities of order 10⁶ with temperatures of order 10². The variable \(\Delta_1\) has no effect at the optimum, and \(A_1\) sits at a bound where the cost \(A^{0.6}\) has an infinite derivative. None of the 25 reference DE runs found a design within the equality tolerance.</p>`,
    variants: r`<p>The atlas's other heat-exchanger problem, <a href="heatexchanger.html">g10</a>, is a different network of three exchangers in series with linear costs. Published HEN benchmarks often write the mean temperature differences with logarithms of temperature ratios (the log-mean temperature difference). The CEC code instead uses the form above, and this form is what causes the cancellations.</p>`,
    refs: ['floudas1999', 'kumar2020', 'enoppy'],
  },

  hen2: {
    tagline: 'Three exchangers in series heat a cold stream from 100 to 500. The cost is the sum of (Q/UΔ)^0.6. The balances fix all three duties, so the 11-variable problem has a single feasible duty vector.',
    context: r`<p>This is the three-exchanger counterpart of <a href="hen1.html">RC01</a>, from the same heat-exchanger-network family [@floudas1999], and appears as RC02 of CEC 2020. The cold stream passes through exchangers 1, 2 and 3, whose hot streams enter at 300, 400 and 600. The decision variables are the duties \(Q_1, Q_2, Q_3\), three mean-temperature-difference variables \(\Delta_1, \Delta_2, \Delta_3\), the two intermediate cold temperatures \(T_1, T_2\) and the three hot outlet temperatures \(T_3, T_4, T_5\). The area of exchanger \(i\) is \(Q_i/(U_i\Delta_i)\) with \(U = (120, 80, 40)\). The 3-D view draws each exchanger with shell length proportional to \(\sqrt{\text{area}}\).</p>${port('RC02')}`,
    formulation: r`$$\min f = \Big(\frac{Q_1}{120\,\Delta_1}\Big)^{0.6} + \Big(\frac{Q_2}{80\,\Delta_2}\Big)^{0.6} + \Big(\frac{Q_3}{40\,\Delta_3}\Big)^{0.6}$$
$$\begin{aligned}
&Q_1 = 10^4 (T_1 - 100),\quad Q_2 = 10^4 (T_2 - T_1),\quad Q_3 = 10^4 (500 - T_2),\\
&Q_1 = 10^4 (300 - T_3),\quad Q_2 = 10^4 (400 - T_4),\quad Q_3 = 10^4 (600 - T_5),\\
&\Delta_1 \ln|T_3 - 100| - \Delta_1 \ln(300 - T_1) - T_3 - T_1 + 400 = 0,\\
&\Delta_2 \ln|T_4 - T_1| - \Delta_2 \ln|400 - T_2| - T_4 + T_1 - T_2 + 400 = 0,\\
&\Delta_3 \ln|T_5 - T_2| - \Delta_3 \ln 100 - T_5 + T_2 + 100 = 0
\end{aligned}$$
$$Q_1 \in [10^4, 8.19\times10^5],\ Q_2 \in [10^4, 1.131\times10^6],\ Q_3 \in [10^4, 2.05\times10^6],\ \Delta_i \in [0, 0.05074],\ T_1 \in [100, 200],\ T_2, T_3, T_4 \in [100, 300],\ T_5 \in [100, 400]$$`,
    constraints: r`<p>Once the six balances hold, each of the three logarithmic equations is satisfied identically. The two logarithms in each are equal, and the remaining terms cancel. The variables \(\Delta_i\) are therefore free, and since the cost decreases in each of them, all three go to their upper bound 0.05074. The balances then imply \(Q_1 + Q_2 + Q_3 = 4\times10^6\), \(Q_2 \ge 10^6\) (from \(T_4 \le 300\)) and \(Q_3 \ge 2\times10^6\) (from \(T_5 \le 400\)). The upper bounds sum to exactly \(0.819 + 1.131 + 2.05 = 4.0\) million. The only feasible duties are therefore the upper bounds themselves: \(Q = (819\,000;\ 1\,131\,000;\ 2\,050\,000)\), with \(T_1 = 181.9\), \(T_2 = 295\), \(T_3 = 218.1\), \(T_4 = 286.9\) and \(T_5 = 395\). The cost is</p>
<p>\(f^\star = \mathbf{7049.0369543}\),</p>
<p>equal to CEC 2020's best-known 7049.036954. The design is exactly feasible.</p>`,
    hard: r`<p>Once the structure is seen, there is nothing left to optimise. A black-box optimiser does not see it. It has to find a point where nine equality constraints hold simultaneously, with balances of order 10⁶ and temperature variables of order 10². The reference DE runs reach {{ref.min}} (median {{ref.median}}), which is the analytic value to the precision shown. Here DE is guided by the fact that the objective decreases towards the bounds that define the single feasible point.</p>`,
    variants: r`<p>Floudas et al. give the network with areas as variables and log-mean temperature differences [@floudas1999]. The CEC 2020 version scales the variables so that the areas disappear into \(Q/(U\Delta)\) with a very small range for \(\Delta\). The atlas follows the official code.</p>`,
    refs: ['floudas1999', 'kumar2020', 'enoppy'],
  },

  alkylation: {
    tagline: 'Set the olefin feed, acid addition, alkylate yield, acid strength, octane number, isobutane ratio and F-4 performance number of an alkylation unit. The model has seven variables and fourteen regression-based constraints.',
    context: r`<p>In a refinery alkylation unit, light olefins react with isobutane over concentrated sulfuric acid to form alkylate, a high-octane gasoline blending stock. Sauer, Colville and Burwick modelled the unit with regression equations fitted to plant data [@sauer1964], and Bracken and McCormick made the model a standard nonlinear-programming example [@bracken1968]. CEC 2020 includes a seven-variable, fourteen-constraint form as RC03. The variables are the olefin feed \(x_1\), the acid addition rate \(x_2\), the alkylate yield \(x_3\), the acid strength \(x_4\), the motor octane number \(x_5\), the external isobutane-to-olefin ratio \(x_6\) and the F-4 performance number \(x_7\). The 3-D view shows reactor, acid settler, fractionator and product tank, with pipe radius proportional to the square root of each flow.</p>${port('RC03')}`,
    formulation: r`$$\min f = -1.715\,x_1 - 0.035\,x_1x_6 - 4.0565\,x_3 - 10\,x_2 + 0.063\,x_3x_5$$
$$\begin{aligned}
g_1 &= 0.0059553571\,x_6^2x_1 + 0.88392857\,x_3 - 0.1175625\,x_6x_1 - x_1 \le 0\\
g_2 &= 1.1088\,x_1 + 0.1303533\,x_1x_6 - 0.0066033\,x_1x_6^2 - x_3 \le 0\\
g_3 &= 6.66173269\,x_6^2 + 172.39878\,x_5 - 56.596669\,x_4 - 191.20592\,x_6 - 10\,000 \le 0\\
g_4 &= 1.08702\,x_6 + 0.32175\,x_4 - 0.03762\,x_6^2 - x_5 + 56.85075 \le 0\\
&\dots\ g_5\text{–}g_{14}\ \text{(yield, acid, octane and F-4 relations, see the code)}
\end{aligned}$$
$$x_1 \in [1000, 2000],\ x_2 \in [0, 100],\ x_3 \in [2000, 4000],\ x_4, x_5 \in [0, 100],\ x_6 \in [0, 20],\ x_7 \in [0, 200]$$`,
    constraints: r`<p>The best design the atlas found has <strong>f = −4529.119739</strong>, matching CEC 2020's best-known −4529.1197395 to eight significant digits. It is strictly feasible. The optimum is degenerate: the acid addition \(x_2\) and the acid strength \(x_4\) are both zero, the olefin feed \(x_1 = 2000\) is at its upper bound, and \(x_3 = 2576.39\), \(x_5 = 58.16\), \(x_6 = 1.260\). Constraints \(g_1\), \(g_4\), \(g_5\), \(g_6\), \(g_{11}\) and \(g_{12}\) are active. On that active set the problem reduces to a search over \(x_6\) alone. \(x_3\) is pushed to the upper limit from \(g_1\), \(x_5\) to the lower limit from \(g_4\), and \(x_7\) can take any value in an interval.</p>`,
    hard: r`<p>The constraint values span ten orders of magnitude (some are of order 10⁶, others of order 1), which makes penalty methods and the atlas's total-violation measure badly scaled. The degenerate optimum lies in a narrow corner of the box. Along the way, several well-separated local optima attract the search. In the atlas's runs DE and SHADE repeatedly converged to \(f \approx -142.7\), with \(x_2 = 100\) and \(x_3 = 2000\), far from the best design. Multistart SLSQP with scaled constraints found −4529.12 from only a few of its random starts. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>The original Bracken–McCormick model has ten variables, equality constraints defining the recycle, makeup and dilution flows, and a profit objective that includes the acid cost. The CEC 2020 code is not a simple elimination of that model, and an optimum with zero acid addition and zero acid strength makes no chemical sense. Treat RC03 as a benchmark in its own right, not as a faithful plant model.</p>`,
    refs: ['sauer1964', 'bracken1968', 'kumar2020', 'enoppy'],
  },

  blendpool: {
    tagline: 'A three-component feed can go to two separation columns, a product blend or a purge. Choose every flow and every stream composition so that the product meets its 30/50/30 specification at the least column cost.',
    context: r`<p>Blending–pooling–separation problems combine the bilinear mixing of pooling problems (see <a href="haverly.html">Haverly's pooling problem</a>) with separation units whose output compositions are decisions. RC06 of CEC 2020 is the blending/pooling/separation test problem of Floudas et al. [@floudas1999]. A feed of 300 units containing one third of each of components A, B and C can be sent to column 1, to column 2, directly to the product or to a purge. Each column splits its feed into a top and a bottom stream, and each of those can go to the product, to the purge or to the other column. The product must contain 30 units of A, 50 of B and 30 of C. The cost is linear in the two column feeds. The 38 variables are 20 flows and 18 compositions. The 3-D view draws every stream as a pipe with radius proportional to \(\sqrt{\text{flow}}\), tinted by its composition.</p>${port('RC06', ' (the equality constraints agree as a set; enoppy lists them in another order)')}`,
    formulation: r`$$\min f = 0.9979 + 0.00432\,F_{C1} + 0.01517\,F_{C2},\qquad F_{C1} = x_5,\ F_{C2} = x_{13}$$
$$\begin{aligned}
&\text{splits: } x_1 + x_2 + x_3 + x_4 = 300,\quad x_6 = x_7 + x_8,\quad x_9 = x_{10} + x_{11} + x_{12},\ \dots\\
&\text{component balances (bilinear): } x_5 x_{21} = x_6 x_{22} + x_9 x_{23},\ \dots,\quad \tfrac{1}{3}x_1 + x_{15}x_{31} = x_5 x_{21},\ \dots\\
&\text{product specification: } \tfrac13 x_3 + x_7 x_{22} + x_{11} x_{23} + x_{16} x_{31} + x_{19} x_{32} = 30\ (\text{A}),\ 50\ (\text{B}),\ 30\ (\text{C})\\
&\text{compositions sum to one; six sharp-split conditions fix selected compositions to zero}
\end{aligned}$$`,
    table: r`<p class="gap">All 32 constraints are equalities. Flows have upper bounds of 90 or 150 and compositions of 0.5, 1 or 1.2, as given in <code>Cal_par.m</code>.</p>`,
    constraints: r`<p>Multistart SLSQP from random starts reached <strong>f = 1.8639</strong> in both seeds tried, with all equalities satisfied to 10⁻¹³. The structure of the solution is simple. Column 1 takes 60 units of feed and splits them into pure A at the top (20 units, purged) and a 50/50 B–C mixture at the bottom (40 units). That mixture feeds column 2, which separates it into pure B (20 units, to the product) and pure C (20 units, purged). The product is completed with 90 units of untreated feed, and the remaining 150 units of feed are purged. The cost is \(0.9979 + 0.00432\cdot60 + 0.01517\cdot40 = 1.8639\). CEC 2020 lists 1.8638304. That value is lower by 7×10⁻⁵, which is consistent with using the 10⁻⁴ equality tolerance rather than an exactly feasible design.</p>`,
    hard: r`<p>With 32 bilinear equalities in 38 variables, the feasible set has dimension six and is curved. None of the 25 reference DE runs found a design within the 10⁻⁴ equality tolerance. A gradient-based local solver started at random points converged on its first few tries, because once the equalities are met the objective is linear in two flows. This is a case where the benchmark tests constraint handling far more than global search.</p>`,
    variants: r`<p>Problems of this family appear in Floudas et al. with several feeds and products [@floudas1999]. The CEC 2020 instance has one feed and one product specification. The enoppy class implements the same equalities in a different order.</p>`,
    refs: ['floudas1999', 'haverly1978', 'kumar2020', 'enoppy'],
  },

  nonsharpsep: {
    tagline: 'Separate propane, isobutane and n-butane in a two-column superstructure with nonsharp splits. There are 48 variables and 38 bilinear equalities, and the column cost depends on the key-component recoveries.',
    context: r`<p>Nonsharp separation allows a column to let some of each component through to both top and bottom. It can be cheaper than separating every component completely. The propane–isobutane–n-butane separation is one of the bilinear test problems of Floudas et al. [@floudas1999], next to the <a href="blendpool.html">blending–pooling–separation</a> problem, and appears as RC07 of CEC 2020. The superstructure is the same as in <a href="blendpool.html">RC06</a>. A 300-unit feed, one third of each component, can go to either column, to the product or to a purge, and both column products can go to the product, the purge or the other column. In this problem the cost of each column is a linear function of its feed multiplied by a recovery-dependent factor. Recoveries of the light and heavy keys have lower bounds of 0.85.</p>${port('RC07', ' (the equality constraints agree as a set; enoppy lists them in another order)')}`,
    formulation: r`$$\min f = \sum_{k=1}^{2}\Big[c_{1k} + \big(c_{2k} + c_{3k}\,r_{k,1} + c_{4k}\,r_{k,2} + c_{5k}\,s_{k,1} + c_{6k}\,s_{k,2}\big)F_k\Big]$$
$$F_1 = x_5,\ F_2 = x_{13};\quad (r_{1,1}, r_{1,2}, s_{1,1}, s_{1,2}) = (x_{24}, x_{28}, x_{33}, x_{34}),\ (r_{2,1}, r_{2,2}, s_{2,1}, s_{2,2}) = (x_{26}, x_{31}, x_{38}, x_{39})$$
$$\text{s.t. 38 equalities: flow splits, component flows } (x_{25} = x_5 x_{33},\ \dots),\ \text{recovery definitions, product spec } 30/50/30$$
$$x_{24}, x_{26}, x_{28}, x_{31} \in [0.849999, 1],\ \text{other bounds as in Cal_par.m}$$`,
    table: r`<p class="gap">The cost coefficients are \(c_{\cdot 1} = (0.23947, -0.0139904, 0.0093514, 0.0077308, -0.0005719, 0.0042656)\) for column 1 and \(c_{\cdot 2} = (0.75835, -0.0661588, 0.0338147, 0.0373349, 0.0016371, 0.0288996)\) for column 2.</p>`,
    constraints: r`<p>Multistart SLSQP on the official code reached <strong>f = 1.5670669</strong> from two independent sets of random starts. All 38 equalities hold to 4×10⁻¹⁵ and every variable is within its bounds. This is <strong>26 % below</strong> CEC 2020's listed best-known value of 2.1158627569. The listed value is therefore not the optimum of the problem as coded. At the atlas design no feed goes directly to column 1. Column 2 receives 85.7 units of feed, and its top product (57.1 units) is sent to column 1. The product blend takes 77.1 units of untreated feed, and 137.1 units are purged.</p>`,
    hard: r`<p>With 48 variables and 38 bilinear equalities, the feasible set has dimension ten. None of the 25 reference DE runs found a design within the 10⁻⁴ equality tolerance. The large gap between the atlas's value and the listed one shows that published results on this problem were obtained either under a different reading of the model or far from the optimum.</p>`,
    variants: r`<p>The CEC 2020 paper and code agree on this problem, and the enoppy implementation agrees with both. Before comparing results with those in the literature, check that the same bounds are used. The lower bound 0.849999 on the four recovery variables in particular matters.</p>`,
    refs: ['floudas1999', 'kumar2020', 'enoppy'],
  },

  processsynth1: {
    tagline: 'The smallest mixed-integer process-synthesis problem: one continuous flow and one yes/no unit selection, two nonlinear constraints, and an optimum that can be found by hand.',
    context: r`<p>Process synthesis selects which units of a superstructure to build (binary variables) and how to operate them (continuous variables). Kocis and Grossmann used a set of small examples of this kind to test MINLP algorithms [@kocis1988], and Floudas gives them as textbook exercises [@floudas1995]. CEC 2020 includes them as RC08–RC12. RC08 has one continuous variable \(x\) and one binary \(y\). The 3-D view shows the objective over \((x, y)\), with the infeasible region shaded.</p>${port('RC08', r` (at points where \(y\) is already 0 or 1; the official code rounds \(y\), enoppy does not)`)}`,
    formulation: r`$$\min f = 2x + y\qquad\text{s.t.}\quad 1.25 - x^2 - y \le 0,\quad x + y \le 1.6,\qquad x \in [0, 1.6],\ y \in \{0, 1\}$$`,
    table: r`<p class="gap">In the official code \(y\) is a real variable on \([-0.51, 1.49]\) that is rounded to the nearest integer. The atlas uses \([0, 1]\) with integer snapping, which gives the same two values.</p>`,
    constraints: r`<p>With \(y = 1\) the first constraint needs \(x \ge 0.5\), so \(f = 2\) at \(x = 0.5\). With \(y = 0\) it needs \(x \ge \sqrt{1.25} = 1.118\), giving \(f = 2.236\). The optimum is <strong>f = 2</strong> at \((x, y) = (0.5, 1)\), equal to CEC 2020's best-known value. The first constraint is active; the second has a slack of 0.1.</p>`,
    hard: r`<p>The problem is easy. It is mainly useful for checking that an optimiser handles the rounding of integer variables correctly. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>enoppy uses bounds \([0, 1.99]\) for \(y\) and does not round, so its feasible set contains fractional \(y\). With \(y\) continuous the optimum is lower, so results from that implementation are not comparable.</p>`,
    refs: ['kocis1988', 'floudas1995', 'kumar2020', 'enoppy'],
  },

  processsynth2: {
    tagline: 'Three variables, one binary unit selection, an exponential equality and a linear inequality. The best-known value in CEC 2020 is reached only by using the equality tolerance.',
    context: r`<p>RC09 of CEC 2020 is a second small process-synthesis example of the Kocis–Grossmann type [@kocis1988; @floudas1995]. It has two continuous flows \(x_1, x_2\) linked by an exponential conversion relation and a binary \(y\) that decides whether a unit is installed. The 3-D view shows the objective over \((x_1, x_2)\) at the current \(y\).</p>${port('RC09', r` (at points where \(y\) is already 0 or 1)`)}`,
    formulation: r`$$\min f = -y + 2x_1 + x_2\qquad\text{s.t.}\quad h: x_1 - 2e^{-x_2} = 0,\quad g: -x_1 + x_2 + y \le 0$$
$$x_1, x_2 \in [0.5, 1.4],\quad y \in \{0, 1\}$$`,
    constraints: r`<p>With \(y = 1\) the inequality requires \(x_1 \ge x_2 + 1 \ge 1.5\), which is outside the bounds, so the unit cannot be installed. With \(y = 0\) the inequality is \(x_2 \le x_1 = 2e^{-x_2}\). The objective \(4e^{-x_2} + x_2\) decreases up to \(x_2 = \ln 4\), so the inequality is active. The optimum is at the root \(t = 0.8526055\) of \(t = 2e^{-t}\), where \(x_1 = x_2 = t\) and</p>
<p>\(f^\star = 3t = \mathbf{2.5578165}\).</p>
<p>CEC 2020 lists 2.5576546. That value is lower by 1.6×10⁻⁴, the gain from violating \(h\) by the permitted 10⁻⁴. The atlas reports the exactly feasible value.</p>`,
    hard: r`<p>The problem is easy, but an equality tolerance of 10⁻⁴ is large compared with the differences between competing algorithms. With the tolerance, every good optimiser reports 2.55765; without it, 2.55782. Comparisons should use the same tolerance. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>enoppy does not round \(y\), which lets \(y\) take fractional values between the bounds.</p>`,
    refs: ['kocis1988', 'floudas1995', 'kumar2020', 'enoppy'],
  },

  flowsheet: {
    tagline: 'A three-variable flowsheet problem with one binary unit. The exponential constraint sets the optimum, which can be written in closed form.',
    context: r`<p>RC10 of CEC 2020 is a small process-flowsheeting example with two continuous variables and one binary [@floudas1995]. The binary decides whether a unit is in service; the continuous variables are subject to an exponential and two linear constraints. The 3-D view shows the objective over \((x_1, x_2)\) at the current value of \(y\).</p>${port('RC10', r` (at points where \(y\) is already 0 or 1)`)}`,
    formulation: r`$$\min f = -0.7y + 5(x_1 - 0.5)^2 + 0.8$$
$$\text{s.t.}\quad -e^{x_1 - 0.2} - x_2 \le 0,\quad x_2 + 1.1y \le -1,\quad x_1 - y \le 0.2,\qquad x_1 \in [0.2, 1],\ x_2 \in [-2.22554, -1],\ y \in \{0, 1\}$$`,
    constraints: r`<p>With \(y = 1\) the second constraint gives \(x_2 \le -2.1\), and the first then needs \(e^{x_1 - 0.2} \ge 2.1\), i.e. \(x_1 \ge 0.2 + \ln 2.1 = 0.94194\). The objective increases in \(x_1\) beyond 0.5, so this bound is active. This gives \(f = 0.1 + 5(\ln 2.1 - 0.3)^2 = \mathbf{1.0765431}\). With \(y = 0\), \(x_1 \le 0.2\) and \(f \ge 1.25\). The optimum therefore installs the unit and matches CEC 2020's best-known 1.0765430833. The lower bound \(-2.22554\) on \(x_2\) is chosen just below \(-2.1\), leaving a thin feasible strip.</p>`,
    hard: r`<p>The feasible region for \(y = 1\) is a narrow band (\(x_2\) between −2.22554 and −2.1), so random initial populations often contain no feasible point for that branch. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>The official code and enoppy agree. enoppy does not round the binary variable.</p>`,
    refs: ['floudas1995', 'kumar2020', 'enoppy'],
  },

  tworeactor: {
    tagline: 'Choose one of two candidate reactors, its volume and its feed so that exactly 10 units of product are made at least cost. The mixed-integer problem has four equality constraints and a closed-form optimum.',
    context: r`<p>The two-reactor problem is a standard MINLP example [@floudas1995] and appears as RC11 of CEC 2020. A feed \(x\) is split between two candidate reactors with volumes \(v_1, v_2\). A reactor of volume \(v_i\) converts its feed \(x_i\) to product \(z_i = c_i(1 - e^{-k_i v_i})x_i\), with \((c, k) = (0.9, 0.5)\) for reactor 1 and \((0.8, 0.4)\) for reactor 2. Binaries \(y_1, y_2\) select the reactors, exactly one must be built, and the plant must make 10 units of product. The 3-D view shows both reactors, fading the one not built, and colours each by its conversion.</p>${portOnly('RC11', r`The enoppy class <code>TwoReactorProblem</code> cannot be used as an oracle: its objective indexes <code>x[7]</code> in a seven-dimensional vector and raises an error. The atlas implementation was checked against the paper's formulation by hand.`)}`,
    formulation: r`$$\min f = 7.5y_1 + 5.5y_2 + 7v_1 + 6v_2 + 5x$$
$$\begin{aligned}
&z_1 = 0.9(1 - e^{-0.5v_1})x_1,\quad z_2 = 0.8(1 - e^{-0.4v_2})x_2\\
&h: y_1 + y_2 = 1,\quad z_1 + z_2 = 10,\quad x_1 + x_2 = x,\quad z_1y_1 + z_2y_2 = 10\\
&g: v_1 \le 10y_1,\quad v_2 \le 10y_2,\quad x_1 \le 20y_1,\quad x_2 \le 20y_2
\end{aligned}$$
$$x_1, x_2 \in [0, 20],\ v_1, v_2 \in [0, 10],\ x \in [0, 40],\ y_1, y_2 \in \{0, 1\}$$`,
    constraints: r`<p>Each choice of reactor gives a one-dimensional problem. With reactor 1 built, \(x = x_1 = 10/(0.9(1 - e^{-0.5v_1}))\) and \(f = 7.5 + 7v_1 + 5x\). It is minimised at \(v_1 = 3.51424\), where \(x = 13.4280\) and \(f = 99.2396351\). Reactor 2 gives at best 107.376. The optimum is therefore</p>
<p>\(f^\star = \mathbf{99.2396351}\) with \(y = (1, 0)\), \(v_1 = 3.51424\) and \(x_1 = x = 13.4280\),</p>
<p>exactly feasible. CEC 2020 lists 99.2384637. That value is lower by 1.2×10⁻³, which is consistent with using the 10⁻⁴ tolerance on the two product equalities.</p>`,
    hard: r`<p>Two of the four equalities are nonlinear, and one contains the binaries, so the feasible set for each reactor choice is a curve. Rounding the binaries in the official code means that half of the search box (\(y_1 = y_2 = 0\) or \(1\)) violates \(h_1\) by a whole unit. None of the 25 reference DE runs found a design within the equality tolerance.</p>`,
    variants: r`<p>Textbook versions of the two-reactor problem differ in costs and conversions. Compare results only with the same coefficients.</p>`,
    refs: ['floudas1995', 'kumar2020'],
  },

  processsynth7: {
    tagline: 'Three continuous and four binary variables, nine nonlinear constraints, and a typo in the official code that changes an exponent from 2 to 22.',
    context: r`<p>RC12 of CEC 2020 is a seven-variable MINLP test problem from the process-synthesis literature [@floudas1995]. Three continuous variables and four binaries, each selecting a process unit, must satisfy nine nonlinear constraints. The 3-D view shows the objective over \((x_1, x_2)\) with the other variables fixed; the surface is rebuilt whenever a binary changes.</p>${portOnly('RC12', r`enoppy implements the paper's exponent 2 in the last term of the objective, so at random points the two implementations differ in \(f\) (by up to 10³⁹, because \(x_1\) may reach 100). All nine constraints agree to machine precision.`)}`,
    formulation: r`$$\min f = (y_1 - 1)^2 + (y_2 - 1)^2 + (y_3 - 1)^2 - \ln(y_4 + 1) + (x_1 - 1)^{22} + (x_2 - 2)^2 + (x_3 - 3)^2$$
$$\begin{aligned}
&x_1 + x_2 + x_3 + y_1 + y_2 + y_3 \le 5,\quad y_3^2 + x_1^2 + x_2^2 + x_3^2 \le 5.5,\\
&x_1 + y_1 \le 1.2,\quad x_2 + y_2 \le 1.8,\quad x_3 + y_3 \le 2.5,\quad x_1 + y_4 \le 1.2,\\
&y_2^2 + x_2^2 \le 1.64,\quad y_3^2 + x_3^2 \le 4.25,\quad y_2^2 + x_3^2 \le 4.64,\qquad x_i \in [0, 100],\ y_j \in \{0, 1\}
\end{aligned}$$`,
    table: r`<p class="gap">The exponent 22 in \((x_1 - 1)^{22}\) appears in the official code. The CEC 2020 paper has 2. Because \(x_1 \le 1.2\) at any feasible point, the typo affects the objective only slightly, but it does change the optimum.</p>`,
    constraints: r`<p>The atlas reaches <strong>f = 2.9248306</strong> at \(y = (1, 0, 0, 1)\), \(x = (0.1983, 1.2806, 1.9547)\), equal to CEC 2020's best-known 2.9248305537. Enumerating all 16 binary combinations with a local solver for each confirms that it is the optimum of the code's objective. The constraints \(y_3^2 + x_1^2 + x_2^2 + x_3^2 \le 5.5\) and \(y_2^2 + x_2^2 \le 1.64\) are active. With the paper's exponent 2 the same enumeration gives \(f = 3.5574613\) at \(y = (1, 0, 0, 1)\), \(x = (0.2, 1.2806, 1.9545)\). There \(x_1 + y_4 \le 1.2\) is also active.</p>`,
    hard: r`<p>Only 16 binary combinations exist, so the integer part is small. The continuous part is a convex problem for each fixed combination. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Results obtained with the paper's formulation (exponent 2), such as those from enoppy, have an optimum of 3.5574613, not 2.9248306. Report which version was used.</p>`,
    refs: ['floudas1995', 'kumar2020', 'enoppy'],
  },

  processdesign: {
    tagline: "A mixed-integer variant of Himmelblau's process-design problem in which the objective's sign is reversed and two variables are integers.",
    context: r`<p>RC13 of CEC 2020 is labelled "process design". Its coefficients are those of <a href="himmelblau.html">Himmelblau's nonlinear problem</a> [@himmelblau1972], but the variables are reordered, two of them (\(y_1 \in \{78, \dots, 102\}\), \(y_2 \in \{33, \dots, 45\}\)) are integers, and only the upper limits of the three bands are kept. The objective in the official code is the negative of Himmelblau's cost, so it rewards what Himmelblau's problem penalises. The 3-D view shows the objective over \((x_1, x_3)\) at the current integers.</p>${port('RC13')}`,
    formulation: r`$$\min f = -5.357854\,x_1^2 - 0.835689\,y_1x_3 - 37.29329\,y_1 + 40\,792.141$$
$$\begin{aligned}
85.334407 + 0.0056858\,y_2x_3 + 0.0006262\,y_1x_2 - 0.0022053\,y_1^2x_3 &\le 92\\
80.51249 + 0.0071317\,y_2x_3 + 0.0029955\,y_1x_2 + 0.0021813\,x_1^2 &\le 110\\
9.300961 + 0.0047026\,y_1x_2 + 0.0012547\,y_1x_1 + 0.0019085\,x_1x_2 &\le 25
\end{aligned}$$
$$x_1, x_2, x_3 \in [27, 45],\quad y_1 \in \{78, \dots, 102\},\quad y_2 \in \{33, \dots, 45\}$$`,
    table: r`<p class="gap">The official code has \(y_1^2x_3\) in the first constraint, where Himmelblau's problem has a product of two different variables. The atlas follows the code, for which CEC 2020 reports its best-known value.</p>`,
    constraints: r`<p>Enumerating the 325 integer pairs with a local solver for the three continuous variables gives <strong>f = 26 887.4222</strong> at \(y_1 = 78\) (its lower bound), \(x_2 = 27\) (lower bound), \(x_3 = 45\) (upper bound) and \(x_1 = 38.7919\). The third constraint is active. \(y_2\) has no effect on the objective and does not bind, so several values of \(y_2\) give the same design (the atlas's reference design has \(y_2 = 39\)). CEC 2020 lists 2.6887×10⁴, the same value rounded.</p>`,
    hard: r`<p>The problem is easy for DE. The objective is dominated by the term in \(y_1\), which pushes \(y_1\) to its lower bound, and the single active constraint fixes \(x_1\). The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Because the sign of the objective and some terms differ from Himmelblau's problem, RC13 results cannot be compared with g04 results.</p>`,
    refs: ['himmelblau1972', 'kumar2020', 'enoppy'],
  },

  batchplant: {
    tagline: 'Size the equipment of a three-stage batch plant that makes two products: the number of parallel units per stage, their volumes, the cycle times and the batch sizes, within a 6000-hour horizon.',
    context: r`<p>Multiproduct batch plants process several products in sequence on shared equipment. The design problem chooses how many parallel units to install at each stage and how large they are. Grossmann and Sargent formulated it as a mixed-integer nonlinear program with a power-law equipment cost [@grossmann1979]. RC14 of CEC 2020 has three stages and two products. Product A (40 000 kg) needs size factors 2, 3, 4 L/kg and processing times 8, 20, 8 h. Product B (20 000 kg) needs 4, 6, 3 L/kg and 16, 4, 4 h. The 3-D view shows the parallel units of each stage (radius ∝ ∛V) and colours each by how full its largest batch leaves it.</p>${portOnly('RC14', r`enoppy implements the volume constraints of the paper (see below), so its 13 inequalities differ from the 10 of the official code. The objective and the other constraints agree to machine precision.`)}`,
    formulation: r`$$\min f = 250\sum_{j=1}^{3} N_j V_j^{0.6}$$
$$\frac{Q_A T_{LA}}{B_A} + \frac{Q_B T_{LB}}{B_B} \le 6000,\qquad S_{Aj}B_A + S_{Bj}B_B \le V_j,\qquad t_{ij} \le N_j T_{Li}$$
$$N_j \in \{1, 2, 3\},\ V_j \in [250, 2500],\ T_{LA} \in [6, 20],\ T_{LB} \in [4, 16],\ B_A \in [40, 700],\ B_B \in [10, 450]$$`,
    table: r`<p class="gap">The official code requires each unit to hold <em>both</em> products' batches at once, \(S_{Aj}B_A + S_{Bj}B_B \le V_j\). In the paper and in the original model each product is processed separately, \(S_{ij}B_i \le V_j\) for each \(i\).</p>`,
    constraints: r`<p>Enumerating the 27 unit-count combinations with a local solver for the seven continuous variables gives <strong>f = 53 638.9427</strong>, equal to CEC 2020's best-known 53 638.942722. One unit per stage is optimal. The volumes are \(V = (963.1, 1444.7, 1309.8)\) L, the cycle times \(T_L = (20, 16)\) h are at their upper bounds, and the batches are \(B = (235.0, 123.3)\) kg. The horizon and all three volume constraints are active. Under the paper's per-product volume constraints the optimum would be 38 499.47, with \(V = (480, 720, 960)\) L and \(B = (240, 120)\) kg.</p>`,
    hard: r`<p>The integer variables create 27 separate continuous problems with very different costs, and the best one is not the one DE finds most easily. All 25 reference DE runs ended at about 58 505.5, with two units in the first two stages. This is a local optimum 9 % worse than the best design. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Because the official code and enoppy implement different volume constraints, their optima differ by 39 %. Report which form was used.</p>`,
    refs: ['grossmann1979', 'kumar2020', 'enoppy'],
  },

  refrigeration: {
    tagline: 'A 14-variable signomial model of an industrial refrigeration system, with 15 inequality constraints. The optimum puts eight variables on their lower bound.',
    context: r`<p>Paul and Tay modelled the design of an industrial refrigeration system as a generalised geometric program [@paul1987]. The cost is a sum of 15 positive power-law terms, and the 15 inequality constraints are signomials (one of them has a negative term). RC16 of CEC 2020 uses this model; it is also in the GAMS NOA library. The atlas labels the variables \(x_1\)–\(x_{14}\), as the CEC code does. The 3-D view shows \(\log f\) over \((x_1, x_2)\) with the other twelve variables fixed.</p>${port('RC16')}`,
    formulation: r`$$\begin{aligned}
\min f ={}& 63\,098.88\,x_2x_4x_{12} + 5441.5\,x_2^2x_{12} + 115\,055.5\,x_2^{1.664}x_6 + 6172.27\,x_2^2x_6 + 63\,098.88\,x_1x_3x_{11}\\
&+ 5441.5\,x_1^2x_{11} + 115\,055.5\,x_1^{1.664}x_5 + 6172.27\,x_1^2x_5 + 140.53\,x_1x_{11} + 281.29\,x_3x_{11} + 70.26\,x_1^2\\
&+ 281.29\,x_1x_3 + 281.29\,x_3^2 + 14\,437\,\frac{x_8^{1.8812}x_{12}^{0.3424}x_{10}x_1^2x_7}{x_9x_{14}} + 20\,470.2\,x_7^{2.893}x_{11}^{0.316}x_1^2
\end{aligned}$$
$$\text{s.t. 15 signomial inequalities } (1.524/x_7 \le 1,\ 1.524/x_8 \le 1,\ \dots,\ x_{12}/x_{11} \le 1),\qquad x_i \in [0.001, 5]$$`,
    constraints: r`<p>Multistart SLSQP gives <strong>f = 0.03221300</strong>, matching CEC 2020's best-known 0.032213000814. The design is strictly feasible. At this design \(x_1\)–\(x_6\), \(x_{11}\) and \(x_{12}\) are all at their lower bound 0.001. \(x_7 = x_8 = 1.524\) are set by the first two constraints, \(x_9 = 5\) is at its upper bound, and \(x_{10} = 2\). Constraints 1, 2, 5, 11, 14 and 15 are active. Most of the cost terms vanish at the bounds, and the two remaining terms in \(x_7\) and \(x_8\) dominate.</p>`,
    hard: r`<p>Because the cost is a sum of positive terms that vanish as variables approach zero, the optimum lies in a corner of the box where several variables meet their lower bounds. Constraints with negative exponents become very steep there. DE gets within 10⁻⁷ of the best design. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>The GAMS NOA model and enoppy implement the same equations as the official code.</p>`,
    refs: ['paul1987', 'kumar2020', 'enoppy'],
  },

  topology: {
    tagline: "A 3 × 10 density-based layout from Sigmund's 99-line code. CEC 2020 drops the volume constraint, so the all-solid design is optimal and the 30 constraints can never be violated.",
    context: r`<p>Topology optimisation decides where material should be placed in a design domain. In the SIMP approach each finite element has a density \(\rho_e \in (0, 1]\) and a stiffness \(\rho_e^3 E\) [@bendsoe2003]. Sigmund's 99-line MATLAB code made the method widely known [@sigmund2001]. RC33 of CEC 2020 uses the finite-element routine of that code on a mesh of 3 × 10 square elements. The left edge is clamped, and a downward load of 10⁴ acts at the bottom-right node. The objective is the compliance \(c = F^{\mathsf T}U\), and the 30 constraints require the filtered sensitivities \(\partial c/\partial\rho_e\) to be non-positive. The 3-D view shows each element as a slab whose height and colour give its density, with the deformed mesh drawn above it.</p>${portOnly('RC33', r`enoppy has no RC33 class. The atlas implementation was checked against an independent dense-matrix NumPy implementation at five random density fields. Compliance and all 30 filtered sensitivities agree to 2×10⁻¹³ relative error.`)}`,
    formulation: r`$$\min_{\rho} c(\rho) = F^{\mathsf T} U,\qquad K(\rho)U = F,\qquad K(\rho) = \sum_{e=1}^{30} \rho_e^3 K_e$$
$$g_e = \widehat{\frac{\partial c}{\partial \rho_e}} = \frac{\sum_f H_{ef}\,\rho_f\,\partial c/\partial\rho_f}{\rho_e \sum_f H_{ef}} \le 0,\qquad H_{ef} = \max(0,\ 1.5 - \operatorname{dist}(e, f)),\qquad \rho_e \in [0.001, 1]$$
$$E = 2.06\times10^8,\ \nu = 0.3,\ F = -10^4 \text{ at the last degree of freedom}$$`,
    table: r`<p class="gap">The variable vector fills the 10 × 3 density array column by column: \(\rho_1\)–\(\rho_{10}\) form the column of elements at the clamped edge.</p>`,
    constraints: r`<p>The constraints are never active, or even close to it. For any density field, \(\partial c/\partial\rho_e = -3\rho_e^2\,U_e^{\mathsf T}K_eU_e \le 0\), because element strain energies are non-negative. The filter forms a positive weighted average of such terms, so every \(g_e\) is non-positive at every point of the box. And because the stiffness matrix increases in every density, compliance decreases in every density. With no volume limit, the best layout is therefore to make every element solid:</p>
<p>\(\rho^\star = (1, \dots, 1)\), \(f^\star = \mathbf{2.6393465}\),</p>
<p>equal to CEC 2020's best-known 2.6393464970. At this design the largest \(g_e\) is −7.4×10⁻⁴.</p>`,
    hard: r`<p>The problem is hard only in appearance. It is unconstrained in practice and monotone in every variable, so any method that pushes variables towards their upper bounds solves it. The cost of each evaluation (a finite-element solve with 66 free degrees of freedom) is the only real difficulty. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Standard minimum-compliance problems add a volume constraint \(\sum_e \rho_e \le V^\ast\) (for example half the domain), and without it the problem has no meaning as a layout problem. A benchmark that tests topology optimisation should include that constraint. The filtered sensitivities are the input to Sigmund's optimality-criteria update, not design constraints.</p>`,
    refs: ['sigmund2001', 'bendsoe2003', 'kumar2020'],
  },
};
