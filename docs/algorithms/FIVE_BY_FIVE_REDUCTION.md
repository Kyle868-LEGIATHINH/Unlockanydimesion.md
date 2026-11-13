# 5×5 Reduction — Verified Centers, Edge Identities, and Orientation

Updated: 2026-11-13

## Current scope

NEXUS does not yet claim a complete 5×5 solver. The implemented milestone is a verified coordinate/action foundation, a nine-stage solver for all 54 center pieces, strict reduced-edge identity pairing, and transported-center-frame midge orientation.

## Piece coordinates

`fiveByFiveCoordinates.ts` separates the legal 5×5 surface pieces into stable geometric orbits:

| Orbit | Count | Current coordinate |
| --- | ---: | --- |
| Corners | 8 | permutation + twist |
| Fixed face centers | 6 | exact solved-piece identity |
| X-centers | 24 | exact solved-piece identity |
| T-centers | 24 | exact solved-piece identity |
| Wings | 24 | exact solved-piece identity |
| Midges | 12 | exact solved-piece identity + frame-aware orientation bit |

The midge flip coordinate is measured in the transported fixed-center frame. A simple fixed-world Kociemba bit is not composable under NEXUS's full independent-slice move set because middle-slice moves can change that frame.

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

## Reduced-edge identity pairing

Each of the 12 reduced edges is treated as a strict three-piece identity group: both wings in the edge slot must match its midge identity. Pairing macros and last-two algorithms are admitted only when they restore all 54 solved centers.

The former seed-8 blocker had all 12 wing pairs homogeneous with two midges transposed. A bounded 15-move generator now covers that pure midge-transposition class. The prepared inventory contains 864 general pairing macros and 298 last-two macros, giving 1,162 finish candidates.

The restored deterministic seeds 1–20 replay through the Move Engine, retain solved centers and structural validity, and finish with 12/12 strict reduced-edge identities. A direct structural regression preserves the former blocker class.

## Frame-aware reduced-edge orientation model

The six fixed-center identities define a transported cube frame. Let `frame(face)` be the
world face occupied by the fixed center whose solved identity is `face`; legal 5×5 states
produce one of the 24 proper cube rotations. Orientation is measured in this transported
frame rather than against permanently fixed world U/R/F/D/L/B axes.

Each midge identity has one reference sticker: use its U/D sticker when it has one,
otherwise use its F/B sticker. Each midge slot has an analogous primary face after its two
world boundary faces are pulled back through the inverse center frame: prefer U/D,
otherwise F/B. The midge orientation bit at that slot is:

- `0` when the identity's reference sticker lies on the slot's primary frame face;
- `1` when it lies on the slot's other frame face.

The coordinate state is therefore the existing exact fixed-center permutation, exact midge
permutation, and twelve binary midge-orientation values. No continuous rotations or full
cubie matrices are required in the solver coordinate.

An action composes the joint state as follows:

1. Use the existing independently derived midge slot permutation to find each source slot.
2. Reconstruct the reference sticker's world face from the source slot, old orientation bit,
   and old center frame.
3. Rotate that face when the source midge belongs to a selected layer.
4. Transform the fixed-center permutation and derive the new transported frame.
5. Pull the rotated reference face into the new frame and compare it with the destination
   slot's primary face to obtain the new bit.

This rule is intentionally state-aware: a fixed XOR table is insufficient because an
independent middle-slice move can transport the center frame. Depending on the axis, that
transport can change which unsliced midges are oriented under the conventional
U/D-then-F/B rule. Applying the rule action by action defines composition for arbitrary
legal sequences.

Required invariants are: the solved state has twelve zero bits; every bit is binary; the
reference sticker always occupies one of its slot's two boundary faces; an action followed
by its inverse restores the complete coordinate; outer moves agree with the conventional
3×3 edge convention when the frame is solved; middle-slice results are derived from the
transported frame rather than fixed world axes; a rigid whole-cube rotation preserves all
bits; and arbitrary coordinate sequences agree with independently replayed Move Engine
cubie states.

The implementation is independently verified for all 81 actions, every action/inverse pair,
a deterministic 360-action random sequence, central-slice frame transport, rigid whole-cube
rotations, and conventional solved-frame outer turns. The test oracle reads raw cubie sticker
normals and fixed-center colors directly rather than calling the production orientation
extractor. The full suite passes 28 files / 126 tests.

## Not implemented

- 5×5 parity handling, reduced 3×3 finish, worker/service/controller integration, or full-solution verification.

The puzzle profile therefore remains `not-implemented` for 5×5 solving.

## Exact next task

Define and independently verify a read-only reduced-edge parity classifier that combines paired wing placement with this frame-aware midge orientation. Do not start correction or reduced finishing first.
