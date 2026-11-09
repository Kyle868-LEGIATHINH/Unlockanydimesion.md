# 2×2 Exact Corner Solver

## Representation

The solver extracts corners in conventional order: `URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB`. Each state has a corner permutation and twist array. Extraction reads actual NEXUS world-facing stickers, checks unique pieces, and enforces a zero twist sum modulo three.

## Symmetry normalization

A 2×2 has no fixed centers. NEXUS enumerates all 24 whole-cube orientations as legal multi-layer moves and chooses the orientation that fixes the DBL reference piece with twist zero. The remaining state contains:

`7! × 3^6 = 3,674,160 states`

## Exact search

The worker builds a 5,040-entry permutation move table, a 729-entry orientation move table, and reverse breadth-first distance for all 3,674,160 normalized states under U/R/F quarter, half, and inverse turns. A solution follows neighbors whose exact distance is one less until solved.

## Trust boundary

The whole-cube normalization prefix and search turns become normal NEXUS moves. `verifySolution` copies the original state, replays every move through the universal move engine, validates structure, and requires canonical solved stickers before playback.

## Evidence

- All coordinate rank/unrank tests pass.
- Search move composition matches the NEXUS engine.
- The table contains every normalized state.
- 100 deterministic 20-move scrambles solve and independently verify.
- Browser workflow ends `SOLVED`, `COMPLETED`, and `SYNCED`.
