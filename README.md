# NEXUS — Universal Rubik Solver

**UNLOCK EVERY DIMENSION**

NEXUS is a TypeScript/React engineering application for discrete Rubik's Cube and cuboid state, independent Three.js rendering, legal layer moves, verified solving, and playback.

## Current verified delivery

The complete 3×3 workflow is implemented:

> Create → Scramble → Solve (two-phase worker) → Independently verify → Animate → Solved

Puzzle generation, rendering, legal movement, and solving are separate capabilities. Generic cubes and cuboids can be generated and manipulated; only 3×3×3 currently has a verified solver.

## Run

```bash
npm install
npm run dev
```

If the user npm cache has ownership problems, use an isolated cache without changing permissions:

```bash
npm install --cache /private/var/folders/54/dcdk3rd952z0cfk6nsm1kcvr0000gn/T/opencode/nexus-npm-cache
```

## Quality commands

```bash
npm test
npm run typecheck
npm run build
npm run budget:check
```

## Supported capability matrix

| Capability | Status |
| --- | --- |
| Cube/cuboid generation (1–32 per axis) | Completed |
| Independent visible cubies and stickers | Completed |
| Integer state and discrete orientations | Completed |
| Pivot-based Three.js layer animation | Completed |
| Cuboid-aware legal layer moves | Completed |
| Scramble, reset, undo, redo, algorithms | Completed |
| 3×3 Kociemba two-phase solve in worker | Completed |
| Independent solution verification | Completed |
| Solution transport/playback | Completed |
| 2×2 exact corner solver | Completed and independently verified |
| 4×4 piece analysis and reduced-state finisher | Partial; full reduction/parity solver not implemented |
| 5×5–7×7 generation, moves, rendering, validation | Implemented and regression-tested |
| General cuboid solvers | Not Started |
| Direct pointer layer dragging | Completed |
| Tauri/macOS packaging | Not Started |

See [`handoff/IMPLEMENTATION_STATUS.md`](handoff/IMPLEMENTATION_STATUS.md) and [`handoff/ENGINEERING_CONTINUITY.md`](handoff/ENGINEERING_CONTINUITY.md) for exact continuation context.
