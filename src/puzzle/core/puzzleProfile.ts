import type { Axis, PuzzleDimensions, QuarterTurns } from './types';

export type PuzzleFamily = 'cube' | 'cuboid' | 'degenerate-cuboid';
export type SolverAvailability = 'verified' | 'in-progress' | 'not-implemented';

export interface AxisMoveProfile {
  readonly axis: Axis;
  readonly layerCount: number;
  readonly quarterTurnAllowed: boolean;
  readonly allowedTurns: readonly QuarterTurns[];
}

export interface PuzzleProfile {
  readonly id: string;
  readonly family: PuzzleFamily;
  readonly dimensions: PuzzleDimensions;
  readonly uniform: boolean;
  readonly degenerate: boolean;
  readonly moveModel: 'independent-slices';
  readonly axes: Readonly<Record<Axis, AxisMoveProfile>>;
  readonly solver: {
    readonly availability: SolverAvailability;
    readonly strategy: string;
  };
}

export function hasSquareCrossSection(
  dimensions: PuzzleDimensions,
  axis: Axis,
): boolean {
  if (axis === 'x') return dimensions.y === dimensions.z;
  if (axis === 'y') return dimensions.x === dimensions.z;
  return dimensions.x === dimensions.y;
}

function solverProfile(dimensions: PuzzleDimensions): PuzzleProfile['solver'] {
  const uniform = dimensions.x === dimensions.y && dimensions.y === dimensions.z;
  if (uniform && dimensions.x === 2) {
    return { availability: 'verified', strategy: 'Exact normalized corner distance table' };
  }
  if (uniform && dimensions.x === 3) {
    return { availability: 'verified', strategy: 'Kociemba two-phase search' };
  }
  if (uniform && dimensions.x === 4) {
    return { availability: 'verified', strategy: 'Centers + wing pairing + parity correction + 3×3 reduction' };
  }
  if (uniform && dimensions.x > 4) {
    return { availability: 'not-implemented', strategy: 'Planned generalized reduction' };
  }
  return { availability: 'not-implemented', strategy: 'Requires cuboid-specific invariants and search' };
}

export function createPuzzleProfile(dimensions: PuzzleDimensions): PuzzleProfile {
  const uniform = dimensions.x === dimensions.y && dimensions.y === dimensions.z;
  const degenerate = dimensions.x === 1 || dimensions.y === 1 || dimensions.z === 1;
  const family: PuzzleFamily = uniform && !degenerate
    ? 'cube'
    : degenerate
      ? 'degenerate-cuboid'
      : 'cuboid';
  const axisProfile = (axis: Axis): AxisMoveProfile => {
    const quarterTurnAllowed = hasSquareCrossSection(dimensions, axis);
    return {
      axis,
      layerCount: dimensions[axis],
      quarterTurnAllowed,
      allowedTurns: quarterTurnAllowed ? [-1, 1, 2] : [2],
    };
  };
  return {
    id: `${family}:${dimensions.x}x${dimensions.y}x${dimensions.z}`,
    family,
    dimensions: { ...dimensions },
    uniform,
    degenerate,
    moveModel: 'independent-slices',
    axes: {
      x: axisProfile('x'),
      y: axisProfile('y'),
      z: axisProfile('z'),
    },
    solver: solverProfile(dimensions),
  };
}
