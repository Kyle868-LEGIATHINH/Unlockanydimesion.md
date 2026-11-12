# Remaining Tasks

## P0 — Solver and renderer hardening

1. Fix the 5×5 seed-8 last-two reduced-edge class while preserving all 54 centers.
2. Restore `fiveByFiveWingPairPhase.test.ts` from the temporary seed-8-only loop to seeds 1–20 and make it green.
3. Add frame-aware midge orientation only after identity pairing is stable.
4. Add cancellation and progress reporting only if slower target hardware measurements justify it.
5. Expand deterministic 3×3 and 4×4 soak coverage across generators and hardware.
6. Exercise renderer lifecycle recovery in Safari/Firefox and on target macOS hardware.

## P1 — State interchange

7. Add state import/editing only with full family-specific solvability validation.
8. Define arbitrary 4×4 reachability checks beyond states produced by the Move Engine.

## P2 — Performance

9. Benchmark larger examples (`4×8×19`, `9×1×10`) on target macOS hardware.
10. Profile draw calls and allocations before choosing further renderer optimization.
11. Add benchmark persistence/export if useful.

## P3 — Progressive puzzle roadmap

12. Continue verified 5×5 reduction with parity and a reduced finish after wing pairing is green; then 6×6 and 7×7.
13. Add rectangular cuboid profiles and specialized solvers only for validated families.

## P4 — Desktop delivery

14. Add Tauri after web behavior and performance are stable.
15. Implement native hardware adapters with Measured/Unavailable provenance.
16. Test signed macOS startup and packaging.

## Exact next task

Reproduce and solve the seed-8 last-two state `AABCBCDDEFGHEFGHIIJKJKLL|FBCDEAGHIJKL` with a bounded center-preserving 5×5 finishing algorithm, then restore the 1–20 regression loop.
