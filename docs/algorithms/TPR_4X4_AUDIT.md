# TPR-4x4x4-Solver Audit

Audit date: 2026-11-09  
Upstream: `cs0x7f/TPR-4x4x4-Solver`  
Audited head: `e432528210ddcc4fb75586a14163b172795caa9f`

## Decision

**Use TPR as an algorithmic reference only. Do not copy or execute its Java/JAR implementation inside NEXUS.**

The three-phase-reduction strategy is relevant, but direct integration is not currently safe enough for the browser architecture or licensing requirements. NEXUS will implement independently derived TypeScript worker coordinates first, with a possible Rust/WASM search core only after the TypeScript model and replay tests are stable.

## Source and maintenance audit

- Repository contains 14 Java source files and a checked-in `twophase.jar` binary.
- Build is a 4-line shell script using `javac` and `jar`; there is no Maven/Gradle lockfile, dependency manifest, reproducible build, unit suite, or CI workflow.
- Core code dates mainly from 2012–2017. The latest 2023 commit updates the README rather than solver logic.
- The README itself lists “many bugs which might cause `ArrayIndexOutOfBoundsException`.”
- Initialization writes/reads `threephase.data` and `twophase.data` in the process working directory.
- README reports 6–7 second initialization, about 20 MB generated tables, about 250 ms average search, and 44.39 face-turn moves on an older i7. Those are upstream claims, not NEXUS measurements.

## Algorithm audit

The implementation uses Three-Phase Reduction followed by a 3×3 min2phase finish:

1. **Phase 1 — coarse center grouping**
   - Binary center subset coordinate over `C(24, 8) = 735,471` raw states.
   - Reduces these to 15,582 representatives under 48 symmetries.
   - Uses a 15,582×36 move table and pruning depths.
   - Generates up to 10,000 phase-1 candidates and retains a priority queue of 500 for phase 2.
2. **Phase 2 — center separation and parity preparation**
   - Uses 6,435 center and 70 RL/parity coordinates (450,450 combined pruning entries).
   - Tries many phase-1 candidates rather than committing to only the first.
3. **Phase 3 — wing/center reduction**
   - Uses a 29,400 center/parity coordinate.
   - Uses a symmetry-reduced wing permutation heuristic with a large compressed pruning space.
   - Searches for a state that can be represented as a legal reduced 3×3.
4. **3×3 finish**
   - Converts the reduced state to 54 facelets.
   - Calls `cs.min2phase.Search` from the bundled `twophase.jar`.
5. **Output normalization**
   - Rewrites moves through cube symmetries and can append cube rotations.

This is not a simple “solve centers, pair one edge at a time” beginner reduction. It searches reduction coordinates jointly and ranks many intermediate candidates.

## Dependency audit

| Dependency | Finding |
| --- | --- |
| Java runtime | Required by upstream; unsuitable for the browser and an unnecessary Tauri runtime dependency. |
| `twophase.jar` | Checked-in binary, no source linkage/checksum enforcement in the build script. NEXUS already has a typed, tested 3×3 worker and does not need it. |
| Java standard library | Arrays, random, priority queues, and file I/O. |
| Generated table files | Mutable working-directory cache with no schema/version envelope or corruption recovery contract. |

## License audit

Licensing is ambiguous enough to block direct copying:

- Java files contain explicit **GPLv3-or-later** headers.
- The README now includes full text snippets for both GPLv3 and MIT, but does not clearly state “dual licensed at your option.”
- There is no root `LICENSE` file.
- GitHub reports `license: null` for the repository.
- The checked-in `twophase.jar` has separate provenance that is not established by the build script.

NEXUS therefore does not copy source, bundle the JAR, or create a derivative port. Mathematical ideas and published coordinate sizes are used as research input; NEXUS move tables are generated independently from the universal move engine.

## Known upstream failures and limitations

- Open issue #10: invalid positions can freeze search without an error.
- Open issue #11: malformed input can throw `StringIndexOutOfBoundsException` instead of returning a validation error.
- Open issue #9: very short scrambles can receive unexpectedly long solutions.
- Open issue #5: adjacent moves across phase boundaries are not always cancelled.
- README warns about possible `ArrayIndexOutOfBoundsException` failures.
- `solution(String)` indexes 96 characters directly and maps unknown characters to `-1` without a complete input-validation boundary.
- Search uses hard-coded candidate/attempt caps; failure paths can leave arrays or selected candidates in unsafe states.
- No cancellation, time budget, progress event, or memory budget API.
- Upstream benchmarks are not reproducible NEXUS browser/macOS measurements.

## NEXUS adaptation architecture

### Already implemented and tested

- Universal 4×4 cubie state: corners, 24 centers, and 24 wings.
- Stable geometric center/wing slot ordering.
- 36 outer/wide actions.
- Independently generated permutation/orientation transforms for every action.
- Transform composition checked against the universal NEXUS Move Engine for all 36 actions and a deterministic 200-move sequence.
- Four staged center searches through all six solved center faces.
- Deterministic wing pairing through 12/12 dedges using NEXUS-derived center-restoring macros and a bounded last-two search.
- Exhaustive proof that reachable wing sticker orientation is determined by physical identity plus slot.
- Worker/service/controller/UI integration with independent Move Engine replay after each stage.
- Reduction diagnostics and exact reduced 3×3 projection.
- Explicit dedge-orientation and dedge/corner permutation-parity classification.
- Replay-verified OLL and PLL parity correction through typed NEXUS moves.
- Reduced-state finishing through the existing verified 3×3 worker.
- Full replay verification from the original 4×4 state.

### Remaining hardening

1. Add cancellation/progress and calibrated time/memory reporting for the full orchestration.
2. Expand deterministic and random legal-state soak coverage.
3. Add full reachability validation before accepting arbitrary imported or edited states.
4. Version any future persisted pruning tables.

## TypeScript vs. Rust/WASM

- **TypeScript worker:** selected for the first implementation because move transforms and tests already live in TypeScript, iteration is fast, and no FFI mapping can hide correctness bugs.
- **Rust/WASM:** a justified later optimization for large pruning-table construction/search if measured TypeScript time or memory misses targets. Rust must consume the same versioned coordinate contract and return only typed move IDs.
- **Java subprocess:** rejected for web delivery and avoided for Tauri because it adds a runtime, disk table cache, binary dependency, and a separate state implementation.
- **Automatic Java-to-JS transpilation:** rejected because it preserves upstream bugs, generated-code opacity, and licensing ambiguity.

## Completion gate

Full 4×4 reduction support is **COMPLETE AND VERIFIED** for tested legal Move Engine states. Center phases, wing pairing, OLL/PLL classification and correction, reduced 3×3 finishing, original-state replay, and Chromium playback pass. Broader soak coverage, import reachability validation, and complete time/memory measurements remain hardening work.
