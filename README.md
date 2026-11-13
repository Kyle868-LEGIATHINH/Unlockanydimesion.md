# NEXUS — Universal Rubik Solver

**UNLOCK EVERY DIMENSION**

NEXUS is a TypeScript/React engineering application for discrete Rubik's Cube and cuboid state, independent Three.js rendering, legal layer moves, verified solving, and playback.

## Current verified delivery

The complete 2×2, 3×3, and 4×4 workflows are implemented:

> Create → Scramble → Solve (two-phase worker) → Independently verify → Animate → Solved

Puzzle generation, rendering, legal movement, and solving are separate capabilities. Generic cubes and cuboids can be generated and manipulated. The verified 4×4 solver composes center solving, 12-dedge wing pairing, explicit OLL/PLL parity classification and correction, a reduced 3×3 finish, and one final independent replay from the original scramble.

5×5 reduction is in progress: its piece/action coordinates, complete nine-stage solver for all 54 centers, strict reduced-edge identity pairing, and transported-center-frame midge orientation are verified. Parity and full solving are not implemented.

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
npm run soak:4x4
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
| WebGL context recovery and accessible fallback | Completed and browser-verified |
| Cuboid-aware legal layer moves | Completed |
| Scramble, reset, undo, redo, algorithms | Completed |
| 3×3 Kociemba two-phase solve in worker | Completed |
| Independent solution verification | Completed |
| Solution transport/playback | Completed |
| 2×2 exact corner solver | Completed and independently verified |
| 4×4 centers + 12-dedge wing pairing in worker | Completed and independently replay-verified |
| 4×4 parity handling + full solve orchestration | Completed and browser-verified |
| 4×4 reduced-state finisher | Completed for parity-free reduced states |
| 5×5–7×7 generation, moves, rendering, validation | Implemented and regression-tested |
| 5×5 coordinate/action foundation | Completed and independently transform-verified |
| 5×5 x-center orbit solving | Completed and replay-verified |
| 5×5 fixed-frame + T-center solving | Completed and replay-verified |
| Full 5×5 center solving | Completed and independently replay-verified |
| 5×5 strict wing–midge identity pairing | Completed and replay-verified for deterministic seeds 1–20 |
| 5×5 frame-aware reduced-edge orientation | Completed and independently transform-verified |
| Full 5×5 solving | In Progress |
| General cuboid solvers | Not Started |
| Direct pointer layer dragging | Completed |
| Tauri/macOS packaging | Not Started |

See [`CODEX_START_HERE.md`](CODEX_START_HERE.md) for the authoritative continuation point and the 4×4/5×5 documents under [`docs/algorithms`](docs/algorithms) for the current reduction designs.
