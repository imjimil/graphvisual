// node --test: the algorithms colour properly, the known traps spring, and the exact solver is right.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rng, makeGraph, crown, randomBipartite, gnp, cycle, grid, petersen, mycielski, bipartition, range } from "../site/src/graph.js";
import { ONLINE, OFFLINE, runOnline, exact, adversary, colourCount, isProper, firstFitNext, cbipNext } from "../site/src/colour.js";

test("every algorithm colours every family properly", () => {
  const r = rng(7);
  const graphs = [crown(6), randomBipartite(8, 9, 0.3, r), gnp(14, 0.35, r), cycle(7), grid(4, 3), petersen(), mycielski(2)];
  for (const g of graphs) {
    for (const [name, f] of Object.entries(OFFLINE)) assert.ok(isProper(g, f(g)), `${name} on ${g.name}`);
    assert.ok(isProper(g, runOnline(firstFitNext, g, g.order)), `FirstFit on ${g.name}`);
    const cb = runOnline(cbipNext, g, g.order);
    if (bipartition(g)) assert.ok(isProper(g, cb), `CBIP on ${g.name}`);
    else assert.equal(cb, null, `CBIP refuses ${g.name}`);
  }
});

test("FirstFit falls into the crown: n/2 colours where 2 do", () => {
  for (const k of [3, 5, 10, 25]) {
    const g = crown(k);
    assert.equal(colourCount(runOnline(firstFitNext, g, g.order)), k);
    assert.equal(exact(g).chi, 2);
    assert.ok(colourCount(runOnline(cbipNext, g, g.order)) <= 2 * Math.log2(2 * k));
  }
});

test("online colours never change: each vertex is coloured from what came before it only", () => {
  const g = randomBipartite(10, 10, 0.25, rng(3));
  const full = runOnline(cbipNext, g, g.order);
  for (let t = 1; t <= g.n; t++) {
    const head = g.order.slice(0, t), keep = new Set(head);
    const sub = makeGraph(g.n, g.edges.filter(([u, v]) => keep.has(u) && keep.has(v)));
    const part = runOnline(cbipNext, sub, head);
    for (const v of head) assert.equal(part[v], full[v]);
  }
});

test("the adversary forces k colours on a tree of 2^(k-1) vertices, against both players", () => {
  for (const [name, next] of Object.entries(ONLINE)) for (let k = 1; k <= 8; k++) {
    const a = adversary(next, k), n = a.adj.length;
    assert.equal(n, 2 ** (k - 1), `${name} k=${k} size`);
    const edges = a.adj.flatMap((s, u) => [...s].filter((v) => u < v).map((v) => [u, v]));
    assert.equal(edges.length, n - 1, "a tree");
    assert.ok(colourCount(a.colour) >= k, `${name} forced to ${k}`);
    assert.ok(isProper(makeGraph(n, edges), a.colour));
  }
});

test("exact chromatic numbers of known graphs", () => {
  assert.equal(exact(petersen()).chi, 3);
  assert.equal(exact(cycle(9)).chi, 3);
  assert.equal(exact(cycle(10)).chi, 2);
  assert.equal(exact(mycielski(1)).chi, 3); // C5
  assert.equal(exact(mycielski(2)).chi, 4); // Grötzsch
  assert.equal(exact(mycielski(3)).chi, 5);
  assert.equal(exact(makeGraph(5, range(5).flatMap((u) => range(5).filter((v) => v > u).map((v) => [u, v])))).chi, 5);
});

test("exact agrees with brute force on small random graphs", () => {
  const r = rng(11);
  for (let i = 0; i < 40; i++) {
    const g = gnp(7, 0.5, r);
    let best = g.n;
    const col = new Array(g.n).fill(0);
    const bt = (v, k) => { // try every colouring with at most k colours
      if (v === g.n) return true;
      for (let c = 1; c <= k; c++) if ([...g.adj[v]].every((u) => u > v || col[u] !== c)) { col[v] = c; if (bt(v + 1, k)) return true; }
      return false;
    };
    for (let k = 1; k <= g.n; k++) if (bt(0, k)) { best = k; break; }
    assert.equal(exact(g).chi, g.edges.length ? best : 1);
  }
});

test("DSatur is exact on bipartite graphs", () => {
  const r = rng(5);
  for (let i = 0; i < 20; i++) {
    const g = randomBipartite(12, 12, 0.2, r);
    assert.ok(colourCount(OFFLINE.dsatur(g)) <= 2);
  }
});
