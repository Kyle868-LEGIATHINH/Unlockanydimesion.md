# Technology Stack

## Runtime

- React 18 with strict TypeScript.
- Vite 8 build/dev server.
- Modern CSS without a component framework.
- Three.js WebGL renderer and `OrbitControls`.
- Browser Web Worker for two-phase solver search.

## Solver

- Native NEXUS 2×2 corner representation and exact 3,674,160-state reverse-distance table.
- `@turnwise/cube-solver` 1.0.1.
- Typed Kociemba two-phase implementation.
- Isolated inside a worker and adapter.
- NEXUS owns facelet conversion and independent verification.

## Quality

- Vitest 5.
- TypeScript project references and strict type checking.
- Production source maps.
- Headless Chromium acceptance run through an existing local Playwright installation (not a project dependency).

## UI

- Lucide React icons.
- Required NEXUS CSS design tokens.
- Inter/SF Pro system stack and JetBrains Mono/SF Mono technical stack.

## Explicitly not introduced

- React Three Fiber: direct Three.js lifecycle is sufficient.
- Redux: one application controller is sufficient at current scale.
- WASM: no benchmark currently justifies it.
- WebGPU: WebGL meets current requirements and compatibility.
- Tauri: desktop delivery milestone has not started.
- Alternate paid AI providers: prohibited without user authorization.

Run `npm list --depth=0` for exact installed package versions.
