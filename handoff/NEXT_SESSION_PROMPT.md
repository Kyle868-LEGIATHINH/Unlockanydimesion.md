# Next Session Prompt

You are continuing **NEXUS — UNIVERSAL RUBIK SOLVER** in the existing repository `/Users/giathinh/WebstormProjects/SolveRubik`.

You are **not** starting a new project. First read:

1. `handoff/ENGINEERING_CONTINUITY.md`
2. `handoff/PROJECT_CONTEXT.md`
3. `handoff/ARCHITECTURE.md`
4. `handoff/IMPLEMENTATION_STATUS.md`
5. `handoff/KNOWN_ISSUES.md`
6. `handoff/TEST_REPORT.md`

Then run:

```bash
npm test
npm run typecheck
npm run build
```

## Exact next task

First execute the browser acceptance checkpoint in `handoff/STOP_POINT.md` for the implemented U/D center-pair worker/UI integration. Do not begin new search code until that exact integration is verified. Then implement phase-2 U/D color separation while preserving the phase-1 invariant.

### Requirements

- Classify all 8 corners, 24 centers, and 24 wing pieces from universal cubie state.
- Define stable center/wing coordinates and test every legal outer and inner-slice move against NEXUS state.
- Validate color counts, piece uniqueness, corner twist, wing pairing, and reachable permutation/parity constraints.
- Implement center solving, then wing pairing, preserving completed reduction stages.
- Detect and solve 4×4 OLL and PLL parity explicitly.
- Produce a real reduced 3×3 state only after centers and dedges satisfy reduction invariants.
- Reuse the verified 3×3 solver through a documented adapter where mathematically valid.
- Run expensive reduction/search work in a Web Worker.
- Convert all reduction and parity algorithms into existing typed `PuzzleMove` values, including inner layers.
- Run the complete result through `verifySolution` from the original 4×4 state.
- Add deterministic stage tests and random legal scramble verification.
- Update all affected handoff documents and test results.

### Acceptance criteria

1. Piece classification and move-coordinate tests cover all 36 basic outer/inner turns.
2. Centers solve to six uniform, correctly placed 2×2 groups.
3. Every pair of wings forms a valid dedge before 3×3 reduction.
4. OLL and PLL parity cases are detected and corrected, not ignored.
5. Multiple deterministic legal 4×4 scrambles independently replay to solved.
6. Search never blocks the main thread.
7. Browser playback ends `SOLVED`, `COMPLETED`, and `SYNCED`.
8. `npm test`, `npm run typecheck`, and `npm run build` pass.
9. Existing 2×2, 3×3, and direct-interaction regressions remain green.
