# Architecture

## Core boundaries

### State (`src/puzzle/core`)

Owns dimensions, puzzle profiles, universal piece classification, cubies, coordinates, orientation matrices, stickers, solved checks, cloning, and canonical state keys. It imports neither React nor Three.js.

### Move engine (`src/puzzle/moves`)

Owns move normalization, legality, exact coordinate rotation, orientation composition, inverse moves, standard notation, and explicit layer notation.

### Validation (`src/puzzle/validation`)

Owns structural invariants and independent solution replay. It is intentionally separate from the solver.

### Scramble (`src/puzzle/scramble`)

Generates legal dimension-aware moves. Rectangular cuboid cross-sections receive half-turns instead of illegal quarter-turns.

### Interaction (`src/puzzle/interactions`)

Owns pure sticker-plane gesture to typed-move mapping. It has no React or Three.js dependency. The renderer supplies a snapped face normal and world-space plane drag; the mapper returns a move, cancellation, or explicit cuboid block.

### Renderer (`src/puzzle/renderer/three`)

Projects logical state into independent Three.js cubie groups. During a move, affected groups attach to a temporary pivot. Completion reattaches and snaps all transforms from exact state, then checks synchronization.

Each cubie renders as one cached merged vertex-colored mesh rather than separate body/sticker draw calls. Non-rendered layer-1 sticker planes preserve raycasting. This optimization retained independent groups and the pivot transaction.

WebGL is treated as disposable projection state. Context loss preserves the logical cubie state, restoration rebuilds all render groups from that state, and synchronization is revalidated before the renderer returns to ready. An accessible fallback and React error boundary keep the rest of the application usable if rendering is unavailable.

### Solver (`src/puzzle/solver`)

`PuzzleSolver` is the stable interface. `TwoByTwoSolver` normalizes a reference corner and uses an exact 3,674,160-state worker table. `ThreeByThreeSolver` runs two-phase search in a worker. `FourByFourSolver` composes four center stages, wing pairing, OLL/PLL classification and correction, and the reduced 3×3 finisher. Every complete family applies an independent replay trust gate; the 4×4 orchestration replays the final composed sequence from the original state.

The partial 5×5 work is isolated under `solver/five-by-five`: independently derived coordinates/transforms, a nine-stage exact center pipeline, verified strict wing–midge identity pairing, and a frame-aware midge orientation coordinate. The orientation coordinate composes jointly with the transported fixed-center frame rather than using fixed-world flip deltas. Center and wing macros are admitted only when they restore solved center invariants. It is not connected to `PuzzleSolver` until parity, reduced finishing, and original-state verification exist.

### Application controller (`src/app/usePuzzleController.ts`)

Coordinates immutable puzzle state, transitions, undo/redo, algorithms, solver lifecycle, verification result, playback, render metrics, and local history. Solver and renderer internals do not leak into pages.

### UI/pages

Pages consume the controller. Feature pages are lazy-loaded. No page mutates cubie data directly.

## Coordinate conventions

- Right `+X`, up `+Y`, front `+Z`.
- Coordinates start at zero.
- Orientation matrices are row-major and transform local vectors into world vectors.
- Standard face notation has tests against an independent solver cubie model.

## Data flow

`UI intent → typed move → legality → immutable state → validation → transition → pivot animation → exact snap`

Solver flow:

`state → family-specific coordinates → worker solve → typed moves → independent replay → trusted solution → playback`

## Persistence

Session records and animation duration use localStorage with guarded reads/writes. Puzzle state itself is in memory. IndexedDB is not yet needed.

## Extension points

- Add solver implementations behind `PuzzleSolver`.
- Replace generic move legality with puzzle profiles/mechanism rules.
- Extend gesture affordances without changing state transforms.
- Add renderer optimization without changing logical cubies.
- Add Tauri system telemetry behind a capability-aware adapter.
