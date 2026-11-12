# Known Issues and Limits

Updated: 2026-11-12

## Functional limits

- Verified complete solvers exist for 2×2×2, 3×3×3, and tested legal 4×4×4 Move Engine states.
- Arbitrary imported or hand-edited 4×4 states do not yet have a complete reachability validator.
- 5×5 has verified coordinates and a complete all-center solver. Wing pairing is partially implemented but fails deterministic seed 8 at 10/12 reduced edges; reduced-edge orientation, parity, and the full solve are not implemented. 6×6 and larger remain generation/rendering/movement only.
- Generic cuboid legality models shape-preserving layer turns, not every physical mechanism restriction.
- Puzzle state import/export UI is not implemented.
- Tauri/macOS packaging is not configured.

## Quality limits

- Full 4×4 verification includes a 256-case deterministic 40-move soak and 20 focused wing/parity states; broader generators and target hardware remain.
- Reduction stages have timeouts but not cancellation/progress reporting.
- WebGL context loss/restoration and route interruption are Chromium-tested, but Safari/Firefox lifecycle behavior and forced renderer-construction failure remain untested.
- The renderer still emits a non-failing >500 kB chunk warning.
- Larger rendering performance has not been measured on target hardware.
- A simple Kociemba midge flip bit is not composable under the full independent-slice move set; 5×5 reduced-edge orientation needs an explicit center-frame-aware coordinate.

## Environment

- The user's default npm cache may contain root-owned files. Do not use `sudo` or change ownership automatically; use the isolated cache command in `README.md` if needed.
- Exact AgentRouter USD spend remains unknown because the configured gateway exposes no documented billing endpoint.
