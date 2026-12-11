// The page: a workbench, the adversary, and two experiments. Everything it draws comes from graph.js and colour.js.
import { rng, shuffle, range, crown, randomBipartite, gnp, cycle, grid, petersen, mycielski, bipartition, forceLayout, treeLayout, makeGraph } from "./graph.js";
import { ONLINE, OFFLINE, runOnline, exact, adversary, colourCount } from "./colour.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, root = document) => root.querySelector(s);
// Colour i is drawn with PALETTE[i - 1]; every vertex also carries its number, so colour is never the only cue.
const PALETTE = ["#2440C2", "#E0A21B", "#2E9668", "#C8473B", "#0E7C86", "#B5651D", "#8E9A2B", "#C25B95", "#6B7488", "#1B1E26"];
const INK_ON = ["#fff", "#1B1E26", "#fff", "#fff", "#fff", "#fff", "#1B1E26", "#fff", "#fff", "#fff"];
const fill = (c) => PALETTE[(c - 1) % PALETTE.length];
const ink = (c) => (c > PALETTE.length ? "#fff" : INK_ON[c - 1]);
const NAMES = { firstfit: "FirstFit", cbip: "CBIP", dsatur: "DSatur", rlf: "RLF", smallestLast: "Smallest-last", welshPowell: "Welsh–Powell", exact: "Exact" };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ---------- 1. The workbench ----------

const FAMILIES = {
  crown: { size: [3, 20, 6], label: (s) => `${2 * s} vertices`, make: (s) => crown(s) },
  bipartite: { size: [6, 40, 14], label: (s) => `${2 * s} vertices`, make: (s, r) => randomBipartite(s, s, Math.min(1, 2.5 / s), r) },
  gnp: { size: [6, 36, 16], label: (s) => `${s} vertices`, make: (s, r) => gnp(s, 0.3, r) },
  petersen: { size: [10, 10, 10], label: () => "10 vertices", make: () => petersen() },
  mycielski: { size: [1, 3, 2], label: (s) => ["C5", "Grötzsch, 11", "M5, 23"][s - 1], make: (s) => mycielski(s) },
  cycle: { size: [3, 24, 9], label: (s) => `${s} vertices`, make: (s) => cycle(s) },
  grid: { size: [2, 7, 4], label: (s) => `${s} by ${s}`, make: (s) => grid(s, s) },
};

const form = $("#bench-controls");
const bench = { g: null, at: null, order: [], step: 0, rows: [], pick: "firstfit", chi: null, timer: 0 };

function arrivalOrder(g, how, rand) {
  if (how === "random") return shuffle(range(g.n), rand);
  if (how === "degree") return range(g.n).sort((a, b) => g.adj[b].size - g.adj[a].size || a - b);
  if (how === "bfs") {
    const seen = new Set(), out = [];
    for (const s of range(g.n)) {
      if (seen.has(s)) continue;
      seen.add(s);
      const q = [s];
      while (q.length) { const x = q.shift(); out.push(x); for (const y of [...g.adj[x]].sort((a, b) => a - b)) if (!seen.has(y)) { seen.add(y); q.push(y); } }
    }
    return out;
  }
  return g.order;
}

function setupBench({ keepPick = true } = {}) {
  const fam = FAMILIES[form.family.value];
  const [lo, hi, dflt] = fam.size;
  const size = form.size;
  if (+size.min !== lo || +size.max !== hi) { size.min = lo; size.max = hi; size.value = dflt; }
  size.disabled = lo === hi;
  form.sizeOut.value = fam.label(+size.value);
  const rand = rng(+form.seed.value || 1);
  const g = fam.make(+size.value, rand);
  bench.g = g;
  bench.at = g.at ?? forceLayout(g, +form.seed.value || 1);
  bench.order = arrivalOrder(g, form.order.value, rand);
  bench.step = 0;
  const two = bipartition(g) !== null;
  const ex = exact(g);
  bench.chi = ex.chi;
  bench.rows = [
    { key: "firstfit", online: true, colour: runOnline(ONLINE.firstfit, g, bench.order) },
    { key: "cbip", online: true, colour: two ? runOnline(ONLINE.cbip, g, bench.order) : null, why: "needs two sides" },
    ...Object.entries(OFFLINE).map(([key, f]) => ({ key, online: false, colour: f(g) })),
    { key: "exact", online: false, colour: ex.colour, exact: ex },
  ];
  if (!keepPick || !bench.rows.find((r) => r.key === bench.pick && r.colour)) bench.pick = "firstfit";
  stop();
  renderBench();
}

function shownColour(row) {
  if (!row.colour) return null;
  if (!row.online) return row.colour;
  const c = new Array(bench.g.n).fill(0);
  for (const v of bench.order.slice(0, bench.step)) c[v] = row.colour[v];
  return c;
}

function renderBench() {
  const { g, at, order, step } = bench;
  const row = bench.rows.find((r) => r.key === bench.pick);
  const colour = shownColour(row);
  const seen = row.online ? new Set(order.slice(0, step)) : new Set(range(g.n));
  const newest = row.online && step ? order[step - 1] : -1;
  const W = 640, H = 440, r = g.n > 30 ? 11 : 15;
  const xy = (v) => [20 + at[v][0] * (W - 40), 20 + at[v][1] * (H - 40)];
  let s = "";
  for (const [u, v] of g.edges) {
    const both = seen.has(u) && seen.has(v), [x1, y1] = xy(u), [x2, y2] = xy(v);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${both ? "edge" : "edge ghost"}"/>`;
  }
  for (const v of range(g.n)) {
    const [x, y] = xy(v), c = colour[v];
    if (!seen.has(v) || !c) { s += `<circle cx="${x}" cy="${y}" r="${r - 2}" class="waiting"/>`; continue; }
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill(c)}" class="${v === newest ? "vertex newest" : "vertex"}"/>`;
    s += `<text x="${x}" y="${y}" fill="${ink(c)}" class="num" font-size="${r > 12 ? 13 : 10.5}">${c}</text>`;
  }
  const svg = $("#bench-svg");
  svg.innerHTML = s;
  const used = colourCount(colour);
  svg.setAttribute("aria-label", `${g.name}, coloured by ${NAMES[row.key]}: ${row.online ? `${step} of ${g.n} vertices revealed, ` : ""}${plural(used, "colour")}.`);
  $("#bench-caption").textContent = `${g.name}${bench.chi ? `, χ = ${bench.chi}` : ""}. Drawn: ${NAMES[row.key]}${row.online ? "" : ", which sees the whole graph"}.`;

  $("#results").innerHTML = bench.rows.map((rw, i) => {
    const head = i === 0 ? `<tr class="group"><th colspan="3" scope="rowgroup">Online, in arrival order</th></tr>` : i === 2 ? `<tr class="group"><th colspan="3" scope="rowgroup">Offline, seeing everything</th></tr>` : "";
    const shown = shownColour(rw), n = colourCount(shown), done = !rw.online || step === g.n;
    const count = !rw.colour ? `<span class="muted">${rw.why}</span>` : rw.exact && rw.exact.chi === null ? `${rw.exact.lower}–${rw.exact.upper}` : n || "–";
    const ratio = rw.colour && done && bench.chi ? (n / bench.chi).toFixed(2) : "";
    return `${head}<tr class="${rw.key === bench.pick ? "picked" : ""}"><th scope="row"><button type="button" data-pick="${rw.key}" aria-pressed="${rw.key === bench.pick}" ${rw.colour ? "" : "disabled"}>${NAMES[rw.key]}</button></th><td class="num">${count}</td><td class="num">${ratio}</td></tr>`;
  }).join("");

  $("#progress").textContent = `${step} of ${g.n} arrived`;
  $("[data-step]").disabled = step === g.n;
  $("[data-all]").disabled = step === g.n;
  const status = $("#bench-status");
  if (!step) status.textContent = "Nothing has arrived yet. Each vertex will be coloured knowing only the vertices before it.";
  else {
    const v = order[step - 1], earlier = new Set(order.slice(0, step - 1));
    const nb = [...g.adj[v]].filter((u) => earlier.has(u)).length;
    const ff = bench.rows[0].colour[v], cb = bench.rows[1].colour?.[v];
    status.textContent = `Vertex ${step} arrives with ${plural(nb, "earlier neighbour")}. FirstFit gives it colour ${ff}${cb ? `; CBIP, colour ${cb}` : ""}.` +
      (step === g.n ? ` All here. FirstFit used ${colourCount(bench.rows[0].colour)}${bench.rows[1].colour ? `, CBIP ${colourCount(bench.rows[1].colour)}` : ""}${bench.chi ? `, and ${bench.chi} would have done` : ""}.` : "");
  }
}

function stop() {
  clearInterval(bench.timer);
  bench.timer = 0;
  $("[data-play]").setAttribute("aria-pressed", "false");
  $("[data-play]").textContent = "Play";
}

form.addEventListener("input", (e) => setupBench({ keepPick: e.target.name !== "family" }));
$("[data-reseed]").addEventListener("click", () => { form.seed.value = 1 + Math.floor(Math.random() * 99998); setupBench(); });
$("[data-step]").addEventListener("click", () => { bench.step = Math.min(bench.g.n, bench.step + 1); renderBench(); });
$("[data-all]").addEventListener("click", () => { stop(); bench.step = bench.g.n; renderBench(); });
$("[data-restart]").addEventListener("click", () => { stop(); bench.step = 0; renderBench(); });
$("[data-play]").addEventListener("click", (e) => {
  if (bench.timer) return stop();
  if (bench.step === bench.g.n) bench.step = 0;
  e.currentTarget.setAttribute("aria-pressed", "true");
  e.currentTarget.textContent = "Pause";
  bench.timer = setInterval(() => {
    bench.step++;
    renderBench();
    if (bench.step >= bench.g.n) stop();
  }, reduceMotion ? 900 : 420);
});
$("#results").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pick]");
  if (!b) return;
  bench.pick = b.dataset.pick;
  renderBench();
  $(`[data-pick="${bench.pick}"]`).focus();
});
setupBench();

// ---------- 2. The adversary ----------

const adv = $("#adv-controls");
function buildAdversary() {
  const k = +adv.k.value, who = adv.player.value;
  adv.kOut.value = k;
  const a = adversary(ONLINE[who], k);
  const edges = a.adj.flatMap((set, u) => [...set].filter((v) => u < v).map((v) => [u, v]));
  const g = makeGraph(a.adj.length, edges);
  const at = treeLayout(g, a.root);
  const W = 960, H = 360, r = g.n > 64 ? 6 : g.n > 16 ? 10 : 15;
  const xy = (v) => [24 + at[v][0] * (W - 48), 26 + at[v][1] * (H - 52)];
  let s = "";
  for (const [u, v] of edges) { const [x1, y1] = xy(u), [x2, y2] = xy(v); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="edge"/>`; }
  // Draw in arrival order, so the tree grows the way the adversary built it.
  a.order.forEach((v, i) => {
    const [x, y] = xy(v), c = a.colour[v];
    s += `<g class="grow" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${r}" fill="${fill(c)}"${v === a.root ? ' class="vertex newest"' : ' class="vertex"'}/>`;
    if (r >= 10) s += `<text x="${x}" y="${y}" fill="${ink(c)}" class="num" font-size="${r > 12 ? 13 : 10}">${c}</text>`;
    s += "</g>";
  });
  const svg = $("#adv-svg");
  svg.style.setProperty("--per", `${Math.min(60, 2400 / g.n)}ms`);
  svg.innerHTML = s;
  svg.classList.remove("play");
  void svg.getBoundingClientRect();
  if (!reduceMotion) svg.classList.add("play");
  const used = colourCount(a.colour);
  const text = `${NAMES[who]} used ${plural(used, "colour")} on a tree of ${g.n} vertices, which needs ${g.n > 1 ? 2 : 1}. The last vertex, at the top, is the one that had to bring colour ${a.colour[a.root]}.`;
  svg.setAttribute("aria-label", text);
  $("#adv-caption").textContent = text;
}
adv.addEventListener("input", buildAdversary);
$("[data-build]").addEventListener("click", buildAdversary);
buildAdversary();

// ---------- 3. Experiments ----------

const exp = $("#exp-controls");
const FIG1_N = [16, 32, 64, 128, 256, 512];
const FIG2_N = [10, 14, 18, 22, 26, 30];
const FIG2_KEYS = ["dsatur", "rlf", "smallestLast", "welshPowell", "firstfit"];
const SERIES = { firstfit: "#C8473B", cbip: "#2440C2", dsatur: "#2440C2", rlf: "#2E9668", smallestLast: "#E0A21B", welshPowell: "#6B7488" };
let run = 0;

async function runExperiments() {
  const id = ++run, seed = +exp.seed.value || 1, trials = +exp.trials.value;
  const fig1 = { firstfit: [], cbip: [] }, fig2 = Object.fromEntries(FIG2_KEYS.map((k) => [k, []]));
  const progress = $("#exp-progress");
  const yieldNow = () => new Promise((r) => setTimeout(r, 0));
  for (const n of FIG1_N) {
    const rand = rng(seed * 1000 + n), sum = { firstfit: 0, cbip: 0 };
    for (let t = 0; t < trials; t++) {
      const g = randomBipartite(n / 2, n / 2, 3 / (n / 2), rand);
      sum.firstfit += colourCount(runOnline(ONLINE.firstfit, g, g.order));
      sum.cbip += colourCount(runOnline(ONLINE.cbip, g, g.order));
      if (t % 25 === 24) { await yieldNow(); if (id !== run) return; }
    }
    fig1.firstfit.push([n, sum.firstfit / trials]);
    fig1.cbip.push([n, sum.cbip / trials]);
    progress.textContent = `Figure 1: ${n} vertices done`;
    drawLines($("#fig1"), fig1, { x: "vertices, n", y: "colours", logX: true, yMin: 2 });
  }
  const t2 = Math.max(20, Math.round(trials / 4));
  for (const n of FIG2_N) {
    const rand = rng(seed * 7919 + n), sum = Object.fromEntries(FIG2_KEYS.map((k) => [k, 0]));
    let counted = 0;
    for (let t = 0; t < t2; t++) {
      const g = gnp(n, 0.5, rand), chi = exact(g).chi;
      if (chi === null) continue;
      counted++;
      for (const k of FIG2_KEYS) sum[k] += colourCount(k === "firstfit" ? runOnline(ONLINE.firstfit, g, g.order) : OFFLINE[k](g)) - chi;
      if (t % 5 === 4) { await yieldNow(); if (id !== run) return; }
    }
    for (const k of FIG2_KEYS) fig2[k].push([n, sum[k] / counted]);
    progress.textContent = `Figure 2: ${n} vertices done`;
    drawLines($("#fig2"), fig2, { x: "vertices, n", y: "colours above χ", yMin: 0 });
  }
  progress.textContent = `Done: ${trials} trials a point for figure 1, ${t2} for figure 2, seed ${seed}.`;
  const last = (s) => s[s.length - 1][1].toFixed(2);
  $("#exp-reading").innerHTML = `<p>At ${FIG1_N.at(-1)} vertices FirstFit averaged ${last(fig1.firstfit)} colours and CBIP ${last(fig1.cbip)}. On typical graphs FirstFit is usually the better of the two; CBIP’s worth is that no arrival order can push it past 2 log₂ <i>n</i>, while the crown graph pushes FirstFit to <i>n</i>/2. On dense random graphs of ${FIG2_N.at(-1)} vertices, RLF ended ${last(fig2.rlf)} colours above the optimum and DSatur ${last(fig2.dsatur)}, against ${last(fig2.firstfit)} for FirstFit without hindsight.</p>`;
}

function drawLines(svg, series, { x: xLabel, y: yLabel, logX = false, yMin = 0 }) {
  const W = 720, H = 320, L = 52, R = 150, T = 16, B = 44;
  const pts = Object.values(series).flat();
  if (!pts.length) return;
  const xs = [...new Set(pts.map((p) => p[0]))];
  const fx = logX ? Math.log2 : (v) => v;
  const [x0, x1] = [Math.min(...xs.map(fx)), Math.max(...xs.map(fx))];
  const y1 = Math.max(yMin + 1, Math.ceil(Math.max(...pts.map((p) => p[1])) + 0.25));
  const X = (v) => L + ((fx(v) - x0) / (x1 - x0 || 1)) * (W - L - R), Y = (v) => T + (1 - (v - yMin) / (y1 - yMin)) * (H - T - B);
  let s = "";
  for (let v = yMin; v <= y1; v += y1 - yMin > 6 ? 2 : 1) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tick" x="${L - 10}" y="${Y(v)}" text-anchor="end">${v}</text>`;
  const allX = logX ? FIG1_N : FIG2_N;
  for (const v of allX) s += `<text class="tick" x="${X(v)}" y="${H - B + 20}" text-anchor="middle">${v}</text>`;
  s += `<text class="axis" x="${L}" y="${H - 6}">${xLabel}</text><text class="axis" x="${L - 40}" y="${T - 2}" transform="rotate(-90 ${L - 40} ${T - 2})" text-anchor="end">${yLabel}</text>`;
  const ends = [];
  for (const [k, p] of Object.entries(series)) {
    if (!p.length) continue;
    const d = p.map(([a, b], i) => `${i ? "L" : "M"}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join("");
    const dash = k === "firstfit" && series.dsatur ? ' stroke-dasharray="5 5"' : "";
    s += `<path d="${d}" fill="none" stroke="${SERIES[k]}" stroke-width="2.25"${dash}/>`;
    for (const [a, b] of p) s += `<circle cx="${X(a)}" cy="${Y(b)}" r="3.2" fill="${SERIES[k]}"><title>${NAMES[k]}, n = ${a}: ${b.toFixed(2)}</title></circle>`;
    ends.push({ k, y: Y(p[p.length - 1][1]), x: X(p[p.length - 1][0]) });
  }
  // Label each line at its end, nudged apart so labels never overlap.
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  for (const e of ends) s += `<text class="label" x="${W - R + 12}" y="${e.y}" fill="${SERIES[e.k]}">${NAMES[e.k]}</text>`;
  svg.innerHTML = s;
  svg.setAttribute("aria-label", Object.entries(series).map(([k, p]) => `${NAMES[k]}: ${p.map(([a, b]) => `n ${a}, ${b.toFixed(2)}`).join("; ")}`).join(". "));
}

$("[data-run]").addEventListener("click", runExperiments);
exp.addEventListener("change", runExperiments);
runExperiments();
