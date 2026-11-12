# 5×5 Reduction — Verified Foundation

Updated: 2026-11-12

## Current scope

NEXUS does not yet claim a complete 5×5 solver. The implemented milestone is a verified coordinate/action foundation plus a nine-stage solver for all 54 center pieces.

## Piece coordinates

`fiveByFiveCoordinates.ts` separates the legal 5×5 surface pieces into stable geometric orbits:

| Orbit | Count | Current coordinate |
| --- | ---: | --- |
| Corners | 8 | permutation + twist |
| Fixed face centers | 6 | exact solved-piece identity |
| X-centers | 24 | exact solved-piece identity |
| T-centers | 24 | exact solved-piece identity |
| Wings | 24 | exact solved-piece identity |
| Midges | 12 | exact solved-piece identity |

Midge flip orientation is intentionally not claimed yet. A simple Kociemba flip bit is not composable under NEXUS's full independent-slice move set when middle-slice moves change the center frame. The future reduced-edge coordinate must model that frame explicitly.

## Action catalog

The typed 5×5 catalog contains 81 unique actions:

- 18 outer face turns;
- 27 individual inner-slice turns across three axes and three internal layers;
- 36 two- and three-layer wide turns.

Center and edge slot permutations are derived with coordinate rotation independent of the Move Engine, then cross-checked against actual Move Engine states for every action and across a deterministic 300-action sequence.

## Solved center system

The x-center solver uses four exact invariant-preserving phases:

1. Group U/D x-centers: all `C(24, 8) = 735,471` subset states.
2. Separate U from D: all `C(8, 4) = 70` arrangements.
3. Group F/B while preserving solved U/D: all `C(16, 8) = 12,870` states.
4. Separate the remaining opposite-face colors: `C(8, 4)² = 4,900` states.

Thirty independently generated legal 50-move 5×5 states were replayed through all four phases. Every result retained structural validity and ended with all 24 x-centers on their solved faces.

The odd-cube face-center frame is then normalized over all 24 legal cube orientations while preserving the solved x-centers.

T-centers require a larger stabilizer than single actions provide. The 27 unique single actions that preserve solved x-centers reach only 495 of 735,471 U/D pair masks. NEXUS therefore generates short conjugate/commutator candidates, filters them by exact coordinate effect, and keeps only macros that:

- restore every solved x-center color;
- restore the normalized six-piece face-center frame;
- make a nontrivial T-center permutation.

Those macros span the complete T-center state spaces, which use the same four exact cardinalities as the x-center phases: 735,471, 70, 12,870, and 4,900.

`FiveByFiveCenterSolver` composes the four x-center phases, fixed-frame normalization, and four T-center phases. Thirty independently generated legal 60-move states were independently replayed through the composed sequence and ended structurally valid with all 54 centers solved.

## Not implemented

- Complete wing pairing and frame-aware midge orientation. A partial strict wing–midge identity pairing stage exists, but deterministic seed 8 stalls at 10/12 reduced edges after bounded last-two search.
- 5×5 parity handling, reduced 3×3 finish, worker/service/controller integration, or full-solution verification.

The puzzle profile therefore remains `not-implemented` for 5×5 solving.

## Exact next task

Complete the seed-8 last-two reduced-edge identity class while preserving all 54 solved centers, then restore the deterministic 1–20 wing regression before starting frame-aware orientation.
