# NEXUS Engineering Continuity Guide

## Ownership

GPT-5.6 Sol is the sole primary engineering owner. There is no planned Gemini handoff and no dependency on another model to complete critical work.

This document exists for human recovery or a future explicitly authorized engineering session. It is not a task deferral mechanism.

## Mandatory continuation instruction

You are continuing an existing project. Do not start over. Inspect the repository, execute the tests, read the status documents, and preserve validated architecture before editing.

## Repository

```text
/Users/giathinh/WebstormProjects/SolveRubik
```

Read in order:

1. `PROJECT_CONTEXT.md`
2. `ARCHITECTURE.md`
3. `IMPLEMENTATION_STATUS.md`
4. `KNOWN_ISSUES.md`
5. `TEST_REPORT.md`
6. `REMAINING_TASKS.md`
7. `TOKEN_STATUS.md`

Run before implementation:

```bash
npm test
npm run typecheck
npm run build
```

## Product invariant

NEXUS is a genuine cubie simulation and solver platform. It separates generation, state, move legality, rendering, animation, solving, verification, and playback. Never simulate a turn by recoloring stickers.

## Architecture that must be preserved

- Logical truth is integer cubie state under `src/puzzle/core`.
- Orientation is a discrete signed 3×3 matrix.
- All moves pass `src/puzzle/moves/moveEngine.ts`.
- Cuboid quarter-turn legality depends on a square perpendicular cross-section.
- Three.js is a projection of state, not the source of state.
- Animation uses a temporary pivot and exact final snap.
- Solvers implement `PuzzleSolver` and run expensive work in workers.
- No solver output reaches playback before `verifySolution` succeeds.
- The URFDLB facelet mapping has independent tests for all 18 face turns.
- Unsupported solvers remain explicitly unsupported.

## Current verified milestone

The 2×2, 3×3, and 4×4 workflows are verified:

`Create → Scramble → Solve → Verify → Animate → Solved`

The current verified baseline is 28 passing test files / 126 tests. Strict typecheck and production build pass. Full 4×4 playback has ended solved, completed, valid, and synchronized; 5×5 centers and strict reduced-edge identities pass deterministic legal seeds 1–20, and frame-aware midge orientation composes across all 81 actions.

## Current priority

The 256-case 4×4 soak, Chromium WebGL/navigation gate, complete 5×5 center pipeline, strict reduced-edge identity pairing, and frame-aware orientation coordinate are verified. Resume with read-only reduced-edge parity classification before correction or reduced finishing.

## Engineering standards

- Inspect before editing.
- Add a failing regression test before fixing a mathematical defect.
- Use strict TypeScript; do not hide uncertainty with unchecked `any`.
- Keep core math free of React/Three imports.
- Execute relevant tests after every meaningful change.
- Record actual failures and measurements.
- Do not introduce WASM, WebGPU, instancing, or native code without measured justification.
- Do not claim rendering support means solving support.
- Update continuity documents after milestones.

## Budget policy

The authorized AgentRouter budget is $99 for GPT-5.6 Sol. Exact USD spend is currently UNKNOWN because the configured gateway has no documented billing endpoint. Local token metadata is actual but is not equivalent to cost. Preserve an emergency reserve and do not use another paid provider without explicit authorization.
