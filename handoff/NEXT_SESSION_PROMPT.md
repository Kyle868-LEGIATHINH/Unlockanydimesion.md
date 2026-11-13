# Next Session Prompt

Continue NEXUS in `/Users/giathinh/WebstormProjects/SolveRubik`. Preserve the current working tree on top of checkpoint `7a1db860563f40fa047625b6cea3fc9f6d02a788`. Do not start over, reset, clean, checkout, stash, or discard any tracked or untracked file.

Read, in order:

1. `CODEX_START_HERE.md`
2. `handoff/STOP_POINT.md`
3. `handoff/IMPLEMENTATION_STATUS.md`
4. `handoff/TEST_REPORT.md`
5. `docs/algorithms/FIVE_BY_FIVE_REDUCTION.md`

Then inspect:

```text
src/puzzle/solver/five-by-five/fiveByFiveCoordinates.ts
src/puzzle/solver/five-by-five/fiveByFiveMoves.ts
src/puzzle/solver/five-by-five/wingPairPhase.ts
tests/fiveByFiveCoordinates.test.ts
tests/fiveByFiveOrientation.test.ts
tests/fiveByFiveWingPairPhase.test.ts
```

Run:

```bash
npm test
npm run typecheck
npm run build
```

Expected checkpoint result:

- `npm test`: PASS — 28 files, 126 tests.
- The restored 5×5 wing regression covers deterministic legal seeds 1–20 with seed 8 first.
- The former blocker `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL` has a direct pure-midge structural regression.
- Prepared inventory: 864 pairing macros + 298 last-two macros = 1,162 finish candidates.
- `npm run typecheck`: PASS.
- `npm run build`: PASS, Vite 8.3.7 / 2,111 modules; existing >500 kB warning only.

Verified 5×5 state:

- All 54 centers solve through the nine-stage replay-verified pipeline.
- Strict reduced-edge identity pairing is verified: both wings match the midge identity in all 12 edge slots.
- The seed-8 pure midge-transposition class is closed by a bounded 15-move center-preserving generator.
- Twelve frame-aware midge/reduced-edge orientation bits compose across all 81 actions.
- Orientation is independently checked against raw Move Engine cubie sticker normals, including middle-slice frame transport and a 360-action sequence.
- Orientation does not yet establish reduced-edge parity.

## Exact next task

Define a read-only 5×5 reduced-edge parity classifier after strict identity pairing. It must combine the verified frame-aware midge orientation with independently derived wing orientation/placement evidence and reject any reduced edge whose three pieces do not agree.

Cross-check the classifier on legal Move Engine states before any correction or reduced finishing. Keep all center, identity-pairing, and orientation regressions green. Do not begin parity correction, reduced 3×3 finishing, worker/service/controller integration, UI integration, or full-solver claims first.

Repository state: branch `main`; HEAD `7a1db860563f40fa047625b6cea3fc9f6d02a788`; no remote/upstream exists and nothing was pushed. The current wing-pair fix, orientation source/test work, and continuity updates are intentional uncommitted work. Four `.idea/` metadata files remain intentionally untracked. `git diff --check` passes.
