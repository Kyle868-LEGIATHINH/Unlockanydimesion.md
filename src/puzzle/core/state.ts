import {
  FACE_VECTORS,
  IDENTITY_ORIENTATION,
  faceFromVector,
  transformVector,
} from './orientation';
import type {
  Cubie,
  Face,
  PuzzleDimensions,
  PuzzleState,
  Sticker,
  Vector3Int,
} from './types';

export const MAX_DIMENSION = 32;

export class PuzzleConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PuzzleConfigurationError';
  }
}

export function assertDimensions(dimensions: PuzzleDimensions): void {
  for (const axis of ['x', 'y', 'z'] as const) {
    const value = dimensions[axis];
    if (!Number.isInteger(value) || value < 1 || value > MAX_DIMENSION) {
      throw new PuzzleConfigurationError(
        `${axis.toUpperCase()} must be an integer from 1 to ${MAX_DIMENSION}; received ${value}.`,
      );
    }
  }
}

export function isSurfacePosition(
  position: Vector3Int,
  dimensions: PuzzleDimensions,
): boolean {
  return position.x === 0
    || position.x === dimensions.x - 1
    || position.y === 0
    || position.y === dimensions.y - 1
    || position.z === 0
    || position.z === dimensions.z - 1;
}

export function surfaceCubieCount(dimensions: PuzzleDimensions): number {
  const total = dimensions.x * dimensions.y * dimensions.z;
  const interior = Math.max(0, dimensions.x - 2)
    * Math.max(0, dimensions.y - 2)
    * Math.max(0, dimensions.z - 2);
  return total - interior;
}

function solvedStickers(position: Vector3Int, dimensions: PuzzleDimensions): Sticker[] {
  const stickers: Sticker[] = [];
  if (position.y === dimensions.y - 1) stickers.push({ localFace: 'U', color: 'U' });
  if (position.x === dimensions.x - 1) stickers.push({ localFace: 'R', color: 'R' });
  if (position.z === dimensions.z - 1) stickers.push({ localFace: 'F', color: 'F' });
  if (position.y === 0) stickers.push({ localFace: 'D', color: 'D' });
  if (position.x === 0) stickers.push({ localFace: 'L', color: 'L' });
  if (position.z === 0) stickers.push({ localFace: 'B', color: 'B' });
  return stickers;
}

export function createSolvedPuzzle(dimensions: PuzzleDimensions): PuzzleState {
  assertDimensions(dimensions);
  const cubies: Cubie[] = [];

  for (let x = 0; x < dimensions.x; x += 1) {
    for (let y = 0; y < dimensions.y; y += 1) {
      for (let z = 0; z < dimensions.z; z += 1) {
        const position = { x, y, z };
        if (!isSurfacePosition(position, dimensions)) continue;
        cubies.push({
          id: `c:${x}:${y}:${z}`,
          position,
          orientation: [...IDENTITY_ORIENTATION],
          stickers: solvedStickers(position, dimensions),
        });
      }
    }
  }

  return {
    dimensions: { ...dimensions },
    cubies,
    revision: 0,
  };
}

export function clonePuzzleState(state: PuzzleState): PuzzleState {
  return {
    dimensions: { ...state.dimensions },
    revision: state.revision,
    cubies: state.cubies.map((cubie) => ({
      ...cubie,
      position: { ...cubie.position },
      orientation: [...cubie.orientation],
      stickers: cubie.stickers.map((sticker) => ({ ...sticker })),
    })),
  };
}

export function positionKey(position: Vector3Int): string {
  return `${position.x}:${position.y}:${position.z}`;
}

export function puzzleStateKey(state: PuzzleState): string {
  return state.cubies
    .map((cubie) => `${cubie.id}@${positionKey(cubie.position)}:${cubie.orientation.join(',')}`)
    .sort()
    .join('|');
}

export function cubieAt(state: PuzzleState, position: Vector3Int): Cubie | undefined {
  return state.cubies.find(
    (cubie) => cubie.position.x === position.x
      && cubie.position.y === position.y
      && cubie.position.z === position.z,
  );
}

export function worldFaceOfSticker(cubie: Cubie, localFace: Face): Face | undefined {
  return faceFromVector(transformVector(cubie.orientation, FACE_VECTORS[localFace]));
}

export function stickerColorOnWorldFace(cubie: Cubie, worldFace: Face): Face | undefined {
  return cubie.stickers.find(
    (sticker) => worldFaceOfSticker(cubie, sticker.localFace) === worldFace,
  )?.color;
}

export function isSolved(state: PuzzleState): boolean {
  return state.cubies.every((cubie) => cubie.stickers.every((sticker) => {
    const worldFace = worldFaceOfSticker(cubie, sticker.localFace);
    if (worldFace !== sticker.color) return false;
    const normal = FACE_VECTORS[worldFace];
    if (normal.x === 1 && cubie.position.x !== state.dimensions.x - 1) return false;
    if (normal.x === -1 && cubie.position.x !== 0) return false;
    if (normal.y === 1 && cubie.position.y !== state.dimensions.y - 1) return false;
    if (normal.y === -1 && cubie.position.y !== 0) return false;
    if (normal.z === 1 && cubie.position.z !== state.dimensions.z - 1) return false;
    if (normal.z === -1 && cubie.position.z !== 0) return false;
    return true;
  }));
}
