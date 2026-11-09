import {
  FACE_VECTORS,
  faceFromVector,
  isDiscreteOrientation,
  transformVector,
} from '../core/orientation';
import {
  assertDimensions,
  isSurfacePosition,
  positionKey,
  surfaceCubieCount,
} from '../core/state';
import type { Face, PuzzleState } from '../core/types';

export interface ValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly cubieId?: string;
}

export interface PuzzleValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}

function stickerExpectedOnBoundary(
  state: PuzzleState,
  cubieIndex: number,
  worldFace: Face,
): boolean {
  const position = state.cubies[cubieIndex].position;
  const { dimensions } = state;
  if (worldFace === 'R') return position.x === dimensions.x - 1;
  if (worldFace === 'L') return position.x === 0;
  if (worldFace === 'U') return position.y === dimensions.y - 1;
  if (worldFace === 'D') return position.y === 0;
  if (worldFace === 'F') return position.z === dimensions.z - 1;
  return position.z === 0;
}

export function validatePuzzleState(state: PuzzleState): PuzzleValidationResult {
  const issues: ValidationIssue[] = [];
  try {
    assertDimensions(state.dimensions);
  } catch (error) {
    issues.push({
      code: 'INVALID_DIMENSIONS',
      message: error instanceof Error ? error.message : 'Invalid puzzle dimensions.',
    });
    return { valid: false, issues };
  }

  const expectedCount = surfaceCubieCount(state.dimensions);
  if (state.cubies.length !== expectedCount) {
    issues.push({
      code: 'CUBIE_COUNT',
      message: `Expected ${expectedCount} surface cubies; found ${state.cubies.length}.`,
    });
  }

  const ids = new Set<string>();
  const positions = new Set<string>();
  const colorCounts: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };

  state.cubies.forEach((cubie, cubieIndex) => {
    if (ids.has(cubie.id)) {
      issues.push({ code: 'DUPLICATE_ID', message: `Duplicate cubie id ${cubie.id}.`, cubieId: cubie.id });
    }
    ids.add(cubie.id);

    const { x, y, z } = cubie.position;
    if (![x, y, z].every(Number.isInteger)
      || x < 0 || x >= state.dimensions.x
      || y < 0 || y >= state.dimensions.y
      || z < 0 || z >= state.dimensions.z) {
      issues.push({
        code: 'POSITION_RANGE',
        message: `Cubie ${cubie.id} has out-of-range position (${x}, ${y}, ${z}).`,
        cubieId: cubie.id,
      });
    } else if (!isSurfacePosition(cubie.position, state.dimensions)) {
      issues.push({
        code: 'INTERIOR_CUBIE',
        message: `Cubie ${cubie.id} occupies an untracked interior coordinate.`,
        cubieId: cubie.id,
      });
    }

    const key = positionKey(cubie.position);
    if (positions.has(key)) {
      issues.push({
        code: 'DUPLICATE_POSITION',
        message: `More than one cubie occupies ${key}.`,
        cubieId: cubie.id,
      });
    }
    positions.add(key);

    if (!isDiscreteOrientation(cubie.orientation)) {
      issues.push({
        code: 'ORIENTATION',
        message: `Cubie ${cubie.id} has a non-discrete or reflected orientation.`,
        cubieId: cubie.id,
      });
    }

    const localFaces = new Set<Face>();
    const worldFaces = new Set<Face>();
    cubie.stickers.forEach((sticker) => {
      colorCounts[sticker.color] += 1;
      if (localFaces.has(sticker.localFace)) {
        issues.push({
          code: 'DUPLICATE_STICKER',
          message: `Cubie ${cubie.id} has two stickers on local face ${sticker.localFace}.`,
          cubieId: cubie.id,
        });
      }
      localFaces.add(sticker.localFace);

      const worldVector = transformVector(cubie.orientation, FACE_VECTORS[sticker.localFace]);
      const worldFace = faceFromVector(worldVector);
      if (!worldFace || worldFaces.has(worldFace)) {
        issues.push({
          code: 'STICKER_ORIENTATION',
          message: `Cubie ${cubie.id} has an invalid sticker orientation.`,
          cubieId: cubie.id,
        });
        return;
      }
      worldFaces.add(worldFace);
      if (!stickerExpectedOnBoundary(state, cubieIndex, worldFace)) {
        issues.push({
          code: 'STICKER_NOT_ON_SURFACE',
          message: `Sticker ${sticker.color} on ${cubie.id} points ${worldFace} away from that boundary.`,
          cubieId: cubie.id,
        });
      }
    });
  });

  const expectedColors: Record<Face, number> = {
    U: state.dimensions.x * state.dimensions.z,
    D: state.dimensions.x * state.dimensions.z,
    R: state.dimensions.y * state.dimensions.z,
    L: state.dimensions.y * state.dimensions.z,
    F: state.dimensions.x * state.dimensions.y,
    B: state.dimensions.x * state.dimensions.y,
  };
  (Object.keys(expectedColors) as Face[]).forEach((face) => {
    if (colorCounts[face] !== expectedColors[face]) {
      issues.push({
        code: 'STICKER_COUNT',
        message: `${face} has ${colorCounts[face]} stickers; expected ${expectedColors[face]}.`,
      });
    }
  });

  return { valid: issues.length === 0, issues };
}

export function assertValidPuzzleState(state: PuzzleState): void {
  const result = validatePuzzleState(state);
  if (!result.valid) {
    const summary = result.issues.slice(0, 3).map((issue) => issue.message).join(' ');
    throw new Error(`Puzzle state invariant failed: ${summary}`);
  }
}
