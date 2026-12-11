# Online graph colouring: a laboratory

Colour a graph one vertex at a time, without seeing the rest of it, and measure what that costs.

**Open it:** https://graphvisual-ashy.vercel.app · **Research notes:** https://imjimil.github.io/work/graph-colouring/

In the online version of graph colouring, vertices arrive one at a time with their edges to the vertices already
there. Each must get a colour at once, different from its neighbours, and can never be recoloured. An algorithm's
*competitive ratio* on a graph is the colours it used divided by the chromatic number χ, the fewest possible.

The laboratory has three parts:

1. **The workbench.** Crown graphs, random two-sided graphs, G(n, p), the Petersen graph, Mycielski graphs, cycles
   and grids, revealed in the order you choose. FirstFit and CBIP colour as vertices arrive; DSatur, RLF,
   smallest-last and Welsh–Powell see the whole graph; an exact solver gives χ.
2. **The adversary.** An adaptive adversary builds a tree against FirstFit or CBIP and forces *k* colours on
   2<sup>k−1</sup> vertices, the classic log *n* lower bound for every online algorithm, played out.
3. **Experiments.** Seeded, rerunnable trials in the browser: FirstFit against CBIP on random two-sided graphs, and
   the offline heuristics against the exact answer on G(n, ½).

## What the experiments show

With seed 2026 and 200 trials a point:

| Random two-sided graphs, average degree 3, random order | n = 16 | 64 | 256 | 512 |
|---|---|---|---|---|
| FirstFit, mean colours | 2.97 | 3.96 | 4.47 | 4.79 |
| CBIP, mean colours | 3.07 | 4.13 | 5.10 | 5.62 |

On typical graphs FirstFit beats CBIP. CBIP earns its place in the worst case: on the crown graph with 128
vertices, revealed in partner pairs, FirstFit uses 64 colours and CBIP 4. Against the adaptive adversary both are
held to exactly *k* colours on 2<sup>k−1</sup> vertices, matching the lower bound.

## The algorithms

| | Kind | Idea | Source |
|---|---|---|---|
| FirstFit | online | smallest colour no earlier neighbour has | |
| CBIP | online, two-sided graphs | smallest colour not used on the other side of the component | Lovász, Saks and Trotter, 1989 |
| DSatur | offline | most distinctly coloured neighbours first | Brélaz, 1979 |
| RLF | offline | one maximal colour class at a time | Leighton, 1979 |
| Smallest-last | offline | reverse of a min-degree peeling | Matula and Beck, 1983 |
| Welsh–Powell | offline | largest degree first | Welsh and Powell, 1967 |
| Exact | offline | branch and bound over DSatur, clique lower bound | |

Online algorithms are written as *players* that receive only the graph revealed so far, so they cannot see ahead.
The 2023 version computed each vertex's component from every vertex revealed by the end of the current step, which
let CBIP look ahead; it also stopped colouring after ten colours. This rebuild fixes both.

## Run it

No dependencies and no build. Serve `site/`:

```sh
npm start        # python3 -m http.server on port 8080
npm test         # node --test: proper colourings, the crown trap, the adversary, exact against brute force
```

## History

Begun in 2023 as a course project at Concordia University (React and D3). Rebuilt in 2026 as plain JavaScript and
SVG.

## References

- L. Lovász, M. Saks and W. T. Trotter. An on-line graph coloring algorithm with sublinear performance ratio. *Discrete Mathematics* 75, 1989.
- A. Gyárfás and J. Lehel. On-line and first fit colorings of graphs. *Journal of Graph Theory* 12, 1988.
- Y. Li, V. V. Narayan and D. Pankratov. Online coloring and a new type of adversary for online graph problems. *Algorithmica* 84, 2022.
- D. Brélaz. New methods to color the vertices of a graph. *Communications of the ACM* 22, 1979.
- F. T. Leighton. A graph coloring algorithm for large scheduling problems. *Journal of Research of the National Bureau of Standards* 84, 1979.
- D. W. Matula and L. L. Beck. Smallest-last ordering and clustering and graph coloring algorithms. *Journal of the ACM* 30, 1983.
- D. J. A. Welsh and M. B. Powell. An upper bound for the chromatic number of a graph and its application to timetabling problems. *The Computer Journal* 10, 1967.

MIT License.
