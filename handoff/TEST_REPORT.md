# Test Report

Date: 2026-11-09

## Automated

### `npm test`

- **Result:** PASS
- **Files:** 10 passed
- **Tests:** 61 passed
- **Measured run:** ~0.3 seconds in the development environment

Coverage of behavior:

- Cube, cuboid, and degenerate solved state.
- Structural validation.
- Four-turn and inverse identities.
- Scramble legality.
- Cuboid half-turn legality.
- Notation parser/formatter.
- All 18 standard moves against an independent cubie implementation.
- Facelet legality.
- Real two-phase solve and independent verification.
- Pure gesture mapping across face normals and drag directions.
- Gesture threshold, ambiguity, malformed input, and rectangular cuboid blocking.
- 2×2 corner extraction, move composition, reference normalization, and coordinate rank/unrank.
- Complete 3,674,160-state 2×2 reverse-distance table.
- 100 deterministic 2×2 scrambles independently verified.
- Universal profile legality for cubes, cuboids, and degenerate dimensions.
- 4×4 corner/center/wing classification and all outer/inner basic turns.
- Exact reduced 4×4 facelet projection against all 18 independent 3×3 turns.
- Reduced 4×4 solve followed by full 4×4 independent replay.
- 4×4–7×7 inner/wide 80-move scramble/inverse round trips.
- Specified cuboid legal 60-move scramble/inverse round trips.
- All 36 4×4 outer/wide coordinate transforms against the universal Move Engine.
- Deterministic 200-move 4×4 coordinate composition.
- Exact U/D center-pair table over all 735,471 subset states.
- U/D center grouping on 50 independently generated legal 4×4 states.

### `npm run typecheck`

- **Result:** PASS
- Strict TypeScript project build has no errors.

### `npm run build`

- **Result:** PASS
- Vite 8 production build succeeds.
- Feature pages are code-split.
- Main chunk: approximately 198 kB minified / 64 kB gzip in the recorded build.
- Three.js viewport chunk: approximately 502 kB minified / 128 kB gzip.
- Solver worker: approximately 15 kB.
- 2×2 solver worker: approximately 14 kB.
- 4×4 phase-1 reduction worker: approximately 16 kB.

### `npm audit`

- **Result:** PASS
- Known vulnerabilities: 0.

## Browser acceptance — Chromium

Viewport: 1440×1000, headless Chromium.

1. Loaded Overview and Puzzle Studio.
2. Initialized WebGL with no console errors.
3. Generated and applied a 25-move scramble.
4. Opened 3D Solver.
5. Initialized worker pruning tables.
6. Generated a 20-move verified solution in one recorded run.
7. Separate browser run played all 19 moves of a different generated solution at 80 ms/move.
8. Final UI reported `SOLVED`, `COMPLETED`, and `SYNCED`.
9. Console/page errors: 0.

Additional direct-interaction acceptance:

1. Dragged the visible center sticker horizontally.
2. Exactly one logical move was recorded and the scene returned `SYNCED`.
3. Undo returned move depth to zero and puzzle state to `SOLVED`.
4. Dragged empty viewport space; the rendered image changed while move count remained zero, confirming camera orbit was preserved.
5. Console/page errors: 0.

One recorded solve measured approximately:

- Worker preparation: 249.9 ms.
- Search: 54.8 ms.
- Independent replay: 0.70 ms.
- Total UI operation: 662.5 ms.

These are single-run observations, not universal performance claims.

## Browser acceptance — 2×2

1. Created a real 2×2×2 through Puzzle Studio.
2. Applied a 25-move scramble.
3. Initialized the exact-table worker (137.7 ms in the recorded run).
4. Returned a 10-move solution in the recorded run.
5. Independent replay accepted all 10 moves.
6. Playback ended `SOLVED`, `COMPLETED`, and `SYNCED`.
7. Console/page errors: 0.

## Browser acceptance — partial 4×4

1. Created a real 4×4×4 and executed a non-trivial outer-turn sequence.
2. Diagnostics reported 24/24 centers, 24/24 wings, and 12/12 paired dedges.
3. The reduced-state worker returned a 20-move solution in the recorded run.
4. Independent replay accepted all moves on the original 4×4 state.
5. Playback ended `SOLVED` and `SYNCED`; console errors: 0.
6. A full inner/wide 25-move scramble correctly disabled the finisher and reported unsolved centers plus the measured paired-edge count instead of claiming support.

## Renderer performance comparison

Merged cubie geometry reduced draw calls from 513→219 on 7×7, 925→405 on 4×8×19, and 309→91 on 9×1×10 in headless Chromium. See `docs/testing/PERFORMANCE_REPORT.md` for conditions and FPS samples.

## Not yet tested

- Safari and Firefox.
- Physical macOS trackpad layer gestures (headless mouse-pointer acceptance passed).
- Tauri/macOS package.
- WebGL context recovery.
- Large random solve soak.
- Larger puzzle performance on target hardware.
