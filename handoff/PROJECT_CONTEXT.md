# Project Context

## Identity

- Product: NEXUS — UNIVERSAL RUBIK SOLVER
- Tagline: UNLOCK EVERY DIMENSION
- Repository: `/Users/giathinh/WebstormProjects/SolveRubik`
- Primary target: macOS-capable web application; Tauri is a later milestone.

## Product truth

NEXUS separates puzzle generation, state, move legality, rendering, animation, solving, independent verification, and playback. Rendering support never implies solving support.

## Current user-visible result

The application has eight working sections: Overview, Puzzle Studio, 3D Solver, Algorithm Lab, Hardware Monitor, Benchmark, History, and Settings.

Verified complete workflows exist for 2×2, 3×3, and 4×4:

```text
Create → Scramble → Solve → Verify original-state replay → Animate → Solved
```

The 4×4 solver uses four center stages, wing pairing, explicit OLL/PLL classification and correction, and the verified 3×3 finisher. The partial 5×5 implementation has verified coordinates, a complete nine-stage solver for all 54 centers, strict reduced-edge identity pairing across deterministic legal seeds 1–20, and frame-aware midge orientation across all 81 actions. Parity and reduced finishing remain unimplemented, so 5×5 is not connected to the UI or `PuzzleSolver`. 6×6+ cubes and cuboids remain manipulation/rendering capabilities only.

## Continuation rule

Preserve the logical engine, move legality, coordinate contracts, independent verifier, worker boundaries, renderer/state separation, and the dirty worktree. The next priority is read-only 5×5 reduced-edge parity classification, not correction/UI integration or a rewrite.

## Current repository state

- Branch `main`; checkpoint parent `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- Current HEAD is local commit `checkpoint: save NEXUS development progress` (`7a1db860563f40fa047625b6cea3fc9f6d02a788`); this document has intentional post-checkpoint updates.
- No remote/upstream is configured and nothing was pushed.
- The checkpoint commit contains the 31 previously modified tracked files and 52 intentional new project files.
- The verified 5×5 last-two fix, orientation source/test work, and continuity updates are intentional uncommitted project changes.
- Four `.idea/` metadata files remain deliberately untracked.
- `git diff --check` passes.
- The current full test run has 126 passing tests across 28 files; typecheck/build pass.
