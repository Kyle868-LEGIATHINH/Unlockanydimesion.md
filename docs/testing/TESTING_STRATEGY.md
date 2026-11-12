# Testing Strategy

## Automated tests

`npm test` currently verifies:

- Solved cube and cuboid generation.
- Surface cubie counts and structural invariants.
- Four quarter-turn identity.
- Sequence/inverse round trips.
- Legal scramble generation.
- Cuboid quarter-turn rejection and half-turn correctness.
- Standard and explicit-layer notation.
- Exact invalid-token reporting.
- All 18 NEXUS face moves against an independent cubie model.
- 3×3 facelet legality.
- Real two-phase solve followed by independent NEXUS verification.
- Gesture-to-layer mapping for all face orientations, thresholds, ambiguity, and cuboid blocking.
- Exact 2×2 tables, complete 4×4 center/wing/parity phases, and full original-state replay.
- Deterministic 4×4 regressions and the configurable 256-case soak harness.
- 5×5 orbit/action coordinates, all 81 transforms, a 300-action composition sequence, exact x/T-center state spaces, fixed-frame normalization, and 30 complete center replays.

## Browser acceptance

The 2026-11-09 browser run used headless Chromium at 1440×1000 and verified:

- Overview and Puzzle Studio load.
- WebGL canvas initializes.
- A 25-move scramble changes the actual state.
- Worker solver initializes and returns a solution.
- Independent replay accepts the result.
- Playback applies every solution move.
- Final application state reports `SOLVED`, `COMPLETED`, and `SYNCED`.
- No console or page errors were observed.

The 2026-11-12 browser lifecycle runs additionally verified:

- WebGL context loss during an active animation and accessible fallback display.
- Context restoration, full geometry rebuild from logical state, and synchronization.
- Route remount during manual animation with logical moves preserved.
- Route remount during verified solution playback through completion.
- Route remount while the full 4×4 reduction solver was running.
- Zero console or page errors across the lifecycle runs.

## Required additions

- Randomized multi-scramble solver soak test in CI.
- Performance baselines on target macOS hardware.
- Renderer lifecycle coverage in Safari and Firefox.
- Tauri startup and packaging tests once desktop delivery begins.
