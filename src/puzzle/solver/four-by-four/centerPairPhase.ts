import type { Face } from '../../core/types';
import type { FourByFourCoordinates } from './fourByFourCoordinates';
import {
  FOUR_BY_FOUR_TRANSFORMS,
  extractFourByFourCoordinates,
} from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import { createSolvedPuzzle } from '../../core/state';

const SLOT_COUNT = 24;
const MASK_SPACE = 1 << SLOT_COUNT;
const EXPECTED_SUBSETS = 735_471; // C(24, 8)
const CHUNK_VALUES = 256;
const CHUNK_COUNT = 3;

interface CenterPairTables {
  readonly distance: Int8Array;
  readonly chunkMoves: Uint32Array;
  readonly queue: Uint32Array;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxDepth: number;
}

export interface CenterPairSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: CenterPairTables | undefined;

const solvedCoordinates = extractFourByFourCoordinates(
  createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
);

function createPairMask(centers: readonly Face[], pair: readonly [Face, Face]): number {
  let mask = 0;
  let count = 0;
  for (let slot = 0; slot < SLOT_COUNT; slot += 1) {
    if (centers[slot] !== pair[0] && centers[slot] !== pair[1]) continue;
    mask |= 1 << slot;
    count += 1;
  }
  if (count !== 8) {
    throw new Error(`Center pair ${pair.join('/')} contains ${count} pieces instead of 8.`);
  }
  return mask;
}

export const UD_CENTER_GOAL_MASK = createPairMask(solvedCoordinates.centers, ['U', 'D']);

export function centerPairMask(
  coordinates: FourByFourCoordinates,
  pair: readonly [Face, Face] = ['U', 'D'],
): number {
  return createPairMask(coordinates.centers, pair);
}

function sourceToDestination(sourceForDestination: readonly number[]): number[] {
  const destinationForSource = new Array<number>(SLOT_COUNT).fill(-1);
  sourceForDestination.forEach((source, destination) => {
    destinationForSource[source] = destination;
  });
  if (destinationForSource.some((destination) => destination < 0)) {
    throw new Error('Center transform is not a complete permutation.');
  }
  return destinationForSource;
}

function buildChunkMoveTable(): Uint32Array {
  const table = new Uint32Array(
    FOUR_BY_FOUR_TRANSFORMS.length * CHUNK_COUNT * CHUNK_VALUES,
  );
  FOUR_BY_FOUR_TRANSFORMS.forEach((transform, moveIndex) => {
    const destinationForSource = sourceToDestination(transform.centers);
    for (let chunk = 0; chunk < CHUNK_COUNT; chunk += 1) {
      for (let value = 0; value < CHUNK_VALUES; value += 1) {
        let transformed = 0;
        for (let bit = 0; bit < 8; bit += 1) {
          if ((value & (1 << bit)) === 0) continue;
          const source = chunk * 8 + bit;
          transformed |= 1 << destinationForSource[source];
        }
        table[(moveIndex * CHUNK_COUNT + chunk) * CHUNK_VALUES + value] = transformed;
      }
    }
  });
  return table;
}

function transformMask(mask: number, moveIndex: number, chunkMoves: Uint32Array): number {
  const base = moveIndex * CHUNK_COUNT * CHUNK_VALUES;
  return (
    chunkMoves[base + (mask & 0xff)]
    | chunkMoves[base + CHUNK_VALUES + ((mask >>> 8) & 0xff)]
    | chunkMoves[base + CHUNK_VALUES * 2 + ((mask >>> 16) & 0xff)]
  ) >>> 0;
}

export function applyCenterPairMove(mask: number, moveIndex: number): number {
  if (!Number.isInteger(mask) || mask < 0 || mask >= MASK_SPACE) {
    throw new RangeError('Center-pair mask must be a 24-bit unsigned integer.');
  }
  if (!Number.isInteger(moveIndex)
    || moveIndex < 0
    || moveIndex >= FOUR_BY_FOUR_TRANSFORMS.length) {
    throw new RangeError('Center-pair move index is outside the 36-move catalog.');
  }
  const chunkMoves = tables?.chunkMoves ?? buildChunkMoveTable();
  return transformMask(mask, moveIndex, chunkMoves);
}

export function prepareCenterPairPhase(): CenterPairTables {
  if (tables) return tables;
  const startedAt = performance.now();
  const chunkMoves = buildChunkMoveTable();
  const distance = new Int8Array(MASK_SPACE);
  distance.fill(-1);
  const queue = new Uint32Array(EXPECTED_SUBSETS);
  distance[UD_CENTER_GOAL_MASK] = 0;
  queue[0] = UD_CENTER_GOAL_MASK;
  let head = 0;
  let tail = 1;
  let maxDepth = 0;

  while (head < tail) {
    const mask = queue[head];
    head += 1;
    const nextDepth = distance[mask] + 1;
    for (let moveIndex = 0; moveIndex < FOUR_BY_FOUR_TRANSFORMS.length; moveIndex += 1) {
      const next = transformMask(mask, moveIndex, chunkMoves);
      if (distance[next] !== -1) continue;
      distance[next] = nextDepth;
      maxDepth = Math.max(maxDepth, nextDepth);
      if (tail >= queue.length) throw new Error('Center-pair queue exceeded C(24, 8).');
      queue[tail] = next;
      tail += 1;
    }
  }

  if (tail !== EXPECTED_SUBSETS) {
    throw new Error(
      `Center-pair table reached ${tail.toLocaleString()} of ${EXPECTED_SUBSETS.toLocaleString()} states.`,
    );
  }
  tables = {
    distance,
    chunkMoves,
    queue,
    preparationMs: performance.now() - startedAt,
    visitedStates: tail,
    maxDepth,
  };
  return tables;
}

export function solveUdCenterPair(
  coordinates: FourByFourCoordinates,
): CenterPairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareCenterPairPhase();
  let mask = centerPairMask(coordinates);
  let remaining = activeTables.distance[mask];
  if (remaining < 0) throw new Error('U/D center-pair coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: FourByFourMoveName[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (let moveIndex = 0; moveIndex < FOUR_BY_FOUR_TRANSFORMS.length; moveIndex += 1) {
      const next = transformMask(mask, moveIndex, activeTables.chunkMoves);
      if (activeTables.distance[next] !== remaining - 1) continue;
      moves.push(FOUR_BY_FOUR_TRANSFORMS[moveIndex].name);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`Center-pair reconstruction stalled at mask ${mask}.`);
  }

  return {
    moves,
    searchMs: performance.now() - startedAt,
    preparationMs: preparedBefore ? 0 : activeTables.preparationMs,
    visitedStates: activeTables.visitedStates,
    maxTableDepth: activeTables.maxDepth,
    initialDistance,
  };
}

export function isUdCenterPairGrouped(coordinates: FourByFourCoordinates): boolean {
  return centerPairMask(coordinates) === UD_CENTER_GOAL_MASK;
}
