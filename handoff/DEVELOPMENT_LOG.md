# Development Log

## 2026-11-09 — Foundation through verified 3×3 delivery

### Repository inspection

- Located the only matching repository at `/Users/giathinh/WebstormProjects/SolveRubik`.
- Confirmed Git had no commits.
- Preserved `.idea/` user metadata.
- Replaced only the one-line placeholder `index.js`.

### Foundation

- Established Vite, React, strict TypeScript, Vitest, and production build configuration.
- Added the NEXUS design system, responsive application shell, and eight required sections.
- Added lazy feature-page loading.
- Updated Vite/Vitest to current secure versions after audit findings; final audit is clean.

### Puzzle engine

- Added generic integer cubie state for cubes, cuboids, and degenerate dimensions.
- Added signed orientation matrices and local stickers.
- Added shape-aware legal movement, standard/generic notation, scrambles, inverses, and validation.
- Fixed direct 180° coordinate transforms for unequal cuboid cross-sections.
- Corrected U/D Singmaster signs using independent facelet tests.

### Rendering

- Added direct Three.js scene management and OrbitControls.
- Added independent cubie groups, shared geometry/materials, actual stickers, temporary pivot animation, exact snapping, and render/state checks.
- Added measured FPS/draw-call telemetry.

### Solver

- Selected `@turnwise/cube-solver` after comparing maintained two-phase packages.
- Isolated its synchronous Kociemba search in a Web Worker.
- Added NEXUS facelet conversion, stable solver interface, typed protocol, result conversion, timeout, and error handling.
- Added mandatory independent replay verification.

### Application functions

- Added dimension creation, reset, scramble, undo, redo, single/multi-layer controls, Algorithm Lab, and move log.
- Added solver playback controls and speed.
- Added honest hardware telemetry, real local benchmarks, local history, and settings.

### Verification

- 11 automated tests pass.
- Typecheck passes.
- Production build passes.
- Dependency audit reports zero vulnerabilities.
- Browser acceptance completed with no console errors.
- End-to-end create/scramble/solve/verify/playback/solved flow passed.

### Budget/provider work

- Confirmed exact primary model in live OpenCode catalog.
- Initially inspected alternate model routes; they are no longer part of the execution workflow.
- Confirmed local exact token metadata is accessible.
- Kept USD status UNKNOWN because the configured gateway has no documented billing endpoint.
- Added an external conservative monitoring script.

### Ownership directive update

- GPT-5.6 Sol assumed sole primary ownership.
- Removed Gemini-specific handoff dependency.
- Converted continuation documentation for human or future explicitly authorized engineering recovery.

### Direct 3D interaction

- Added `src/puzzle/interactions/layerGesture.ts` as pure geometry logic.
- Mapped sticker-plane world drags with `normal × drag` into signed layer axes.
- Added threshold, diagonal ambiguity, bounds, normal, and cuboid legality handling.
- Added sticker raycasting, pointer capture, hover/drag affordances, and OrbitControls arbitration.
- Added ten unit tests for gesture mapping.
- Browser-verified a sticker drag created exactly one move, synchronized after animation, and undo returned to solved.
- Browser-verified an empty-space drag changed the rendered camera view while move count remained zero.

### Verified 2×2 exact solver

- Added standard corner permutation/twist extraction from actual NEXUS stickers.
- Added all 24 legal whole-cube orientations and DBL reference normalization.
- Added 5,040 permutation and 729 orientation transition tables.
- Added exact reverse breadth-first distance for 3,674,160 normalized states.
- Added a dedicated worker and `PuzzleSolver` adapter.
- Integrated 2×2 selection into the existing controller, verifier, UI, playback, history, and status displays.
- Added six tests, including coordinate round trips and 100 deterministic scrambles.
- Browser-verified a 25-move scramble solved in 10 moves in the recorded run; table preparation measured 137.7 ms, replay verified, final status solved/synced, and no console errors occurred.

### Universal engine expansion and partial 4×4

- Added reusable puzzle profiles for cubes, cuboids, and degenerate cuboids.
- Expanded scrambles to include inner and wide layers for larger/non-uniform puzzles while preserving conventional 2×2/3×3 outer scrambles.
- Added universal corner/edge/center classification and orbit metadata for 2×2 through 7×7.
- Added 4×4 corner, center, and wing observations plus reduction diagnostics.
- Added exact reduced-facelet projection and verified it against all 18 independent 3×3 turns.
- Added a deliberately limited 4×4 reduced-state finisher in a worker; it does not claim to solve unsolved centers, unpaired wings, or parity.
- Browser-verified the reduced-state 4×4 finisher and separately verified that a full inner scramble disables it.
- Added 27 additional tests for profiles, 4×4 reduction state, larger cubes, and specified cuboids; suite now has 54 tests.

### Measured renderer optimization

- Replaced separate visible body/sticker meshes with one cached vertex-colored visual mesh per cubie.
- Kept independent cubie groups, temporary pivots, and separate non-rendered sticker hit planes.
- Reduced measured draw calls by 57.3% on 7×7, 56.2% on 4×8×19, and 70.6% on 9×1×10.
- Re-ran direct sticker dragging after the optimization; one move/undo and synchronization remained correct.

### TPR audit and 4×4 center phase 1

- Audited TPR source, three-phase search, Java/min2phase dependency, generated disk tables, stale maintenance state, known issues, and conflicting source/README license signals.
- Rejected direct Java/JAR integration and automatic transpilation; documented a clean TypeScript-worker-first architecture with Rust/WASM reserved for measured need.
- Added stable 24-center/24-wing/8-corner coordinates and independently derived all 36 outer/wide transforms.
- Added exact U/D center-pair reverse distances for all 735,471 subset states.
- Verified the phase on 50 independently generated legal states.
- Added a worker service and UI trigger. Build/typecheck pass; browser acceptance is the exact pending checkpoint.

### Verified full 4×4 reduction solver — 2026-11-12

- Completed all four center stages and deterministic 12-dedge wing pairing.
- Added a Kociemba-compatible reduced parity classifier with parity-free, OLL, PLL, and combined signatures.
- Cross-checked signatures against independent `EdgeFlipError` and `ParityError` projection validation.
- Added center- and pairing-preserving OLL/PLL correction macros using typed NEXUS outer/wide moves.
- Added worker/service/controller/UI parity metadata and a manual verified correction action.
- Added `FourByFourSolver` to compose reduction, parity correction, reduced 3×3 finishing, and a final original-state `verifySolution` replay.
- Verified 8 deterministic full 30-move inner/wide scrambles and 20 wing/parity states.
- Expanded automated coverage to 19 files / 96 tests; typecheck and production build pass.
- Browser-verified a real 91-move 4×4 solution and playback ending SOLVED, COMPLETED, STATE VALID, and SYNCED with zero page/console errors.

### 4×4 soak and wing-search hardening — 2026-11-12

- Added a configurable full-pipeline soak harness and `npm run soak:4x4`.
- The first 64-case run found four deterministic legal states that stalled at 9/12 paired dedges.
- Preserved those seeds as default regressions.
- Added a bounded canonical beam escape over center-restoring pairing macros before the last-two phase.
- Passed 256/256 deterministic 40-move inner/wide scrambles with original-state replay.
- Recorded 70–130 moves, 97.77 mean moves, 68.05 ms mean total time, 337.80 ms p95, and 454.60 ms maximum in the Node run.

### Renderer lifecycle and interrupted-navigation hardening — 2026-11-12

- Added explicit renderer states for initialization, readiness, context loss, and failure.
- Added safe handling for WebGL construction/render failures plus an accessible fallback and retry path.
- Added `webglcontextlost` handling that preserves logical state and safely resolves an active visual transition.
- Added restoration that reconstructs all Three.js cubies from the current logical state and reruns synchronization checks.
- Added a React error boundary around the viewport and renderer-aware controller metrics/badges.
- Added `browser-renderer-recovery-acceptance.mjs`; it passed context loss/restoration during animation and navigation/remount with two logical moves preserved and zero browser errors.
- Added `browser-solver-navigation-acceptance.mjs`; verified 3×3 playback completion after navigation and a verified 91-move 4×4 result after navigation during reduction.
- Fixed browser harness false negatives caused by truncated state-key text and same-document CDP navigation races.
- The automated baseline at that checkpoint remained 19 files / 96 tests with passing typecheck and production build.

### Verified 5×5 coordinates and complete x-center orbit — 2026-11-12

- Added stable coordinates for fixed centers, x-centers, t-centers, wings, midges, and corners.
- Added 81 unique search-relevant outer, individual inner, and two-/three-layer wide actions.
- Derived center/edge slot transforms from independent coordinate geometry and cross-checked every action against the Move Engine.
- Verified coordinate composition across a deterministic 300-action sequence.
- Rejected a naive Kociemba midge flip coordinate after tests showed it is not composable when independent middle-slice moves change the center frame; retained exact midge permutation only.
- Added exact four-phase x-center solving over 735,471, 70, 12,870, and 4,900 states.
- Replayed 30 independently generated legal 50-move states through the complete x-center pipeline.
- Expanded the full suite to 23 files / 109 tests; typecheck and production build pass.

### Verified complete 5×5 center reduction — 2026-11-12

- Measured the x-center-preserving single-action subgroup and found it reaches only 495 of 735,471 T-center pair masks.
- Added generated conjugate/commutator macros filtered by exact x-center, fixed-frame, and T-center coordinate effects.
- Added an exact six-piece fixed-center normalization phase covering all 24 legal cube orientations.
- Added exact four-phase T-center solving over 735,471, 70, 12,870, and 4,900 states while preserving x-centers and the fixed frame.
- Added `FiveByFiveCenterSolver` to compose nine stages and independently replay the final sequence.
- Replayed 30 legal 60-move states through complete 54-center solving.
- Expanded the full suite to 26 files / 116 tests; typecheck and production build pass.

### Partial 5×5 reduced-edge pairing and end-of-day checkpoint — 2026-11-12

- Added a 12-group reduced-edge identity model: each group requires two wings matching its midge identity.
- Added center-preserving pairing macro generation, bounded improvement/escape search, inherited and composed finishing macros, and canonical outer-setup search.
- Generated 864 general pairing macros and 1,160 finish macros.
- Exploratory deterministic seeds 1–7 paired all 12 reduced edges while preserving all centers.
- Seed 8 reproducibly stalls at 10/12; the last-two search exhausts 66 canonical setups through depth 7.
- Preserved blocker state: `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`.
- Narrowed the test loop temporarily to seed 8 for tomorrow's diagnosis; this is diagnostic state, not accepted coverage.
- Current full suite: 27 files, 118 passing tests, 1 failing test. Typecheck and production build pass.
- No reset, clean, stash, discard, or push was performed. The preserved project state was included in the local `checkpoint: save NEXUS development progress` commit containing this log; its parent is `b62b33fe68420df418c03e8f06d84debe5454ae1`.
- The commit contains 31 previously modified tracked files and 52 intentional new project files. Four `.idea/` metadata files remain deliberately untracked. Pre-commit `git diff --check` passed.

### Verified 5×5 reduced-edge identity pairing — 2026-11-13

- Reproduced the exact seed-8 canonical blocker `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL`.
- Identified the missing class as a pure transposition of two midges while all twelve wing pairs were already homogeneous.
- Derived and added a bounded 15-move, center-preserving 5×5 last-two generator for that structural class.
- Increased the prepared finish inventory from 1,160 to 1,162 combined candidates: 864 general pairing macros plus 298 last-two macros.
- Added a direct pure-midge structural regression and restored the legal deterministic loop to seeds 1–20 with seed 8 first.
- Replayed every solution through the Move Engine; all cases end valid with all 54 centers solved and 12/12 strict wing–midge identities.
- Full gates pass: 27 test files / 120 tests, strict typecheck, production build, and `git diff --check`.
- Advanced the next task to a center-frame-aware reduced-edge orientation coordinate; parity, reduced finishing, workers, and UI integration remain deferred.

### Verified 5×5 frame-aware reduced-edge orientation — 2026-11-13

- Defined the six fixed-center identities as a transported cube frame over the 24 proper cube rotations.
- Added twelve binary midge-orientation values using the conventional U/D reference sticker, or F/B when no U/D sticker exists, measured against the current slot in that transported frame.
- Implemented joint frame/orientation composition for all 81 actions without using a fixed XOR delta; selected reference faces rotate in world space and are reinterpreted under the transformed center frame.
- Added a raw-cubie oracle that reads fixed-center colors and actual sticker normals independently of the production coordinate extractor.
- Verified all 81 single actions, all action/inverse pairs, a deterministic 360-action random sequence, middle-slice frame transport, rigid whole-cube rotations, conventional outer-turn behavior, binary/even-parity invariants, and a naive fixed-world counterexample.
- Preserved the complete center pipeline, deterministic wing-pair seeds 1–20, and pure-midge last-two regression.
- Full gates pass: 28 test files / 126 tests in 99.95 seconds, strict typecheck, production build, and `git diff --check`.
- Parity classification, correction, reduced finishing, workers, and UI integration remain deferred.
