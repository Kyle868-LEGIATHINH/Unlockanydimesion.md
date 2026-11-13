# NEXUS — Codex Start Here

Updated: 2026-11-13, verified 5×5 frame-aware reduced-edge orientation milestone

## Repository safety

Continue from the local checkpoint commit in this repository:

```text
/Users/giathinh/WebstormProjects/SolveRubik
```

- Branch: `main`
- Checkpoint parent: `b62b33fe68420df418c03e8f06d84debe5454ae1`
- Current HEAD is the local checkpoint commit containing this document; run `git rev-parse HEAD` for its hash.
- The working tree contains the verified post-checkpoint 5×5 last-two fix, frame-aware orientation coordinate, added regressions, and continuity updates; preserve them.
- No remote/upstream is configured.
- The checkpoint was not pushed.
- Preserve the remaining untracked `.idea/` metadata; it was deliberately excluded from the project commit.
- Do not reset, clean, checkout, stash, or copy from an older Codex worktree.

The current source, this file, `docs/algorithms/FOUR_BY_FOUR_REDUCTION.md`, and `docs/algorithms/FIVE_BY_FIVE_REDUCTION.md` are authoritative. Older handoff prose may describe historical checkpoints.

## Current verified milestone

NEXUS has complete, independently verified solvers for 2×2×2, 3×3×3, and 4×4×4.

The 4×4 flow is:

```text
original legal state
  → four center worker stages
  → 12-dedge wing pairing
  → OLL/PLL parity classification and correction
  → reduced 3×3 worker finish
  → final verifySolution replay from the original state
  → trusted UI playback
```

Manual center/wing/parity stage controls remain in the Solver page for diagnostics, while `FourByFourSolver` provides the one-click full orchestration.

## Work completed in the latest sessions

### Reduced parity classifier

New file:

```text
src/puzzle/solver/four-by-four/reducedParity.ts
```

It derives the standard 12-dedge permutation/orientation state from physical wing identities and slots, reports `parity-free`, `oll`, `pll`, or `oll-and-pll`, and compares dedge permutation parity with corner permutation parity.

The worker returns this metadata after wing pairing. The service independently recomputes and compares it. The reduced finisher is gated before 3×3 worker invocation when parity remains.

### Parity correction

New file:

```text
src/puzzle/solver/four-by-four/parityCorrectionPhase.ts
```

It supplies typed center- and pairing-preserving OLL/PLL toggles. Inner-slice notation is expanded into the existing outer/wide move catalog. Correction is worker-backed, independently replayed, and must end parity-free.

### Full 4×4 solver

New file:

```text
src/puzzle/solver/four-by-four/FourByFourSolver.ts
```

It composes all reduction stages and the reduced 3×3 finisher, then runs a separate final verification from the original 4×4 state. The controller now selects this solver for any 4×4×4 state.

### UI and acceptance

- Solver diagnostics show OLL and PLL parity explicitly.
- A manual verified parity-correction action remains available.
- The 4×4 profile and UI are labelled verified.
- `scripts/browser-four-by-four-solve-acceptance.mjs` exercises the real UI and workers.

### Renderer lifecycle resilience

`PuzzleViewport` now treats WebGL as a recoverable projection of logical state:

- renderer construction and frame failures enter an accessible safe fallback;
- `webglcontextlost` preserves logical state, resolves active animation safely, and pauses rendering;
- `webglcontextrestored` rebuilds all cubie geometry from the current logical state and rechecks synchronization;
- remounting during an active animation consumes the current state instead of replaying a stale transition;
- controller badges, metrics, and synchronization now reflect renderer readiness;
- `PuzzleViewportErrorBoundary` contains unexpected React/renderer failures and offers retry.

Browser acceptance now covers context loss/restoration during a 1,200 ms move, navigation during another move, navigation during verified solution playback, and navigation while the full 4×4 reduction solver is running.

### Verified 5×5 reduction foundation

The project now has stable, tested 5×5 coordinates for fixed centers, x-centers, t-centers, wings, midges, and corners. An 81-action catalog covers outer, individual inner, and two-/three-layer wide turns. Center/edge slot transforms are derived independently from coordinate geometry and cross-checked against the Move Engine.

All 54 centers are now solved in a nine-stage pipeline. The x-center and T-center phases each cover exact 735,471 / 70 / 12,870 / 4,900-state spaces, with a 24-orientation fixed-center normalization phase between them. Single x-center-preserving actions reach only 495 T-center pair masks, so the T-center solver uses coordinate-filtered conjugate/commutator macros that also restore the fixed-center frame. Thirty independent 60-move legal scrambles replay through the composed center solution and end structurally valid with all centers solved.

This is still partial reduction only: strict reduced-edge identity pairing and frame-aware midge orientation are verified, but parity, reduced finish, worker integration, and a complete 5×5 solver remain unimplemented.

### Verified 5×5 reduced-edge identity pairing

`src/puzzle/solver/five-by-five/wingPairPhase.ts` models each reduced edge as two wings plus its midge, generates center-preserving pairing macros, and performs bounded canonical searches.

The seed-8 blocker was a pure midge transposition with all twelve wing pairs already homogeneous. A bounded 15-move 5×5-specific generator now resolves that class while restoring all 54 centers. The macro builder independently admits only center-preserving 10/12 generators.

- 864 unique general pairing macros are generated;
- 298 last-two macros are generated, for 1,162 combined finish candidates;
- the former blocker `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL` is retained as a pure-midge structural regression;
- deterministic legal seeds 1–20 all solve to 12/12 reduced-edge identities with all centers solved and valid Move Engine replay;
- solved-state no-op and unsolved-center rejection remain covered.

Identity pairing alone does not establish orientation; the following independently verified coordinate supplies that missing state before parity and reduced 3×3 finishing.

### Verified 5×5 frame-aware reduced-edge orientation

`fiveByFiveCoordinates.ts` now adds twelve binary midge-orientation values to the exact fixed-center and midge permutations. The six fixed-center identities define one of the 24 transported cube frames. Each midge uses its U/D sticker when available, otherwise its F/B sticker; orientation is zero when that reference sticker occupies the analogous primary face of its current slot after both are expressed in the transported frame.

Move composition is joint and state-aware. For each action, the coordinate reconstructs the reference sticker's world face from the old frame and bit, rotates it when its source layer moves, transforms the fixed-center frame, and measures the result in the destination slot under the new frame. This avoids the rejected fixed-world flip bit for independent middle-slice moves.

Independent raw-cubie tests verify:

- solved-state zero orientation and even flip parity;
- all 81 single-action transforms against actual Move Engine sticker normals;
- every action followed by its inverse;
- a deterministic 360-action random composition;
- middle-slice frame transport and rigid whole-cube rotation invariance;
- conventional outer-turn orientation under the solved frame;
- an explicit case where the naive fixed-world bit disagrees with the transported-frame result.

The coordinate does not yet classify 5×5 parity or correct it. Those remain separate work.

## Verification record

```text
npm test
  PASS — 28 files; 126 tests; 99.95 s
  Includes restored 5×5 seeds 1–20, the pure-midge last-two regression,
  and six frame-aware orientation tests

npm run typecheck
  PASS

npm run build
  PASS — Vite 8.3.7, 2,111 modules transformed
```

Relevant build sizes:

```text
fourByFourReduction.worker: 32.30 kB
PuzzleViewportPanel chunk:  505.86 kB / 128.79 kB gzip
```

The existing non-failing chunk-size warning remains.

Automated algorithm evidence:

- 20 deterministic legal states cover wing pairing, all four parity signatures, correction, and legal reduced projection.
- The default suite includes 12 full-pipeline regressions, including four former 9/12 wing-pair trap states.
- `npm run soak:4x4` passes 256/256 deterministic 40-move inner/wide scrambles with original-state replay. The recorded run measured 97.77 mean moves, 68.05 ms mean total time, 337.80 ms p95, and 454.60 ms maximum.
- 20 deterministic legal 5×5 states cover complete center solving plus strict 12/12 wing–midge identity pairing and Move Engine replay.
- All 81 5×5 actions plus a 360-action random sequence match an independent raw-cubie orientation oracle.

Chromium acceptance:

```text
Scramble: Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B
Verified solution: 91 moves
Final: SOLVED · COMPLETED · STATE VALID · SYNCED
Centers: solved
Dedges: 12 / 12
Parity: parity-free
Page/console errors: 0
```

The Vite servers and headless Chrome were stopped after the run.

Renderer/solver lifecycle acceptance:

```text
WebGL loss during animation: accessible fallback shown
WebGL restoration: logical state rebuilt and SYNCED
Interrupted manual animation: 2 moves preserved after remount
Interrupted 3×3 playback: Move 5 / 5, COMPLETED, SOLVED, SYNCED
Navigation during 4×4 reduction: verified 91-move result returned READY and SYNCED
Page/console errors: 0
```

## Remaining work

The verified 4×4 solver and Chromium renderer lifecycle gate are complete for tested legal Move Engine states. Remaining hardening and roadmap work:

1. Define and independently verify 5×5 reduced-edge parity classification using the paired wing identities and verified frame-aware midge orientation.
2. Add cancellation/progress only if slower target hardware measurements justify it; the recorded 256-case Node soak did not.
3. Add full reachability validation before arbitrary state import/editing.
4. Expand solver and renderer soak coverage across generators, browsers, and target hardware.
5. Keep Tauri/native packaging after web behavior and performance are stable.

## Exact next task

Define a read-only 5×5 reduced-edge parity classifier after strict identity pairing. It must combine the verified frame-aware midge orientation with independently derived wing orientation/placement evidence, reject inconsistent reduced edges, and be cross-checked against legal Move Engine states. Do not begin parity correction, reduced 3×3 finishing, workers, `PuzzleSolver`, or UI integration yet.

## Local Git checkpoint

- Branch: `main`; checkpoint parent: `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- HEAD is local commit `checkpoint: save NEXUS development progress` (`7a1db860563f40fa047625b6cea3fc9f6d02a788`); this document has intentional post-checkpoint updates.
- No remote/upstream is configured.
- Nothing was pushed.
- The commit contains 31 previously modified tracked files and 52 previously untracked project files.
- Four `.idea/` metadata files remain deliberately untracked.
- The current post-checkpoint source, orientation test, wing-pair fix, and continuity edits are intentionally uncommitted and must be preserved.
- `git diff --check` passes.

Major new files in the current worktree include:

```text
docs/algorithms/FIVE_BY_FIVE_REDUCTION.md
docs/algorithms/FOUR_BY_FOUR_REDUCTION.md
scripts/browser-four-by-four-solve-acceptance.mjs
scripts/browser-renderer-recovery-acceptance.mjs
scripts/browser-solver-navigation-acceptance.mjs
scripts/browser-wing-acceptance.mjs
src/components/PuzzleViewportErrorBoundary.tsx
src/puzzle/solver/five-by-five/*
src/puzzle/solver/four-by-four/FourByFourSolver.ts
src/puzzle/solver/four-by-four/*Phase.ts
tests/fiveByFive*.test.ts
tests/fourByFourSolver.test.ts
tests/*Phase.test.ts
```
