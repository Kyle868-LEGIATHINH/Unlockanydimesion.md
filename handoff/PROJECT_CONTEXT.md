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

The 4×4 solver uses four center stages, wing pairing, explicit OLL/PLL classification and correction, and the verified 3×3 finisher. The partial 5×5 implementation has verified coordinates and a complete nine-stage solver for all 54 centers. Reduced-edge pairing is now partially implemented but blocked on a deterministic last-two class; it is not verified and is not connected to the UI or `PuzzleSolver`. 6×6+ cubes and cuboids remain manipulation/rendering capabilities only.

## Continuation rule

Preserve the logical engine, move legality, coordinate contracts, independent verifier, worker boundaries, renderer/state separation, and the dirty worktree. The next priority is the exact 5×5 seed-8 last-two reduced-edge blocker, not a rewrite and not a new feature branch.

## Current repository state

- Branch `main`; checkpoint parent `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- Current HEAD is the local `checkpoint: save NEXUS development progress` commit containing this document; use `git rev-parse HEAD` for its immutable hash.
- No remote/upstream is configured and nothing was pushed.
- The checkpoint commit contains the 31 previously modified tracked files and 52 intentional new project files.
- Four `.idea/` metadata files remain deliberately untracked; no project changes are staged or uncommitted.
- Pre-commit `git diff --check` passed.
- The current full test run has 118 passes and one expected failing wing regression; typecheck/build pass.
