// Colouring algorithms. Colours are 1, 2, 3...; 0 means not coloured yet.
// Online algorithms are written as "players": given the graph revealed so far and a new vertex v, they choose
// v's colour once, for good. That is the only way an online algorithm can be run, so it cannot peek ahead.
import { range } from "./graph.js";

const smallestFree = (used) => { let c = 1; while (used.has(c)) c++; return c; };
const neighbourColours = (adj, colour, v) => new Set([...adj[v]].map((u) => colour[u]).filter(Boolean));

// ---------- Online players ----------

/** FirstFit: the smallest colour none of v's revealed neighbours has. */
export const firstFitNext = (adj, colour, v) => smallestFree(neighbourColours(adj, colour, v));

/**
 * CBIP (Lovász, Saks and Trotter): split v's revealed component into its two sides, with v on side A, and give v
 * the smallest colour not used anywhere on side B. Defined for graphs with two sides; returns 0 on an odd cycle.
 */
export function cbipNext(adj, colour, v) {
  const side = new Map([[v, 0]]), queue = [v], other = new Set();
  while (queue.length) {
    const x = queue.shift();
    for (const y of adj[x]) {
      if (!side.has(y)) {
        side.set(y, 1 - side.get(x));
        if (side.get(y) === 1) other.add(colour[y]);
        queue.push(y);
      } else if (side.get(y) === side.get(x)) return 0;
    }
  }
  return smallestFree(other);
}

export const ONLINE = { firstfit: firstFitNext, cbip: cbipNext };

/** Runs an online player over g in arrival order. Each vertex sees only its edges to vertices before it. */
export function runOnline(next, g, order) {
  const adj = range(g.n).map(() => new Set()), colour = new Array(g.n).fill(0);
  for (const v of order) {
    for (const u of g.adj[v]) if (colour[u]) { adj[v].add(u); adj[u].add(v); }
    colour[v] = next(adj, colour, v);
    if (!colour[v]) return null; // the player is not defined on this graph
  }
  return colour;
}

// ---------- Offline algorithms (they see the whole graph first) ----------

/** Greedy in a fixed order: each vertex takes the smallest colour its already-coloured neighbours lack. */
export function greedy(g, order) {
  const colour = new Array(g.n).fill(0);
  for (const v of order) colour[v] = smallestFree(neighbourColours(g.adj, colour, v));
  return colour;
}

/** Welsh and Powell (1967): greedy, largest degree first. */
export const welshPowell = (g) => greedy(g, range(g.n).sort((a, b) => g.adj[b].size - g.adj[a].size || a - b));

/**
 * Smallest-last (Matula and Beck, 1983): peel off a vertex of least remaining degree until none are left, then
 * colour in reverse. Never uses more than the graph's degeneracy plus one colours.
 */
export function smallestLast(g) {
  const deg = g.adj.map((s) => s.size), gone = new Array(g.n).fill(false), peeled = [];
  for (let i = 0; i < g.n; i++) {
    let v = -1;
    for (let u = 0; u < g.n; u++) if (!gone[u] && (v < 0 || deg[u] < deg[v])) v = u;
    gone[v] = true;
    peeled.push(v);
    for (const u of g.adj[v]) if (!gone[u]) deg[u]--;
  }
  return greedy(g, peeled.reverse());
}

/** DSatur (Brélaz, 1979): next, the vertex whose neighbours already use the most distinct colours. */
export function dsatur(g) {
  const colour = new Array(g.n).fill(0), sat = range(g.n).map(() => new Set());
  for (let i = 0; i < g.n; i++) {
    let v = -1;
    for (let u = 0; u < g.n; u++) {
      if (colour[u]) continue;
      if (v < 0 || sat[u].size > sat[v].size || (sat[u].size === sat[v].size && g.adj[u].size > g.adj[v].size)) v = u;
    }
    colour[v] = smallestFree(sat[v]);
    for (const u of g.adj[v]) sat[u].add(colour[v]);
  }
  return colour;
}

/**
 * Recursive Largest First (Leighton, 1979): build one colour class at a time. Start it with the vertex of most
 * uncoloured neighbours, then keep adding the vertex that shares most neighbours with the class so far.
 */
export function rlf(g) {
  const colour = new Array(g.n).fill(0);
  let left = new Set(range(g.n)), c = 0;
  const count = (v, set) => { let k = 0; for (const u of g.adj[v]) if (set.has(u)) k++; return k; };
  while (left.size) {
    c++;
    const open = new Set(left), shut = new Set();
    let v = [...open].reduce((a, b) => (count(b, left) > count(a, left) ? b : a));
    while (v !== undefined) {
      colour[v] = c;
      open.delete(v);
      for (const u of g.adj[v]) if (open.delete(u)) shut.add(u);
      v = undefined;
      for (const u of open) {
        if (v === undefined) { v = u; continue; }
        const du = count(u, shut), dv = count(v, shut);
        if (du > dv || (du === dv && count(u, open) < count(v, open))) v = u;
      }
    }
    for (const u of left) if (colour[u]) left.delete(u);
  }
  return colour;
}

// ---------- The true answer ----------

/** A large clique found greedily from each vertex: a lower bound on χ. */
function cliqueBound(g) {
  let best = g.n ? 1 : 0;
  for (let s = 0; s < g.n; s++) {
    const clique = [s];
    const cands = [...g.adj[s]].sort((a, b) => g.adj[b].size - g.adj[a].size);
    for (const v of cands) if (clique.every((u) => g.adj[v].has(u))) clique.push(v);
    best = Math.max(best, clique.length);
  }
  return best;
}

/**
 * The chromatic number by branch and bound over DSatur's choices. Gives up after `budget` search nodes and
 * returns the bounds it proved instead: { chi, lower, upper, colour, nodes }; chi is null when it gave up.
 */
export function exact(g, budget = 300000) {
  let bestColour = dsatur(g), upper = Math.max(0, ...bestColour);
  const lower = cliqueBound(g);
  let nodes = 0, gaveUp = false;
  if (lower < upper) {
    const colour = new Array(g.n).fill(0);
    const search = (coloured, used) => {
      if (++nodes > budget) { gaveUp = true; return; }
      if (coloured === g.n) { upper = used; bestColour = [...colour]; return; }
      let v = -1, vs = -1;
      for (let u = 0; u < g.n; u++) {
        if (colour[u]) continue;
        const s = neighbourColours(g.adj, colour, u).size;
        if (s > vs || (s === vs && g.adj[u].size > g.adj[v].size)) { v = u; vs = s; }
      }
      const taken = neighbourColours(g.adj, colour, v);
      // Trying a brand new colour only makes sense once, and only while it beats the best found so far.
      for (let c = 1; c <= Math.min(used + 1, upper - 1); c++) {
        if (taken.has(c)) continue;
        colour[v] = c;
        search(coloured + 1, Math.max(used, c));
        colour[v] = 0;
        if (gaveUp || upper === lower) return;
      }
    };
    search(0, 0);
  }
  const proved = !gaveUp || upper === lower;
  return { chi: proved ? upper : null, lower: proved ? upper : lower, upper, colour: bestColour, nodes };
}

export const OFFLINE = { dsatur, rlf, smallestLast, welshPowell };

// ---------- The adversary ----------

/**
 * Builds a tree, one vertex at a time, against an online player, so the player must use k colours on 2^(k-1)
 * vertices though two would do. To force j colours: force 1, 2, ..., j-1 colours on separate trees, take one
 * vertex from each whose colour differs from those already taken (it exists, because tree i used i colours),
 * then reveal a new vertex joined to all of them. It must avoid j-1 distinct colours, so it brings a j-th.
 * Works against any deterministic online algorithm, because the adversary watches each answer before moving.
 */
export function adversary(next, k) {
  const adj = [], colour = [], order = [];
  const reveal = (nbrs) => {
    const v = adj.length;
    adj.push(new Set(nbrs));
    for (const u of nbrs) adj[u].add(v);
    colour.push(0);
    colour[v] = next(adj, colour, v);
    order.push(v);
    return v;
  };
  const force = (j) => {
    if (j === 1) return [reveal([])];
    const tree = [], picked = [];
    for (let i = 1; i < j; i++) {
      const part = force(i), taken = new Set(picked.map((x) => colour[x]));
      picked.push(part.find((x) => !taken.has(colour[x])));
      tree.push(...part);
    }
    return [...tree, reveal(picked)];
  };
  force(k);
  return { adj, colour, order, root: adj.length - 1 };
}

// ---------- Checks ----------

export const colourCount = (colour) => (colour ? new Set(colour.filter(Boolean)).size : 0);
export const isProper = (g, colour) => colour.every(Boolean) && g.edges.every(([u, v]) => colour[u] !== colour[v]);
