# Performance Report

Date: 2026-11-09

## Renderer optimization

Profiling showed that separate body and sticker meshes caused one draw call per body/sticker. The renderer now caches a merged vertex-colored geometry for each solved cubie sticker configuration. Every cubie remains an independent group and still attaches to the existing temporary pivot. Separate sticker hit planes live on a non-camera layer so raycasting remains genuine without adding render calls.

## Measured headless Chromium samples

Conditions: 1440×950 viewport, foreground headless Chromium, one-second live sample after a 25-move scramble. FPS is a noisy single sample; draw-call counts are deterministic for these scenes.

| Puzzle | Cubies | Draw calls before | Draw calls after | Reduction | FPS before | FPS after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 7×7×7 | 218 | 513 | 219 | 57.3% | 16.2 | 17.0 |
| 4×8×19 | 404 | 925 | 405 | 56.2% | 18.0 | 22.3 |
| 9×1×10 | 90 | 309 | 91 | 70.6% | 33.0 | 36.4 |

No console errors occurred. All states remained structurally valid and render/logical synchronization passed.

These numbers apply only to the stated environment. They are not macOS hardware baselines. Further gains may require instancing, but that must preserve independent logical cubies, layer selection, and exact pivot behavior.
