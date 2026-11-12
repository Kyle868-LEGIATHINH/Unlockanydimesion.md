# 4×4 Verified Reduction Solver

Status: **complete and independently verified**
Updated: 2026-11-12

NEXUS solves legal 4×4 states by composing verified center solving, 12-dedge wing pairing, explicit OLL/PLL parity classification and correction, a reduced 3×3 finish, and one final `verifySolution` replay from the original state.

## Coordinate contract

- `fourByFourCoordinates.ts` extracts 24 center colors, a permutation of 24 physical wing identities, and the eight-corner Kociemba state.
- All 36 outer/wide transforms are generated from the universal Move Engine.
- Transform composition is checked against that engine for every action and a deterministic 200-move sequence.
- Exhaustive single-wing reachability proves that physical wing identity plus geometric slot uniquely determines outward sticker orientation.

## Center stages

The reduction worker runs four independently verified searches:

| Stage | Coordinate size |
| --- | ---: |
| U/D opposite-pair grouping | `C(24,8) = 735,471` |
| U/D color separation | `C(8,4) = 70` |
| F/B opposite-pair grouping | `C(16,8) = 12,870` |
| Remaining F/B and R/L separation | `70 × 70 = 4,900` |

The stage boundary is six canonical center faces.

## Wing pairing

`wingPairPhase.ts` assigns the two physical wings of each color pair one dedge label. It derives 432 center-restoring pairing macros from NEXUS transforms and greedily improves the paired count. Rare 9/12 trap states use a bounded canonical macro escape search to reach 10/12; a bounded canonical outer-setup search and verified last-two generator then reach 12/12.

Every returned move is a typed `FourByFourMoveName`. The service independently replays the moves through `applyMoves`, validates structure, and requires solved centers plus `pairedEdgeCount === 12`.

## Parity classification and correction

`reducedParity.ts` derives, in standard UR/UF/UL/UB/DR/DF/DL/DB/FR/FL/BL/BR order:

- the 12-dedge permutation;
- one Kociemba-compatible orientation bit per dedge;
- OLL parity from an odd dedge-orientation sum;
- PLL parity from a dedge/corner permutation-parity mismatch.

The signature has four tested results: `parity-free`, `oll`, `pll`, and `oll-and-pll`. The projected 3×3 validator independently agrees: OLL signatures produce `EdgeFlipError`, PLL-only signatures produce `ParityError`, and parity-free signatures are accepted.

`parityCorrectionPhase.ts` applies fixed, center-preserving and pairing-preserving OLL/PLL toggles. Inner-slice notation is expanded into the existing typed outer/wide action catalog. Correction is independently replayed and must end parity-free before the 3×3 finisher can run.

## Full orchestration

```text
FourByFourSolver
  → four center worker stages
  → wing-pair worker stage
  → parity classification/correction worker stage
  → verified reduced 3×3 worker finish
  → verifySolution from the original 4×4 state
  → trusted playback
```

Each stage has its own replay check and 60-second safety boundary. The final composed move list receives a separate original-state replay before the UI enables playback.

## Verification record

- `npm test`: 26 files / 116 tests passed across the full repository.
- Strict TypeScript check passed.
- Production build passed; the 4×4 reduction worker is 32.30 kB.
- Twenty deterministic legal scrambles cover wing pairing, all four parity signatures, correction, legal projection, and exact coordinate/Move Engine agreement.
- The default suite includes 12 deterministic full-pipeline regressions, including four former 9/12 wing-pair trap states.
- `npm run soak:4x4` passes 256 deterministic 40-move inner/wide scrambles with original-state replay: 256/256 solved, 70–130 moves, 97.77 mean moves, 68.05 ms mean total pipeline time, 337.80 ms p95, and 454.60 ms maximum in the recorded Node run.
- Chromium acceptance used `Rw U' Fw2 L Dw' B2 Uw R' Fw D2 Lw' B` in the real React UI and real workers.
- The browser produced a verified 91-move result. Playback ended `SOLVED`, `COMPLETED`, `STATE VALID`, and `SYNCED`, with 12/12 dedges, parity-free diagnostics, and no page or console errors.

## Remaining hardening

The verified solver is complete for tested legal Move Engine states. Future hardening remains:

- broader soak runs across additional generators and hardware;
- cancellation and progress reporting between reduction stages;
- calibrated time/memory benchmarks across broader hardware;
- full reachability validation for arbitrary imported or hand-edited states.
