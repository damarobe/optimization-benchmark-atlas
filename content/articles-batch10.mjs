// Articles added in v1.11 (batch 10): nine water-distribution design problems of Wang et al. (2015), in the form
// distributed with the MOEA Framework RealWorldBenchmarks (Zatarain Salazar et al. 2025).
const r = String.raw;
const port = (key) => r`<p class="note cyan">The model is a port of the <code>${key}</code> block of the Exeter benchmark code (<code>models.c</code>, Wang et al. [@wang2015wds]) as distributed with the MOEA Framework RealWorldBenchmarks [@zatarain2025]. The network data were read from the distributed EPANET input file with the EPANET 2.00.12 toolkit. The hydraulics are the atlas's own global-gradient solver [@todini1988]; EPANET [@rossman2000] served only as an offline oracle. At 30–40 random designs the atlas reproduces the Exeter program's cost to 3×10⁻⁷ (single-precision arithmetic in the C code), its resilience to 2×10⁻⁶, and its feasible/infeasible verdict in every case.</p>`;
const common = r`<p>The single objective is the capital cost of the design, in millions, exactly as the first objective of the Exeter code. The second Exeter objective, the network resilience of Prasad and Park [@prasad2004], is computed for every design and shown in the 3-D lab:</p>
$$I_n = \frac{\sum_j U_j\,q_j\,(H_j - H_j^{\min})}{\sum_r Q_r H_r + \sum_p P_p/\gamma - \sum_j q_j H_j^{\min}},\qquad U_j = \frac{\sum_{i \in j} D_i}{n_j \max_{i \in j} D_i}$$
<p>where \(q_j\) and \(H_j\) are demand and head at junction \(j\), \(Q_r, H_r\) outflow and head of reservoir \(r\), \(P_p\) the power of pump \(p\), and \(U_j\) the diameter uniformity of the \(n_j\) open pipes meeting at \(j\). Heads come from a steady-state solution of mass balance at every junction and the Hazen–Williams law in every pipe, \(h = 10.667\,L\,Q^{1.852}/(C^{1.852}D^{4.871})\) in SI units (EPANET's coefficient).</p>`;
const lab = r`<p>The 3-D view places every junction at its map coordinates and (exaggerated) elevation. A stem rises to the hydraulic grade line, and the disc on top is coloured by the margin over the governing pressure or head limit (dark red where a limit is violated). Pipe radius is proportional to diameter, pipe colour shows the flow velocity, and tracer beads move with the flow.</p>`;
const constr = r`<p>The Exeter code returns one constraint, the sum of all pressure (and, where present, velocity) violations plus EPANET's warning code. The atlas lists each limit as its own inequality \(g_i \le 0\). The feasible sets are identical: the sum of the positive parts of the atlas constraints is zero exactly when the Exeter constraint is zero. The two differ only in the size of the violation reported for infeasible designs, because EPANET adds its warning code (6 for negative pressures) to the sum.</p>`;
const solver = r`<p>The atlas solves the hydraulic equations to a relative flow change of 10⁻⁸. EPANET stops at 10⁻³ (the <code>Accuracy</code> option of the input files), so in small-diameter pipes its flows can differ from the converged solution by several per cent and its heads by a few centimetres. Designs whose tightest margin is smaller than that can be judged differently by the two codes. Every best design reported here was also evaluated by the Exeter program with EPANET, and it returned a violation of zero for each.</p>`;

export default {
  wdstrn: {
    tagline: 'Rehabilitate a 17-pipe network fed by two reservoirs: choose five new pipes and, for three old ones, whether to keep, clean or duplicate them, so that three demand cases are met at least cost.',
    context: r`<p>The two-reservoir network of Gessler [@gessler1985] is a rehabilitation problem. Six existing pipes are fixed, three old pipes (1, 4 and 5, Hazen–Williams C = 75–80) can be left alone, cleaned (C restored to 120) or paralleled by a new pipe, and five new pipes (6, 8, 11, 13 and 14) must be sized from eight diameters. The design must meet three demand cases, each with its own minimum pressures at the ten junctions. Wang et al. included it as the smallest of their twelve benchmark problems [@wang2015wds].</p>${lab}${port('TRN')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\Big[\sum_{i \in \text{new}} c(D_i)L_i + \sum_{j \in \text{old}} \big(\mathbb 1_{\text{clean}}\,c^{\text{clean}}_j L_j + \mathbb 1_{\text{dup}}\,c(D^{\text{dup}}_j)L^{\text{dup}}_j\big)\Big]$$
$$\text{s.t. } p_{j,c}(\mathbf x) \ge p^{\min}_{j,c}\quad \text{for the 10 junctions and 3 demand cases } c$$
$$x_{1..5} \in \{0, \dots, 7\}\ \text{(diameters 152–509 mm)},\qquad x_{6..8} \in \{0: \text{keep},\ 1: \text{clean},\ 2\text{–}7: \text{duplicate with 152–407 mm}\}$$`,
    table: r`<p class="gap">New-pipe costs are 49.54–264.1 \$/m for 152–509 mm; cleaning costs 60.7, 55.12 and 55.12 \$/m for pipes 1, 4 and 5. Case 1 is the average day (minimum pressures 17.6–35.2 m); cases 2 and 3 are fire flows of 82.03 L/s at node 6 and 50.48 L/s at node 12, with minimum pressures of 14.09 m (10.57 m at the fire node). The Exeter code decodes the last three variables with eight options each, as the MOEA Framework declares them, so a duplicate can be at most 407 mm.</p>${common}`,
    constraints: r`${constr}<p>The best design the atlas found costs <strong>f = 1.750103 M\$</strong>, equal to the minimum cost of Wang et al.'s best-known Pareto front (1.7501031). New pipes 6, 8, 11, 13 and 14 get 305, 203, 254, 152 and 203 mm. Pipe 4 is duplicated with a 356 mm pipe, and pipes 1 and 5 are left alone. The tightest margin over all three cases is 1.95 m. The design has resilience 0.1490. ${solver}</p>`,
    hard: r`<p>With 8⁸ ≈ 1.7×10⁷ designs the problem could in principle be enumerated. Three demand cases triple the hydraulic work per evaluation. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Some literature versions allow more duplication diameters or cleaning of every old pipe. Costs and minimum pressures also differ between papers. Compare only results for the same coding.</p>`,
    refs: ['gessler1985', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdstln: {
    tagline: "Alperovits and Shamir's two-loop network: choose one of 14 diameters for each of eight pipes so that six junctions keep 30 m of pressure, at least cost.",
    context: r`<p>The two-loop network [@alperovits1977] is the best-known test case in water-distribution design. A reservoir at 210 m feeds six junctions at 150–165 m through eight 1000 m pipes (C = 130) that form two loops; the total demand is 1120 m³/h. Every pipe is new and takes one of 14 commercial diameters from 1 to 24 inches.</p>${lab}${port('TLN')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{8} c(D_i)\,L_i,\qquad \text{s.t. } p_j \ge 30\ \text{m},\ j = 2, \dots, 7$$
$$D_i \in \{1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24\}\ \text{in},\qquad c = \{2, 5, 8, 11, 16, 23, 32, 50, 60, 90, 130, 170, 300, 550\}\ \$/\text{m}$$`,
    table: common,
    constraints: r`${constr}<p>The best design costs <strong>f = 0.419 M\$</strong> (419 000 \$), the value found throughout the literature. The diameters are 18, 10, 16, 4, 16, 10, 10 and 1 inches for pipes 1–8. Pipe 8 carries only 0.56 m³/h: at 1 inch it is effectively removed, and the network becomes a tree. The tightest margins are 0.45 m at node 6 and 0.46 m at node 3. The design has resilience 0.1535. ${solver}</p>`,
    hard: r`<p>There are 14⁸ ≈ 1.5×10⁹ designs. Good designs are rare: most cheap designs violate a pressure limit, and most feasible ones are expensive. The optimum is also a nearly tree-shaped network, which a resilience-maximising designer would avoid. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Early papers used different Hazen–Williams coefficients and split pipes into segments of two diameters (a continuous relaxation), which gives costs below 419 000. With EPANET's coefficient and one diameter per pipe, 419 000 is the accepted optimum.</p>`,
    refs: ['alperovits1977', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdsbak: {
    tagline: 'Expand the BakRyun network in Seoul: size nine main pipes from eleven diameters so that 35 junctions keep 15 m of pressure, at least cost.',
    context: r`<p>The BakRyun (Baekryeon) network is a real water supply system in Seoul, studied by Lee and Lee in a genetic-algorithm expansion study [@lee2001bak]. A tank at 58 m supplies 35 junctions through 58 pipes. Only the nine main pipes leading from the tank are design variables, each chosen from eleven diameters between 300 and 1100 mm; the other 49 pipes keep their existing diameters.</p>${lab}${port('BAK')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{9} c(D_i)\,L_i,\qquad \text{s.t. } p_j \ge 15\ \text{m for all 35 junctions}$$
$$D_i \in \{300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1100\}\ \text{mm},\qquad c = \{118, \dots, 434\}\ \text{per m}$$`,
    table: r`<p class="gap">The input file defines the tank by its elevation only, so EPANET treats it as a reservoir with a fixed head of 58 m; the atlas does the same.</p>${common}`,
    constraints: r`${constr}<p>The best design costs <strong>f = 0.90362</strong> (in millions of the cost unit), equal to the minimum cost of Wang et al.'s best-known front. The nine main pipes get 1100, 1100, 1000, 900, 900, 700, 700, 300 and 300 mm. The tightest margins are 0.06 m at node 4 and 0.08 m at node 19. The design has resilience 0.4978. ${solver}</p>`,
    hard: r`<p>With 11⁹ ≈ 2.4×10⁹ designs and only nine variables, the problem is small, but the pressure limits are met with only centimetres to spare. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Lee and Lee's original study designed both new branches and parallel pipes; the Exeter version keeps only the nine main pipes as variables.</p>`,
    refs: ['lee2001bak', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdsnyt: {
    tagline: "The New York City tunnels: decide which of 21 tunnels to duplicate and with what diameter, so that heads at 19 nodes meet their minimums, at least cost.",
    context: r`<p>The New York City primary water supply tunnels are a classic expansion problem [@schaake1969]. A reservoir at 300 ft feeds 19 nodes through 21 existing tunnels. Demand growth means some tunnels must be paralleled by new ones. For each tunnel the designer chooses no duplicate or one of 15 diameters from 36 to 204 inches. The cost of a duplicate is \(1.1\,D^{1.24}L\) dollars (D in inches, L in feet).</p>${lab}${port('NYT')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{21} \mathbb 1_{x_i > 0}\;1.1\,D(x_i)^{1.24}L_i,\qquad \text{s.t. } H_j \ge H^{\min}_j$$
$$x_i \in \{0, 1, \dots, 15\},\quad D(x) \in \{36, 48, \dots, 204\}\ \text{in};\quad H^{\min} = 255\ \text{ft, except } 260\ \text{(node 16) and } 272.8\ \text{(node 17)}$$`,
    table: r`<p class="gap">A duplicate that is not built is closed in the hydraulic model. The network is in US units (ft, cfs); the constraints are on total heads, not pressures.</p>${common}`,
    constraints: r`${constr}<p>The best design costs <strong>f = 38.6435 M\$</strong>. It duplicates six tunnels: tunnel 7 with 144 in, tunnels 16 and 17 with 96 in, tunnel 18 with 84 in, and tunnels 19 and 21 with 72 in. This is 0.4 % below the minimum cost of Wang et al.'s best-known front (38.814), and the Exeter program, running EPANET, confirms that it is feasible. The tightest margins are 0.05 ft at node 19, 0.07 ft at node 17 and 0.08 ft at node 16. The design has resilience 0.3768. ${solver}</p>`,
    hard: r`<p>There are 16²¹ ≈ 2×10²⁵ designs, but only a handful of tunnels ever need a duplicate. The best design leaves 15 of the 21 variables at zero, so the search is largely a sparse selection problem. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Published optima for this network depend on the Hazen–Williams coefficient used; results are comparable only for the same hydraulic model.</p>`,
    refs: ['schaake1969', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdsbla: {
    tagline: 'Size 23 of the 35 pipes of the Blacksburg network so that every junction stays between 30 m and its maximum pressure and no pipe exceeds 2 m/s, at least cost.',
    context: r`<p>The Blacksburg network was proposed by Sherali, Subramanian and Loganathan as a new real-world test case, based on the Town of Blacksburg water distribution system in Virginia [@sherali2001]. A reservoir at 715.56 m supplies 30 junctions through 35 pipes. Twenty-three pipes are design variables with 14 diameters from 1 to 24 inches; the other twelve keep fixed sizes, whose cost is still counted. Besides a minimum pressure of 30 m, each junction has a maximum pressure, and every pipe a velocity limit of 2 m/s.</p>${lab}${port('BLA')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\Big[\sum_{i \in \text{flex}} c(D_i)L_i + \sum_{i \in \text{fixed}} c(D_i)L_i\Big]$$
$$\text{s.t. } 30 \le p_j \le p^{\max}_j\ (30\ \text{junctions}),\qquad v_i \le 2\ \text{m/s}\ (35\ \text{pipes})$$
$$D_i \in \{25.4, 50.8, \dots, 609.6\}\ \text{mm},\qquad c = \{0.52, 2.10, \dots, 302.37\}\ \text{per m}$$`,
    table: r`<p class="gap">The twelve fixed pipes (12, 17, 19, 20, 22, 24, 29–31, 33–35) keep the diameters of the input file, which correspond to settings 4–7 of the diameter list; their cost is a constant 0.0556 million. Maximum pressures range from 51.7 to 75.9 m.</p>${common}`,
    constraints: r`${constr}<p>The best design costs <strong>f = 0.118253</strong> (millions), equal to the minimum cost of Wang et al.'s best-known front (0.118253). At this design the velocity limits bind, not the pressures: pipe 2 runs at 1.98 m/s and pipes 10, 1 and 32 at 1.89–1.94 m/s. The design has resilience 0.4267. ${solver}</p>`,
    hard: r`<p>There are 14²³ ≈ 2.3×10²⁶ designs. Velocity limits prevent the usual strategy of shrinking the long mains, and the maximum-pressure limits exclude oversized designs, so the feasible region is bounded on both sides. In the atlas's runs, two of three SHADE seeds stopped at 0.11845–0.11846 M\$, just above the best value. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Sherali et al. also treated a split-pipe (continuous) version. The Exeter version is discrete, with the pressure and velocity limits above.</p>`,
    refs: ['sherali2001', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdshan: {
    tagline: 'The Hanoi network: choose one of six diameters for each of 34 pipes so that 31 junctions keep a head of 30 m, at least cost. The best design found here costs 6.0811 M$.',
    context: r`<p>The Hanoi network is a planned trunk network for Hanoi, Vietnam, introduced by Fujiwara and Khang [@fujiwara1990]. A reservoir at 100 m supplies 31 junctions (total demand 19 940 m³/h) through 34 new pipes arranged in three loops. Each pipe takes one of six diameters from 12 to 40 inches, costing \(1.1\,D^{1.5}\) per metre. Every junction is at elevation zero and needs a head of 30 m.</p>${lab}${port('HAN')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{34} 1.1\,D_i^{1.5}L_i,\qquad \text{s.t. } H_j \ge 30\ \text{m},\ j = 2, \dots, 32$$
$$D_i \in \{12, 16, 20, 24, 30, 40\}\ \text{in}$$`,
    table: common,
    constraints: r`${constr}<p>The best design costs <strong>f = 6.081128 M\$</strong>. This is 1.8 % below the minimum cost of Wang et al.'s best-known front (6.195219). The Exeter program, running EPANET, confirms that the design is feasible (violation 0). The tightest head is at node 13, only 6 mm above the 30 m limit; the next are node 29 (0.13 m) and node 30 (0.42 m). The design has resilience 0.1756. ${solver}</p>`,
    hard: r`<p>There are 6³⁴ ≈ 2.9×10²⁶ designs. The reservoir head of 100 m leaves little margin over the 30 m requirement, and the cheapest designs sit within millimetres of the limit at the far end of the network. Small differences in hydraulic solver tolerance or in the Hazen–Williams coefficient change which designs are feasible, which is why published optima for Hanoi differ. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Many papers use a Hazen–Williams coefficient of 10.5088 instead of EPANET's 10.667, which makes feasible designs cheaper. Results obtained with different coefficients, or with EPANET's loose default accuracy near the limit, are not directly comparable.</p>`,
    refs: ['fujiwara1990', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdsgoy: {
    tagline: 'Size the 30 pipes of the GoYang network in South Korea, fed by a constant-power pump, so that 22 junctions keep 15 m of pressure, at least cost.',
    context: r`<p>The GoYang network is a small district network in Goyang, South Korea, first designed by nonlinear programming by Kim et al. [@kim1994goyang]. A reservoir at 71 m supplies 22 junctions through a pump of constant power 4.52 kW and 30 pipes. Each pipe takes one of eight diameters from 80 to 350 mm. The pump adds its power term to the denominator of the resilience index.</p>${lab}${port('GOY')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{30} c(D_i)L_i,\qquad \text{s.t. } p_j \ge 15\ \text{m for all 22 junctions}$$
$$D_i \in \{80, 100, 125, 150, 200, 250, 300, 350\}\ \text{mm},\qquad c = \{37.89, 38.933, 40.563, 42.554, 47.624, 54.125, 62.109, 71.524\}\ \text{per m}$$`,
    table: r`<p class="gap">The input file uses the EPANET 1 pump format (power only), so the pump has a constant power of 4.52 kW: its head gain is \(8.814\,P_{\text{hp}}/Q\) in US units. EPANET reports its energy use with the default efficiency of 75 %, i.e. 6.027 kW, and this value enters the resilience denominator as \(1000\,P/9.81\). The atlas models the pump the same way.</p>${common}`,
    constraints: r`${constr}<p>The best design costs <strong>f = 0.1770096</strong> (millions), equal to the minimum cost of Wang et al.'s best-known front (0.17701). Twenty-three pipes take the smallest diameter (80 mm). The tightest margin is 0.02 m at node 14. The design has resilience 0.2056. ${solver}</p>`,
    hard: r`<p>The costs of the eight diameters differ by less than a factor of two, so many designs have similar costs and the landscape is flat. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>In the Exeter version the pump power is fixed at 4.52 kW; only the pipe diameters are decisions.</p>`,
    refs: ['kim1994goyang', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdsfos: {
    tagline: 'Size the 58 pipes of the Fossolo district network in Bologna from 22 polyethylene diameters, with minimum and maximum pressures and a 1 m/s velocity limit, at least cost.',
    context: r`<p>Fossolo is a district of Bologna, Italy; its network was introduced as an optimisation benchmark by Bragalli et al. [@bragalli2012]. A reservoir at 121 m supplies 36 junctions through 58 pipes. Each pipe takes one of 22 polyethylene diameters from 16 to 409.2 mm. Junction pressures must stay between 40 m and a node-specific maximum of 53–60 m, and the velocity in every pipe must stay below 1 m/s.</p>${lab}${port('FOS')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{58} c(D_i)L_i,\qquad \text{s.t. } 40 \le p_j \le p^{\max}_j,\quad v_i \le 1\ \text{m/s}$$
$$D_i \in \{16, 20.4, \dots, 409.2\}\ \text{mm},\qquad c = \{0.38, 0.56, \dots, 197.71\}\ \text{EUR/m}$$`,
    table: common,
    constraints: r`${constr}<p>The best design costs <strong>f = 0.0289118 M€</strong>. This is 2.2 % below the minimum cost of Wang et al.'s best-known front (0.029577). The Exeter program, running EPANET, confirms that the design is feasible. The design is tight in both directions: the velocity in pipes 12, 29 and 33 is within 0.003 m/s of the limit, and the pressure at node 1 is within 0.002 m of its maximum. The design has resilience 0.4935. ${solver}</p>`,
    hard: r`<p>There are 22⁵⁸ ≈ 7×10⁷⁷ designs. The upper pressure limits and the low velocity limit make the feasible region a thin band: the network must be neither too small nor too large anywhere. SHADE runs found 0.02910, and a discrete local search (single downsizes and pairwise swaps) then reached 0.028912. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Bragalli et al. solved Fossolo, Pescara and Modena as mixed-integer nonlinear programs with a continuous relaxation [@bragalli2012]. The Exeter version is the discrete, simulation-based form used here.</p>`,
    refs: ['bragalli2012', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },

  wdspes: {
    tagline: 'Size the 99 pipes of the Pescara network, fed by three reservoirs, from 13 diameters, with pressure bounds and a 2 m/s velocity limit, at least cost.',
    context: r`<p>The Pescara network, in the Italian city of the same name, is the largest of the nine instances in this batch. Bragalli et al. introduced it with Fossolo and Modena [@bragalli2012]. Three reservoirs at 53–57 m supply 68 junctions through 99 pipes, each taking one of 13 diameters from 100 to 800 mm. Pressures must stay between 20 m and a node-specific maximum, and velocities below 2 m/s.</p>${lab}${port('PES')}`,
    formulation: r`$$\min f = \frac{1}{10^6}\sum_{i=1}^{99} c(D_i)L_i,\qquad \text{s.t. } 20 \le p_j \le p^{\max}_j,\quad v_i \le 2\ \text{m/s}$$
$$D_i \in \{100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800\}\ \text{mm},\qquad c = \{27.7, \dots, 391.1\}\ \text{EUR/m}$$`,
    table: r`<p class="gap">Maximum pressures range from 28.5 to 55.9 m. At nodes where the maximum is below 30 m the pressure window is less than 10 m wide.</p>${common}`,
    constraints: r`${constr}<p>The best design the atlas found costs <strong>f = 1.810633 M€</strong>. This is 0.15 % below the minimum cost of Wang et al.'s best-known front (1.813415), and the Exeter program, running EPANET, confirms that it is feasible. Both kinds of limit bind: the pressure at node 37 is 0.015 m above its 20 m minimum, and pipes 21, 11 and 20 run within 0.06 m/s of 2 m/s. The design has resilience 0.2382. ${solver}</p>`,
    hard: r`<p>There are 13⁹⁹ ≈ 2×10¹¹⁰ designs, and each evaluation is a 68-junction hydraulic solve. Three reservoirs with similar heads make the flow pattern sensitive to every diameter. SHADE runs of 120 000 and 300 000 evaluations stopped at 1.8237. A discrete local search (single downsizes and pairwise swaps) brought this to 1.8190, and an iterated local search with random upsizing perturbations reached 1.8106 after 270 restarts. The reference DE runs reach {{ref.min}} (median {{ref.median}}).</p>`,
    variants: r`<p>Reported costs for Pescara can differ between studies because of the hydraulic model and the solver accuracy near the velocity limits. The Modena network, from the same source, will follow in the next batch.</p>`,
    refs: ['bragalli2012', 'wang2015wds', 'zatarain2025', 'prasad2004', 'todini1988', 'rossman2000'],
  },
};
