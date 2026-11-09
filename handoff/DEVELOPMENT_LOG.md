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
