# 3×3 Solver and Verification

## Search implementation

NEXUS wraps `@turnwise/cube-solver`, a typed Kociemba two-phase implementation. Its lookup/pruning tables and synchronous search execute in `threeByThree.worker.ts`, never on the main UI thread.

The third-party implementation is isolated behind the NEXUS `PuzzleSolver` interface. Do not leak its opaque cube type into puzzle state, rendering, or playback.

## Conversion boundary

NEXUS serializes its cubie state into the conventional 54-character facelet order:

`U, R, F, D, L, B`

Every one of the 18 face moves is tested against the independent solver library's own cubie model. This catches coordinate sign, face orientation, and row-order errors.

## Trust boundary

A worker response is not trusted merely because the solver produced it.

`verifySolution`:

1. Deep-copies the input NEXUS state.
2. Applies each typed NEXUS move through the normal legal move engine.
3. Stops with the exact move and error if a move is illegal.
4. Runs structural validation on the final state.
5. Checks solved stickers against fixed world faces.
6. Enables playback only after success.

The UI must never bypass this gate.

## Performance fields

The worker reports measured table preparation and search duration. NEXUS separately reports verifier duration and end-to-end duration. Search-node complexity is not displayed because the library does not expose a calibrated node count.
