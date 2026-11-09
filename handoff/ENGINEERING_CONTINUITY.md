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

The 3×3 workflow is verified:

`Create → Scramble → Solve → Verify → Animate → Solved`

The current baseline is 21 passing tests, strict typecheck, successful production build, zero known npm vulnerabilities, and browser acceptance runs with no console errors.

## Current priority

Implement the 4×4 reduction solver progressively: first tested center/wing/corner classification and reduction coordinates, then center solving, wing pairing, parity handling, reduced 3×3 solving, and full independent replay. Do not mark 4×4 solving complete before every stage verifies.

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
