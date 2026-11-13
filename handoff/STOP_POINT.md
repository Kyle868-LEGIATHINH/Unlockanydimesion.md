# Stop Point — 2026-11-13

## Last completed tasks

The full 4×4 reduction solver is implemented and verified:

- four center worker stages;
- deterministic 12-dedge wing pairing;
- explicit OLL/PLL parity classification;
- replay-verified OLL/PLL correction;
- reduced 3×3 worker finish;
- final `verifySolution` replay from the original 4×4 state.

The current automated baseline is 28 files / 126 tests, strict typecheck, and production build. The default 4×4 full-pipeline test includes 12 regressions. `npm run soak:4x4` passes 256/256 deterministic 40-move inner/wide scrambles with original-state replay.

Chromium acceptance used `Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B`. The real UI/workers returned a verified 91-move solution and playback ended `SOLVED`, `COMPLETED`, `STATE VALID`, and `SYNCED` with no page or console errors.

The renderer lifecycle hardening is also implemented and browser-verified:

- WebGL context loss during a 1,200 ms layer animation shows an accessible fallback while logical state remains safe;
- context restoration rebuilds geometry from logical state and returns to `SYNCED`;
- navigation/remount during another animation preserves both logical moves;
- verified 3×3 playback survives navigation and ends 5/5, `COMPLETED`, `SOLVED`, and `SYNCED`;
- the full 4×4 solver survives navigation during reduction and returns a verified 91-move result in `READY` state;
- both lifecycle harnesses reported zero page/console errors.

The verified 5×5 foundation is also in place:

- stable coordinates separate 6 fixed centers, 24 x-centers, 24 t-centers, 24 wings, 12 midges, and 8 corners;
- 81 unique outer/inner/wide actions have independent slot transforms cross-checked against the Move Engine;
- the full 24-piece x-center orbit is solved through exact 735,471 / 70 / 12,870 / 4,900-state phases;
- the six-piece fixed-center frame is normalized over all 24 legal orientations;
- T-center macros restore both solved x-centers and the fixed frame, expanding the directly reachable 495 pair masks to the full 735,471-state space;
- four exact T-center phases cover 735,471 / 70 / 12,870 / 4,900 states;
- 30 deterministic legal 60-move states independently replay through the nine-stage pipeline and end valid with all 54 centers solved.

The 5×5 reduced-edge identity stage is now also verified:

- each reduced edge requires both wings to match its midge identity;
- 864 general pairing macros and 298 last-two macros preserve all solved centers;
- the former seed-8 blocker was classified as a pure transposition of two midges with all wing pairs homogeneous;
- a bounded 15-move generator closes that class while restoring all 54 centers;
- deterministic legal seeds 1–20 replay through the Move Engine and finish valid at 12/12 strict identities;
- a direct structural regression retains `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`.

The 5×5 frame-aware midge orientation coordinate is also verified:

- the fixed-center identities define the transported cube frame;
- each midge stores one binary orientation measured in that frame;
- joint transforms cover all 81 outer, inner, and wide actions;
- all action/inverse pairs and a deterministic 360-action sequence agree with raw Move Engine cubie geometry;
- central-slice tests distinguish the transported-frame result from a naive fixed-world bit;
- rigid whole-cube rotations preserve all bits and solved-frame outer turns match the conventional edge rule.

## Current implementation boundary

The verified 5×5 work remains isolated in:

```text
src/puzzle/solver/five-by-five/wingPairPhase.ts
src/puzzle/solver/five-by-five/fiveByFiveCoordinates.ts
tests/fiveByFiveOrientation.test.ts
tests/fiveByFiveWingPairPhase.test.ts
```

Identity placement and frame-aware midge/reduced-edge orientation are verified. Parity classification, correction, reduced finishing, workers, service/controller integration, UI integration, and a complete 5×5 solver have not started.

## Latest checkpoint gates

```text
npm test
  PASS — 28 files; 126 tests; 99.95 s

npm run typecheck
  PASS

npm run build
  PASS — Vite 8.3.7, 2,111 modules transformed
```

The existing non-failing >500 kB viewport chunk warning remains.

## Exact unfinished task

Define and independently verify a read-only reduced-edge parity classifier using paired wing placement plus the verified frame-aware midge orientation. Reject inconsistent reduced edges. Do not begin correction, reduced finishing, workers, or UI integration first.

The recorded 256-case soak measured 68.05 ms mean, 337.80 ms p95, and 454.60 ms maximum total pipeline time, so cancellation/progress is not currently justified by Node search time alone. Arbitrary imported-state reachability validation remains separate work.

## Git checkpoint

- Branch `main`; checkpoint parent `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- Current HEAD is the local `checkpoint: save NEXUS development progress` commit containing this file; run `git rev-parse HEAD` for its immutable hash.
- No remote/upstream is configured and nothing was pushed.
- The commit contains 31 previously modified tracked files and 52 intentional new project files.
- The verified last-two fix, orientation source/test work, and continuity updates are intentional post-checkpoint working-tree changes.
- Four `.idea/` metadata files remain deliberately untracked.
- `git diff --check`: PASS.
- No files were reset, cleaned, stashed, discarded, or overwritten.

## Exact checkpoint file inventory

Modified tracked files included in the checkpoint commit (31):

```text
README.md
docs/algorithms/TPR_4X4_AUDIT.md
docs/testing/TESTING_STRATEGY.md
handoff/ARCHITECTURE.md
handoff/DEVELOPMENT_LOG.md
handoff/ENGINEERING_CONTINUITY.md
handoff/HANDOFF_CHANGELOG.md
handoff/IMPLEMENTATION_STATUS.md
handoff/KNOWN_ISSUES.md
handoff/NEXT_SESSION_PROMPT.md
handoff/PROJECT_CONTEXT.md
handoff/REMAINING_TASKS.md
handoff/STOP_POINT.md
handoff/TEST_REPORT.md
index.html
package.json
src/app/usePuzzleController.ts
src/components/PuzzleViewportPanel.tsx
src/pages/PuzzleStudioPage.tsx
src/pages/SolverPage.tsx
src/puzzle/core/puzzleProfile.ts
src/puzzle/moves/notation.ts
src/puzzle/renderer/three/PuzzleViewport.tsx
src/puzzle/solver/four-by-four/FourByFourReductionService.ts
src/puzzle/solver/four-by-four/ReducedFourByFourSolver.ts
src/puzzle/solver/four-by-four/fourByFourReduction.worker.ts
src/puzzle/solver/four-by-four/reductionProtocol.ts
src/puzzle/solver/three-by-three/ThreeByThreeSolver.ts
src/styles/global.css
tests/notation.test.ts
tests/puzzleProfile.test.ts
```

New project files included in the checkpoint commit (52):

```text
CODEX_START_HERE.md
docs/algorithms/FIVE_BY_FIVE_REDUCTION.md
docs/algorithms/FOUR_BY_FOUR_REDUCTION.md
public/favicon.svg
scripts/browser-four-by-four-solve-acceptance.mjs
scripts/browser-renderer-recovery-acceptance.mjs
scripts/browser-solver-navigation-acceptance.mjs
scripts/browser-wing-acceptance.mjs
src/components/PuzzleViewportErrorBoundary.tsx
src/puzzle/moves/moveHistory.ts
src/puzzle/renderer/three/puzzleLighting.ts
src/puzzle/renderer/three/vertexColors.ts
src/puzzle/solver/five-by-five/FiveByFiveCenterSolver.ts
src/puzzle/solver/five-by-five/fiveByFiveCoordinates.ts
src/puzzle/solver/five-by-five/fiveByFiveMoves.ts
src/puzzle/solver/five-by-five/fixedCenterFramePhase.ts
src/puzzle/solver/five-by-five/tCenterMacros.ts
src/puzzle/solver/five-by-five/tCenterPairPhase.ts
src/puzzle/solver/five-by-five/tCenterRemainingPhase.ts
src/puzzle/solver/five-by-five/tCenterSeparationPhase.ts
src/puzzle/solver/five-by-five/tCenterSidePairPhase.ts
src/puzzle/solver/five-by-five/wingPairPhase.ts
src/puzzle/solver/five-by-five/xCenterPairPhase.ts
src/puzzle/solver/five-by-five/xCenterRemainingPhase.ts
src/puzzle/solver/five-by-five/xCenterSeparationPhase.ts
src/puzzle/solver/five-by-five/xCenterSidePairPhase.ts
src/puzzle/solver/four-by-four/FourByFourSolver.ts
src/puzzle/solver/four-by-four/centerSeparationPhase.ts
src/puzzle/solver/four-by-four/parityCorrectionPhase.ts
src/puzzle/solver/four-by-four/reducedParity.ts
src/puzzle/solver/four-by-four/remainingCentersPhase.ts
src/puzzle/solver/four-by-four/sideCenterPairPhase.ts
src/puzzle/solver/four-by-four/sideCenterSeparationPhase.ts
src/puzzle/solver/four-by-four/wingPairPhase.ts
src/puzzle/solver/three-by-three/normalizeOrientation.ts
tests/centerSeparationPhase.test.ts
tests/customScramble.test.ts
tests/fiveByFiveCenterSolver.test.ts
tests/fiveByFiveCoordinates.test.ts
tests/fiveByFiveTCenterPairPhase.test.ts
tests/fiveByFiveTCenterSeparationPhase.test.ts
tests/fiveByFiveWingPairPhase.test.ts
tests/fiveByFiveXCenterCompletion.test.ts
tests/fiveByFiveXCenterPairPhase.test.ts
tests/fiveByFiveXCenterSeparationPhase.test.ts
tests/fourByFourSolver.test.ts
tests/parityCorrectionPhase.test.ts
tests/reducedParity.test.ts
tests/remainingCentersPhase.test.ts
tests/renderColors.test.ts
tests/sideCenterPairPhase.test.ts
tests/wingPairPhase.test.ts
```

IDE metadata deliberately excluded and left untracked (4):

```text
.idea/.name
.idea/SolveRubik.iml
.idea/modules.xml
.idea/vcs.xml
```
