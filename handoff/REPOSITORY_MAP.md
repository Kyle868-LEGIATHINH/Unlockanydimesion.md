# Repository Map

```text
.
├── docs/
│   ├── algorithms/THREE_BY_THREE_SOLVER.md
│   ├── architecture/STATE_ENGINE.md
│   └── testing/TESTING_STRATEGY.md
├── handoff/                         # Cross-model continuity documents
├── scripts/
│   └── monitor-agentrouter-budget.mjs
├── src/
│   ├── app/
│   │   ├── App.tsx                  # Page composition and hash navigation
│   │   ├── navigation.ts            # Eight required sections
│   │   └── usePuzzleController.ts   # Session/state/playback coordinator
│   ├── benchmark/runBenchmarks.ts
│   ├── components/
│   │   ├── PuzzleViewportPanel.tsx
│   │   └── ui.tsx
│   ├── hardware/getHardwareSnapshot.ts
│   ├── layouts/AppShell.tsx
│   ├── pages/                        # Eight user-facing sections
│   ├── puzzle/
│   │   ├── core/                     # Cubie state and orientation math
│   │   ├── interactions/              # Pure pointer gesture → move mapping
│   │   ├── moves/                    # Legality, transforms, notation
│   │   ├── renderer/three/           # Three.js projection + pivot animation
│   │   ├── scramble/
│   │   ├── solver/
│   │   │   ├── interfaces/
│   │   │   ├── two-by-two/           # Corners, exact table, adapter, worker
│   │   │   ├── three-by-three/       # Facelets, adapter, worker, protocol
│   │   │   └── four-by-four/          # Classification + reduced-state finisher
│   │   └── validation/               # State invariants + solution verifier
│   ├── storage/sessionHistory.ts
│   ├── styles/global.css
│   ├── utils/format.ts
│   └── main.tsx
├── tests/
│   ├── notation.test.ts
│   ├── layerGesture.test.ts
│   ├── puzzleState.test.ts
│   ├── puzzleProfile.test.ts
│   ├── fourByFourState.test.ts
│   ├── universalCubeEngine.test.ts
│   ├── threeByThreeSolver.test.ts
│   └── twoByTwoSolver.test.ts
├── index.html
├── package.json
├── tsconfig*.json
└── vite.config.ts
```

`.idea/` predates implementation and was not modified or removed. `dist/`, `node_modules/`, and `.nexus/` are ignored.
