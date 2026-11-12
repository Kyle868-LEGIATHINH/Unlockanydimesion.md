# End-of-Day Stop Point — 2026-11-12

## Last completed tasks

The full 4×4 reduction solver is implemented and verified:

- four center worker stages;
- deterministic 12-dedge wing pairing;
- explicit OLL/PLL parity classification;
- replay-verified OLL/PLL correction;
- reduced 3×3 worker finish;
- final `verifySolution` replay from the original 4×4 state.

The last fully green automated baseline before starting 5×5 wing work was 26 files / 116 tests, strict typecheck, and production build. The default 4×4 full-pipeline test includes 12 regressions. `npm run soak:4x4` passes 256/256 deterministic 40-move inner/wide scrambles with original-state replay.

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

## Partial implementation preserved at stop

The new 5×5 reduced-edge stage is partially implemented in:

```text
src/puzzle/solver/five-by-five/wingPairPhase.ts
tests/fiveByFiveWingPairPhase.test.ts
```

Completed within that partial stage:

- reduced-edge identity is defined as two wings matching the midge in the same edge slot;
- center-preserving macro generation is implemented;
- 864 pairing macros and 1,160 finish macros are generated;
- bounded improvement, escape, and canonical outer-setup searches are implemented;
- solved-state no-op and unsolved-center rejection pass;
- deterministic seeds 1–7 were observed to pair all 12 reduced edges.

Unfinished/unverified:

- seed 8 stalls at 10/12 paired reduced edges;
- the bounded last-two search exhausts 66 canonical setups through depth 7;
- failing canonical state: `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`;
- the diagnostic test loop is currently narrowed to seed 8 only;
- wing pairing is not accepted as verified, and frame-aware midge orientation/parity have not started.

## Latest checkpoint gates

```text
npm test
  FAIL — 27 files; 118 passed, 1 failed
  Failure: fiveByFiveWingPairPhase seed 8 last-two search

npm run typecheck
  PASS

npm run build
  PASS — Vite 8.3.7, 2,111 modules transformed
```

The existing non-failing >500 kB viewport chunk warning remains.

## Exact unfinished task

Solve the exact seed-8 last-two class with a bounded center-preserving 5×5 algorithm or macro family. Restore the test loop to seeds 1–20 only after seed 8 passes, then rerun the full suite. Do not move on to midge orientation, parity, workers, or UI integration first.

The recorded 256-case soak measured 68.05 ms mean, 337.80 ms p95, and 454.60 ms maximum total pipeline time, so cancellation/progress is not currently justified by Node search time alone. Arbitrary imported-state reachability validation remains separate work.

## Git checkpoint

- Branch `main`; checkpoint parent `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- Current HEAD is the local `checkpoint: save NEXUS development progress` commit containing this file; run `git rev-parse HEAD` for its immutable hash.
- No remote/upstream is configured and nothing was pushed.
- The commit contains 31 previously modified tracked files and 52 intentional new project files.
- Four `.idea/` metadata files remain deliberately untracked; no project changes are staged or uncommitted.
- Pre-commit `git diff --check`: PASS.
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
