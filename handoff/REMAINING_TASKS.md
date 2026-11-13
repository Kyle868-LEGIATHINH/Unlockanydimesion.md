# Remaining Tasks

## P0 — Solver and renderer hardening

1. Define a read-only 5×5 reduced-edge parity classifier using paired-wing placement and verified frame-aware midge orientation.
2. Independently verify parity signatures on legal Move Engine states and reject inconsistent reduced edges.
3. Add parity correction only after classification is stable.
4. Add cancellation and progress reporting only if slower target hardware measurements justify it.
5. Expand deterministic 3×3, 4×4, and 5×5 soak coverage across generators and hardware.
6. Exercise renderer lifecycle recovery in Safari/Firefox and on target macOS hardware.

## P1 — State interchange

7. Add state import/editing only with full family-specific solvability validation.
8. Define arbitrary 4×4 reachability checks beyond states produced by the Move Engine.

## P2 — Performance

9. Benchmark larger examples (`4×8×19`, `9×1×10`) on target macOS hardware.
10. Profile draw calls and allocations before choosing further renderer optimization.
11. Add benchmark persistence/export if useful.

## P3 — Progressive puzzle roadmap

12. Continue verified 5×5 reduction with parity classification/correction and a reduced finish; then 6×6 and 7×7.
13. Add rectangular cuboid profiles and specialized solvers only for validated families.

## P4 — Desktop delivery

14. Add Tauri after web behavior and performance are stable.
15. Implement native hardware adapters with Measured/Unavailable provenance.
16. Test signed macOS startup and packaging.

## Exact next task

Define and independently test a read-only reduced-edge parity classifier. Do not begin correction, reduced finishing, workers, or UI integration until classification is independently verified.
