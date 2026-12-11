// Graphs as adjacency sets over vertices 0..n-1, the families the laboratory studies, and where to draw them.
// Pure functions: no DOM, so the tests run them in Node.

/** A seeded random number generator (mulberry32), so every experiment can be rerun exactly. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** { n, adj, edges }. `adj[v]` is a Set of neighbours; `edges` lists each edge once as [u, v] with u < v. */
export function makeGraph(n, edgeList) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const [u, v] of edgeList) {
    if (u === v) continue;
    adj[u].add(v);
    adj[v].add(u);
  }
  const edges = [];
  for (let u = 0; u < n; u++) for (const v of adj[u]) if (u < v) edges.push([u, v]);
  return { n, adj, edges };
}

export const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Two sides, if the graph has them: side[v] is 0 or 1, or null when an odd cycle makes it impossible. */
export function bipartition(g) {
  const side = new Array(g.n).fill(-1);
  for (let s = 0; s < g.n; s++) {
    if (side[s] !== -1) continue;
    side[s] = 0;
    const queue = [s];
    while (queue.length) {
      const x = queue.shift();
      for (const y of g.adj[x]) {
        if (side[y] === -1) { side[y] = 1 - side[x]; queue.push(y); }
        else if (side[y] === side[x]) return null;
      }
    }
  }
  return side;
}

// ---------- Families ----------

/**
 * The crown graph on 2k vertices: a_i joined to every b_j except b_i. Two colours suffice, but revealed in
 * partner pairs (a_1, b_1, a_2, b_2, ...) FirstFit must give pair i colour i, so it uses k = n/2.
 */
export function crown(k) {
  const e = [];
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (i !== j) e.push([2 * i, 2 * j + 1]);
  const g = makeGraph(2 * k, e);
  g.order = range(2 * k);
  g.at = range(2 * k).map((v) => [(Math.floor(v / 2) + 0.5) / k, v % 2 ? 0.85 : 0.15]);
  g.name = `Crown graph, ${2 * k} vertices`;
  return g;
}

/** A random graph with two sides of `a` and `b` vertices; each cross pair is an edge with probability p. */
export function randomBipartite(a, b, p, rand) {
  const e = [];
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) if (rand() < p) e.push([i, a + j]);
  const g = makeGraph(a + b, e);
  g.order = shuffle(range(a + b), rand);
  g.name = `Random bipartite, ${a}+${b}, p = ${p}`;
  return g;
}

/** Erdős–Rényi G(n, p). */
export function gnp(n, p, rand) {
  const e = [];
  for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) if (rand() < p) e.push([u, v]);
  const g = makeGraph(n, e);
  g.order = shuffle(range(n), rand);
  g.name = `Random graph G(${n}, ${p})`;
  return g;
}

export function cycle(n) {
  const g = makeGraph(n, range(n).map((v) => [v, (v + 1) % n]));
  g.order = range(n);
  g.at = range(n).map((v) => [0.5 + 0.42 * Math.cos((2 * Math.PI * v) / n - Math.PI / 2), 0.5 + 0.42 * Math.sin((2 * Math.PI * v) / n - Math.PI / 2)]);
  g.name = `Cycle, ${n} vertices`;
  return g;
}

export function grid(w, h) {
  const e = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y * w + x;
    if (x + 1 < w) e.push([v, v + 1]);
    if (y + 1 < h) e.push([v, v + w]);
  }
  const g = makeGraph(w * h, e);
  g.order = range(w * h);
  g.at = range(w * h).map((v) => [((v % w) + 0.5) / w, (Math.floor(v / w) + 0.5) / h]);
  g.name = `Grid, ${w} by ${h}`;
  return g;
}

/** The Petersen graph: 10 vertices, 3-regular, χ = 3. */
export function petersen() {
  const e = [];
  for (let i = 0; i < 5; i++) e.push([i, (i + 1) % 5], [i, i + 5], [5 + i, 5 + ((i + 2) % 5)]);
  const g = makeGraph(10, e);
  g.order = range(10);
  g.at = range(10).map((v) => {
    const r = v < 5 ? 0.44 : 0.22, t = (2 * Math.PI * (v % 5)) / 5 - Math.PI / 2;
    return [0.5 + r * Math.cos(t), 0.52 + r * Math.sin(t)];
  });
  g.name = "Petersen graph";
  return g;
}

/**
 * Mycielski's construction: from a triangle-free graph with χ = k, a triangle-free graph with χ = k + 1.
 * Step 0 is an edge; step 2 is the Grötzsch graph (11 vertices, χ = 4); step 3 has 23 vertices and χ = 5.
 */
export function mycielski(steps) {
  let n = 2, e = [[0, 1]];
  for (let s = 0; s < steps; s++) {
    const next = [...e];
    for (const [u, v] of e) next.push([u, n + v], [n + u, v]); // each copy u' joins u's neighbours
    for (let i = 0; i < n; i++) next.push([n + i, 2 * n]); // and every copy joins one new apex
    e = next;
    n = 2 * n + 1;
  }
  const g = makeGraph(n, e);
  g.order = range(n);
  g.name = `Mycielski graph M${steps + 2}, ${n} vertices`;
  return g;
}

// ---------- Layout ----------

/** Fruchterman–Reingold from a seeded start: positions in [0, 1]², the same every time for the same graph. */
export function forceLayout(g, seed = 1, iterations = 300) {
  const rand = rng(seed), n = g.n;
  const pos = range(n).map(() => [rand(), rand()]);
  const k = Math.sqrt(1 / Math.max(n, 1)) * 0.9;
  let temp = 0.1;
  for (let it = 0; it < iterations; it++) {
    const disp = range(n).map(() => [0, 0]);
    for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) {
      const dx = pos[u][0] - pos[v][0], dy = pos[u][1] - pos[v][1], d = Math.hypot(dx, dy) || 1e-4, f = (k * k) / d;
      disp[u][0] += (dx / d) * f; disp[u][1] += (dy / d) * f;
      disp[v][0] -= (dx / d) * f; disp[v][1] -= (dy / d) * f;
    }
    for (const [u, v] of g.edges) {
      const dx = pos[u][0] - pos[v][0], dy = pos[u][1] - pos[v][1], d = Math.hypot(dx, dy) || 1e-4, f = (d * d) / k;
      disp[u][0] -= (dx / d) * f; disp[u][1] -= (dy / d) * f;
      disp[v][0] += (dx / d) * f; disp[v][1] += (dy / d) * f;
    }
    for (let v = 0; v < n; v++) {
      // a weak pull to the centre keeps separate components on the canvas
      disp[v][0] += (0.5 - pos[v][0]) * k * 0.6; disp[v][1] += (0.5 - pos[v][1]) * k * 0.6;
      const d = Math.hypot(...disp[v]) || 1e-4, step = Math.min(d, temp);
      pos[v][0] += (disp[v][0] / d) * step; pos[v][1] += (disp[v][1] / d) * step;
    }
    temp *= 0.985;
  }
  return normalise(pos);
}

/** A tree drawn in layers from `root`, leaves spread evenly. */
export function treeLayout(g, root) {
  const depth = new Array(g.n).fill(-1), kids = range(g.n).map(() => []);
  depth[root] = 0;
  const queue = [root];
  while (queue.length) {
    const x = queue.shift();
    for (const y of [...g.adj[x]].sort((a, b) => a - b)) if (depth[y] === -1) { depth[y] = depth[x] + 1; kids[x].push(y); queue.push(y); }
  }
  const x = new Array(g.n).fill(0);
  let leaf = 0;
  const place = (v) => {
    if (!kids[v].length) return (x[v] = leaf++);
    kids[v].forEach(place);
    return (x[v] = (x[kids[v][0]] + x[kids[v][kids[v].length - 1]]) / 2);
  };
  place(root);
  return normalise(range(g.n).map((v) => [x[v], depth[v]]));
}

function normalise(pos) {
  const xs = pos.map((p) => p[0]), ys = pos.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = x1 - x0 || 1, sy = y1 - y0 || 1;
  return pos.map(([x, y]) => [x1 === x0 ? 0.5 : 0.06 + (0.88 * (x - x0)) / sx, y1 === y0 ? 0.5 : 0.08 + (0.84 * (y - y0)) / sy]);
}
