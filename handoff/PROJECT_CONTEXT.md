# Project Context

## Identity

- **Product:** NEXUS — UNIVERSAL RUBIK SOLVER
- **Tagline:** UNLOCK EVERY DIMENSION
- **Repository:** `/Users/giathinh/WebstormProjects/SolveRubik`
- **Primary target:** macOS-capable web application; Tauri packaging is a later milestone.
- **Current milestone:** First major 3×3 delivery is implemented and browser-verified.

## Starting point

On 2026-11-09 the repository had no commits and contained only a one-line placeholder `index.js` and an incomplete `package.json`. There was no application or working code to preserve. The current architecture was established incrementally rather than replacing an existing implementation.

## Product truth

NEXUS distinguishes these capabilities:

1. Puzzle generation.
2. Logical puzzle state.
3. Move legality.
4. Scramble generation.
5. 3D rendering.
6. Interaction and animation.
7. Solving.
8. Independent verification.
9. Playback.

Generic dimensions can be generated, rendered, and moved without implying they can be solved. Only 3×3×3 currently has a verified solver.

## Current user-visible result

The application has eight working navigation sections: Overview, Puzzle Studio, 3D Solver, Algorithm Lab, Hardware Monitor, Benchmark, History, and Settings. The premium dark design follows the required palette.

The full 2×2 and 3×3 workflows work:

`Create → Scramble → Solve → Verify → Animate → Solved`

The 4×4 implementation is explicitly partial: universal state/render/moves, piece classification, reduction diagnostics, and a parity-free reduced-state finisher are implemented. Center solving, wing pairing, and parity algorithms are not.

## Continuation rule

Preserve the logical engine, move legality rules, facelet mapping, independent verifier, and renderer/state separation. Do not replace working modules to chase a different folder layout or rendering framework.
