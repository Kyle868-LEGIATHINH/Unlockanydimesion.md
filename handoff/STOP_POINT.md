# Verified Stop Point — 2026-11-09

## Last completed task

The first independent 4×4 reduction phase is implemented and unit-tested:

- 24-center U/D opposite-pair coordinate.
- Exact reverse-distance table over all `C(24, 8) = 735,471` subset states.
- All transitions derived from the NEXUS 36-move outer/wide catalog.
- Reconstruction to typed NEXUS moves.
- 50 independently generated legal 4×4 states reached the U/D grouping invariant and remained structurally valid.

The TPR reference audit is complete in `docs/algorithms/TPR_4X4_AUDIT.md`. No upstream Java or JAR code was copied or bundled.

## Exact unfinished task

The center-pair phase has been wrapped in `fourByFourReduction.worker.ts`, exposed through `FourByFourReductionService`, and connected to the 4×4 diagnostics UI. **That browser-worker/UI integration has built successfully but has not yet received its browser acceptance run.**

After that acceptance check, the next algorithmic task is phase 2: separate the grouped U and D center colors while preserving the phase-1 opposite-pair invariant, then progress through the remaining center pairs.

## Current verification state

- `npm test`: PASS — 10 files, 61 tests.
- `npm run typecheck`: PASS.
- `npm run build`: PASS.
- Production build emits a non-failing size warning for the lazy Three.js viewport chunk (~502 kB minified).
- Failing automated tests: none.
- Unverified: browser execution of the new U/D center-phase worker/UI button; full 4×4 center solving; wing pairing; OLL/PLL parity; random full-state 4×4 solve/replay; 4×4 memory benchmark.

## Exact first action tomorrow

Start the existing Vite app, create and inner/wide-scramble a 4×4, run **“Run verified U/D center phase”** in 3D Solver, and confirm:

1. Worker initialization/search completes without blocking or console errors.
2. UI reports `U/D pair grouped: YES`.
3. NEXUS structural validation and render synchronization remain valid.
4. Undo history contains the returned stage moves.
5. Actual preparation/search time and available memory delta are recorded.

Only after this passes should phase-2 center separation implementation begin.
