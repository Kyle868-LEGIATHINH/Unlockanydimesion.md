# Next Session Prompt

Continue NEXUS in `/Users/giathinh/WebstormProjects/SolveRubik`. Start from the local checkpoint commit containing this file. Do not start over, reset, clean, checkout, stash, or discard any tracked or untracked file.

Read, in order:

1. `CODEX_START_HERE.md`
2. `handoff/STOP_POINT.md`
3. `handoff/IMPLEMENTATION_STATUS.md`
4. `handoff/TEST_REPORT.md`
5. `docs/algorithms/FIVE_BY_FIVE_REDUCTION.md`

Then inspect:

```text
src/puzzle/solver/five-by-five/wingPairPhase.ts
tests/fiveByFiveWingPairPhase.test.ts
src/puzzle/solver/five-by-five/FiveByFiveCenterSolver.ts
```

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected checkpoint result before any fix:

- `npm test`: 27 files, 118 passed, 1 failed.
- Failure: seed 8 in `fiveByFiveWingPairPhase.test.ts`.
- Exact error: last-two search exhausted 66 canonical setups through depth 7; 864 pairing macros, 1,160 finish macros.
- Canonical state: `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`.
- `npm run typecheck`: PASS.
- `npm run build`: PASS, Vite 8.3.7 / 2,111 modules; existing >500 kB warning only.

Important diagnostic state:

- The test loop is temporarily `for (let seed = 8; seed <= 8; seed += 1)` to isolate the blocker.
- Seeds 1–7 were observed passing before narrowing the loop.
- All 54 centers are already solved and verified; do not alter or weaken those invariants.
- Reduced-edge pairing means both wings must match the midge identity in each edge slot.
- The partial wing implementation must remain unverified until the complete 1–20 regression passes.

## Exact next task

Add a bounded 5×5-specific last-two macro/algorithm class that solves the exact seed-8 canonical state while preserving all 54 centers. Prefer targeted macro generation or canonical-state reasoning over increasing an unbounded beam/depth.

After seed 8 passes, restore the test loop to seeds 1–20, add/retain seed 8 as an explicit regression, and run `npm test`, `npm run typecheck`, and `npm run build`. Do not begin frame-aware midge orientation, parity, reduced finishing, worker integration, UI integration, or full-solver claims before identity pairing is green.

Repository checkpoint: branch `main`; parent `b62b33fe68420df418c03e8f06d84debe5454ae1`; current HEAD is the local `checkpoint: save NEXUS development progress` commit containing this file. No remote/upstream exists and nothing was pushed. Four `.idea/` metadata files remain intentionally untracked; no project changes should be staged or uncommitted. Pre-commit `git diff --check` passed.
