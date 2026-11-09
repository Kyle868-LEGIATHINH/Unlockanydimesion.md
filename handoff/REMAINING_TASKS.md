# Remaining Tasks

## P0 — 4×4 reduction solver

1. **Verified 4×4 solver**
   - Classify corners, centers, and 24 wing pieces from universal cubies.
   - Define 4×4 reachability and parity invariants.
   - Solve centers without destroying completed groups.
   - Pair wings and track dedge orientation.
   - Detect and resolve OLL and PLL parity.
   - Reduce to the verified 3×3 interface without inventing state.
   - Run expensive work in a worker.
   - Independently replay the complete original 4×4 solution.

2. **Renderer resilience**
   - Handle WebGL context loss/restoration.
   - Test interrupted navigation during an animation.
   - Add a render error boundary and accessible fallback.

3. **Solver soak tests**
   - Run many deterministic random 3×3 scrambles.
   - Record pass count and measured timing in CI, not in hard-coded UI.

## P1 — State interchange

4. Add state import/editing only with full solvability validation.

## P2 — Performance

6. Benchmark larger examples (`4×8×19`, `9×1×10`) on target macOS hardware.
7. Profile draw calls and allocations before choosing instancing.
8. Add benchmark result persistence/export if useful.

## P3 — Progressive puzzle roadmap

9. Define a puzzle-profile interface for mechanism-specific move rules.
10. After verified 4×4, implement and verify 5×5, then 6×6, then 7×7 reduction.
11. Add rectangular cuboid profiles and specialized solvers for validated families.
12. Extend larger/non-uniform dimensions only when generation, moves, validation, and solver claims are separately proven.

## P4 — Desktop delivery

13. Add Tauri only after web behavior is stable.
14. Implement native hardware adapters with Measured/Unavailable provenance.
15. Test signed macOS startup and packaging.

## Exact next task

Implement the **verified 4×4 reduction solver**, beginning with tested piece classification and reduction coordinates. Acceptance criteria are in `NEXT_SESSION_PROMPT.md` and `ENGINEERING_CONTINUITY.md`.
