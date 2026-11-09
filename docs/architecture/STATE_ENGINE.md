# State and Move Architecture

## Coordinate system

- `+X`: right (`R`)
- `+Y`: up (`U`)
- `+Z`: front (`F`)
- Coordinates are integer indices from `0` to `dimension - 1`.
- Only visible surface cubies are modeled; inert mechanism/interior volume is not rendered.

Each cubie has:

- A stable ID derived from its solved coordinate.
- A current integer coordinate.
- A row-major signed orthonormal 3×3 orientation matrix.
- Stickers fixed in local cubie space and identified by solved face/color.

Rendering is not puzzle truth. Three.js groups are snapped from this state after animation.

## Move legality

A move identifies an axis, one or more layers, and `-1`, `1`, or `2` quarter turns.

- Layer indices must exist and be unique.
- A quarter-turn is legal only when the perpendicular cross-section is square.
- A half-turn is shape-preserving for rectangular cross-sections.
- The current generic geometry profile permits any in-range layer to rotate when this shape rule passes. Puzzle-specific mechanism restrictions can later replace this policy.

## Rotation transaction

1. Validate move bounds and cross-section legality.
2. Select cubies by integer layer coordinate.
3. Rotate coordinates using exact integer transforms.
4. Left-multiply each selected cubie's orientation by a discrete rotation matrix.
5. Validate occupancy, orientation determinant, sticker counts, and sticker boundaries.
6. Publish immutable logical state.
7. Renderer attaches affected groups to a temporary pivot.
8. Animate the pivot.
9. Reattach cubies and overwrite transforms from exact logical state.
10. Compare rendered position/quaternion with expected transforms.

## Important invariants

- One cubie per visible surface coordinate.
- No duplicate stable IDs.
- Orientation matrix entries are only `-1`, `0`, or `1`.
- Orientation determinant is `+1` (no reflection).
- Every sticker points at a boundary occupied by its cubie.
- Per-color sticker counts remain constant.
