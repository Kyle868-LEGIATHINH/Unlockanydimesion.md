# NEXUS Product Specification

## Vision

Build an extensible engineering platform for cubes and cuboids, not a color-swapping 3×3 demo. State, geometry, movement, rendering, solving, verification, and playback must remain independent modules.

## Puzzle requirements

- Dimensions may differ on X, Y, and Z, including degenerate dimensions such as `9×1×10`.
- Every visible cubie has independent identity, coordinate, orientation, and stickers.
- Layer moves update geometric and logical piece transforms, never only sticker colors.
- Integer coordinates and discrete orientations prevent floating-point state drift.
- Cuboid quarter-turn legality depends on the perpendicular cross-section.
- Unsupported solving capability must be labeled honestly.

## Interaction requirements

- Create dimensions, reset, scramble, undo, redo.
- Execute standard notation and explicit layer notation.
- Camera orbit, zoom, and pan.
- Manual single- and multi-layer controls.
- Solution play, pause, next, previous, restart, stop, and speed.
- Direct pointer layer dragging is implemented with sticker raycasting, pointer capture, and pure gesture mapping.

## Solver requirements

- 2×2: exact complete normalized corner-state table — completed and independently verified.
- 3×3: Kociemba two-phase — completed through a typed isolated dependency and worker.
- 4×4: complete center/wing/parity reduction and verified reduced 3×3 finish — completed.
- 5×5: centers, strict reduced-edge identities, and frame-aware midge orientation — completed; parity and reduced finish remain.
- Cuboids: puzzle-specific reachability/invariants — not started.
- Every complete solver output must pass the independent NEXUS replay verifier — completed for 2×2, 3×3, and 4×4.

## Interface requirements

- Premium dark engineering dashboard.
- Required NEXUS palette and typography stacks.
- Honest telemetry marked Measured, Reported, Estimated, or Unavailable.
- Real benchmark workloads and conditions.
- Responsive desktop/mobile layout.

## Performance requirements

- Heavy solver work must not block the UI.
- Shared geometry/materials should limit GPU allocations.
- Avoid cumulative animation error by exact post-animation snapping.
- Add instancing or WASM only when measurements justify them.
- State limitations for very large puzzles honestly.

## Delivery sequence

1. Foundation — completed.
2. State/3D engine — completed for current generic geometry profile.
3. Controls/history/playback — completed.
4. Verified 3×3 solve — completed.
5. Performance/quality — in progress.
6. Advanced puzzle solvers — in progress through verified 5×5 frame-aware orientation.
7. Tauri/macOS package — not started.
