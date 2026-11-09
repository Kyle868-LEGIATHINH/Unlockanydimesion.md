export type Axis = 'x' | 'y' | 'z';

export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type QuarterTurns = -2 | -1 | 1 | 2;

export interface Vector3Int {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface PuzzleDimensions {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Row-major signed orthonormal 3×3 matrix. */
export type Orientation = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface Sticker {
  /** Face normal in the cubie's local, solved coordinate system. */
  readonly localFace: Face;
  /** The solved face identifies the sticker color without coupling state to CSS. */
  readonly color: Face;
}

export interface Cubie {
  /** Stable identity based on this piece's solved coordinate. */
  readonly id: string;
  readonly position: Vector3Int;
  readonly orientation: Orientation;
  readonly stickers: readonly Sticker[];
}

export interface PuzzleState {
  readonly dimensions: PuzzleDimensions;
  readonly cubies: readonly Cubie[];
  readonly revision: number;
}

export interface PuzzleMove {
  readonly axis: Axis;
  readonly layers: readonly number[];
  readonly quarterTurns: QuarterTurns;
}

export interface PuzzleTransition {
  readonly id: number;
  readonly before: PuzzleState;
  readonly after: PuzzleState;
  readonly move: PuzzleMove;
}

export const FACE_COLORS: Readonly<Record<Face, string>> = {
  U: '#f4f7fc',
  R: '#ef4444',
  F: '#22c55e',
  D: '#facc15',
  L: '#f97316',
  B: '#3b82f6',
};

export const FACE_NAMES: Readonly<Record<Face, string>> = {
  U: 'Up · white',
  R: 'Right · red',
  F: 'Front · green',
  D: 'Down · yellow',
  L: 'Left · orange',
  B: 'Back · blue',
};
