# Known Issues and Limits

Updated: 2026-11-09

## Functional limits

- Sticker dragging turns layers and empty-space dragging orbits. Physical macOS trackpad layer gestures have not yet been tested on hardware; browser mouse-pointer acceptance passed.
- Complete solvers exist for 2×2×2 and 3×3×3. A 4×4 finisher works only after centers/wings are reduced and the projection has no unresolved parity; full 4×4 reduction is not implemented.
- Generic cuboid legality models shape-preserving layer turns, not every real-world mechanism restriction.
- Only visible surface cubies are represented; inert interior mechanism geometry is omitted.
- Notation does not yet support wide-turn shorthand, cube rotations, slices by letter, grouping, repetition, or commutators. Unsupported tokens are rejected.
- Puzzle state import/export UI is not implemented.
- Tauri/macOS packaging is not configured.

## Quality limits

- Pivot playback is browser-verified but does not yet have an automated WebGL lifecycle test.
- Solver tests include a real non-trivial scramble and all 18 move mappings, but not a large random soak suite.
- Very large rendering performance has not been measured on target hardware.
- The renderer uses one group and one merged visual mesh per visible cubie. Instancing has not been benchmarked and must not break pivot interaction.
- Session history uses localStorage rather than IndexedDB.

## Environment

- The user's default npm cache contains root-owned files. Do not use `sudo` or change ownership automatically. Use the approved isolated cache command in `README.md`.
- `npm audit` reports zero known vulnerabilities after upgrading to Vite 8 and Vitest 5.

## Budget monitoring

- Exact local GPT-5.6 Sol tokens are available from OpenCode statistics.
- Exact AgentRouter USD spend is UNKNOWN.
- The configured gateway `co.agentrouter.org` documents inference but no wallet/usage endpoint.
- Do not send its credential to the unrelated `api.agentrouter.to` interface.
