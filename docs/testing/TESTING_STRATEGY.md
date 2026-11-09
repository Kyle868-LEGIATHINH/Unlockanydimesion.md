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

## Required additions

- Renderer lifecycle tests for interrupted animation and context loss.
- Randomized multi-scramble solver soak test in CI.
- Performance baselines on target macOS hardware.
- Tauri startup and packaging tests once desktop delivery begins.
