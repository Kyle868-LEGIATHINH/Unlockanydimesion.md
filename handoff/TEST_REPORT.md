# Test Report

Date: 2026-11-13

## Automated gates

### `npm test`

- PASS — 28 files; 126 tests; 99.95 seconds.
- Includes restored deterministic legal 5×5 wing seeds 1–20 with seed 8 first.
- Includes a direct structural regression for the former pure-midge blocker `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`.
- Macro inventory: 864 pairing macros, 298 last-two macros, 1,162 combined finish candidates.
- Includes 20 deterministic center/wing/parity states covering all four parity signatures.
- Default full-pipeline coverage includes 12 deterministic regressions.
- Includes six frame-aware 5×5 midge-orientation tests.

### `npm run soak:4x4`

- PASS — 256/256 deterministic 40-move inner/wide scrambles.
- Solution length: 70 minimum, 97.77 mean, 130 maximum.
- Total pipeline time: 68.05 ms mean, 337.80 ms p95, 454.60 ms maximum.
- Mean wing-pair stage: 56.45 ms.
- Parity distribution: 77 parity-free, 58 OLL, 64 PLL, 57 combined.
- Observed heap delta: 41,864,232 bytes; this includes caches and is not a retained-memory claim.

### `npm run typecheck`

- PASS — strict TypeScript project build.

### `npm run build`

- PASS — Vite 8.3.7, 2,111 modules transformed.
- 4×4 reduction worker: 32.30 kB.
- Three.js viewport chunk: 505.86 kB / 128.79 kB gzip.
- Existing non-failing >500 kB warning remains.

### Checkpoint integrity

- `git diff --check`: PASS.
- HEAD remains the local `checkpoint: save NEXUS development progress` commit; nothing was pushed.
- The commit contains 31 previously modified tracked files and 52 intentional new project files.
- The verified 5×5 last-two fix, orientation source/test work, and continuity updates are intentional post-checkpoint working-tree changes.
- Four `.idea/` metadata files remain deliberately untracked.

## Chromium acceptance — full 4×4

Environment: headless Google Chrome, actual React app, actual reduction and 3×3 workers, 80 ms playback.

Scramble:

```text
Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B
```

Result:

- Verified solution length: 91 moves.
- Pre-playback status: READY; independent verifier reported replay reached solved state.
- Final playback: 91/91, `COMPLETED`.
- Final badges: `SOLVED`, `STATE VALID`, `SYNCED`, `VERIFIED`.
- Diagnostics: six solved centers, 12/12 dedges, parity-free, OLL clear, PLL clear.
- Page/console errors: 0.

## Chromium acceptance — renderer recovery

Environment: headless Google Chrome, actual React/Three.js application, `WEBGL_lose_context`, 1,200 ms animation duration.

Result:

- Context loss was triggered during an active move.
- `CONTEXT LOST` and the accessible logical-state-safe fallback appeared.
- Context restoration rebuilt the scene and returned `SYNCED`.
- The first logical move remained applied after recovery.
- Navigation/remount during a second active move preserved both logical moves.
- Final badges: `STATE VALID`, `SYNCED`, `MODIFIED`.
- Fallback absent after restoration; page/console errors: 0.
- The harness passed twice consecutively from fresh documents.

## Chromium acceptance — solver navigation

- Navigated away during verified 3×3 solution playback, remounted the solver, and finished `Move 5 / 5`, `COMPLETED`, `SOLVED`, `STATE VALID`, `SYNCED`, `VERIFIED`.
- Navigated away immediately after starting the full 4×4 reduction solver, remounted the solver, and received the verified 91-move result in `READY` state with `STATE VALID`, `SYNCED`, and `VERIFIED`.
- Page/console errors: 0.

## Automated verification — 5×5 foundation

- 6 fixed-center, 24 x-center, 24 t-center, 24 wing, 12 midge, and 8 corner slots are classified into stable orbits.
- 81 unique actions: 18 outer, 27 individual inner, and 36 two-/three-layer wide turns.
- Every independently derived center/edge transform matches the Move Engine from a nontrivial state.
- A deterministic 300-action coordinate sequence remains exact.
- U/D x-center grouping covers all 735,471 subset states.
- U/D separation covers all 70 grouped arrangements.
- F/B grouping covers all 12,870 remaining-pair states while preserving U/D.
- Final x-center separation covers all 4,900 two-color states.
- 30 deterministic legal 50-move scrambles replay through all four stages and end valid with all 24 x-centers solved.
- Fixed-center normalization covers all 24 legal cube frames while preserving x-centers.
- Single preserving actions reach 495 T-center pair states; filtered conjugate/commutator macros span all 735,471.
- T-center separation, side-pair, and remaining-color tables cover 70, 12,870, and 4,900 states.
- 30 deterministic legal 60-move scrambles independently replay through the nine-stage center pipeline and end valid with all 54 centers solved.

## Automated verification — 5×5 reduced-edge identity pairing

- Reduced-edge identity correctly requires two wings and their midge to share one edge identity.
- The pure midge-transposition last-two generator and all admitted macros preserve all 54 solved centers.
- Solved-state no-op and unsolved-center rejection tests pass.
- Deterministic legal seeds 1–20 replay through the Move Engine and finish valid at 12/12 paired identities.
- Seed 8 is retained first in the regression order, and its former pure-midge class has a direct coordinate-level regression.
- Identity pairing is verified; orientation is intentionally not inferred from identity placement.

## Automated verification — 5×5 frame-aware reduced-edge orientation

- The six fixed-center identities define one of the 24 proper transported cube frames.
- Every midge has one binary reference-sticker orientation measured against its slot in that frame.
- Production extraction matches an independent raw-cubie oracle that reads fixed-center colors and actual sticker normals.
- All 81 actions match the Move Engine from a nontrivial state.
- Every action followed by its inverse restores the complete coordinate.
- A deterministic 360-action random sequence composes exactly.
- Central X/Y/Z slices demonstrate transported-frame behavior and disagree with the deliberately naive fixed-world bit.
- Three rigid whole-cube rotations preserve all twelve solved orientation bits.
- Solved-frame outer moves match the conventional rule: quarter F/B turns flip four midges and the other outer turns do not.
- Orientation values remain binary and legal sequences retain even midge-flip parity.
- This milestone does not classify or correct 5×5 parity.

## Not yet tested

- Additional random generators and target-hardware soak runs.
- Safari and Firefox.
- Physical macOS trackpad gestures.
- Tauri/macOS package.
- Arbitrary imported-state reachability.
- Forced renderer-construction failure in a real browser.
- 5×5 reduced-edge parity classification/correction and complete reduction.
