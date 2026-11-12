import type { Face } from '../../core/types';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_TRANSFORMS,
  extractFiveByFiveCoordinates,
  fiveByFiveCenterColor,
} from './fiveByFiveCoordinates';
import { createSolvedPuzzle } from '../../core/state';

const SLOT_COUNT = 24;
const MASK_SPACE = 1 << SLOT_COUNT;
const EXPECTED_SUBSETS = 735_471; // C(24, 8)
const CHUNK_VALUES = 256;
const CHUNK_COUNT = 3;

interface XCenterPairTables {
  readonly distance: Int8Array;
  readonly chunkMoves: Uint32Array;
  readonly searchMoveIndices: readonly number[];
  readonly queue: Uint32Array;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxDepth: number;
}

export interface XCenterPairSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: XCenterPairTables | undefined;

const X_CENTER_COLORS = Array.from({ length: SLOT_COUNT }, (_unused, identity) => (
  fiveByFiveCenterColor('x', identity)
));

function createPairMask(
  xCenters: readonly number[],
  pair: readonly [Face, Face],
): number {
  let mask = 0;
  let count = 0;
  for (let slot = 0; slot < SLOT_COUNT; slot += 1) {
    const color = X_CENTER_COLORS[xCenters[slot]];
    if (color !== pair[0] && color !== pair[1]) continue;
    mask |= 1 << slot;
    count += 1;
  }
  if (count !== 8) {
    throw new Error(`X-center pair ${pair.join('/')} contains ${count} pieces instead of 8.`);
  }
  return mask >>> 0;
}

const SOLVED_COORDINATES = extractFiveByFiveCoordinates(
  createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
);

export const UD_X_CENTER_GOAL_MASK = createPairMask(
  SOLVED_COORDINATES.xCenters,
  ['U', 'D'],
);

export function xCenterPairMask(
  coordinates: FiveByFiveCoordinates,
  pair: readonly [Face, Face] = ['U', 'D'],
): number {
  return createPairMask(coordinates.xCenters, pair);
}

function sourceToDestination(sourceForDestination: readonly number[]): number[] {
  const destinationForSource = new Array<number>(SLOT_COUNT).fill(-1);
  sourceForDestination.forEach((source, destination) => {
    destinationForSource[source] = destination;
  });
  if (destinationForSource.some((destination) => destination < 0)) {
    throw new Error('X-center transform is not a complete permutation.');
  }
  return destinationForSource;
}

function buildChunkMoveTable(): Uint32Array {
  const table = new Uint32Array(
    FIVE_BY_FIVE_TRANSFORMS.length * CHUNK_COUNT * CHUNK_VALUES,
  );
  FIVE_BY_FIVE_TRANSFORMS.forEach((transform, moveIndex) => {
    const destinationForSource = sourceToDestination(transform.xCenters);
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

function searchMoveIndices(chunkMoves: Uint32Array): number[] {
  const seen = new Set<string>();
  const identity = Array.from({ length: SLOT_COUNT }, (_unused, index) => index).join(',');
  const indices: number[] = [];
  FIVE_BY_FIVE_TRANSFORMS.forEach((transform, index) => {
    const key = transform.xCenters.join(',');
    if (key === identity || seen.has(key)) return;
    seen.add(key);
    indices.push(index);
  });
  // Exercise the precomputed table here so malformed entries fail during preparation.
  for (const moveIndex of indices) transformMask(UD_X_CENTER_GOAL_MASK, moveIndex, chunkMoves);
  return indices;
}

export function applyXCenterPairMove(mask: number, moveIndex: number): number {
  if (!Number.isInteger(mask) || mask < 0 || mask >= MASK_SPACE) {
    throw new RangeError('X-center pair mask must be a 24-bit unsigned integer.');
  }
  if (!Number.isInteger(moveIndex)
    || moveIndex < 0
    || moveIndex >= FIVE_BY_FIVE_TRANSFORMS.length) {
    throw new RangeError('X-center pair move index is outside the 81-move catalog.');
  }
  const chunkMoves = tables?.chunkMoves ?? buildChunkMoveTable();
  return transformMask(mask, moveIndex, chunkMoves);
}

export function prepareXCenterPairPhase(): XCenterPairTables {
  if (tables) return tables;
  const startedAt = performance.now();
  const chunkMoves = buildChunkMoveTable();
  const activeMoveIndices = searchMoveIndices(chunkMoves);
  const distance = new Int8Array(MASK_SPACE);
  distance.fill(-1);
  const queue = new Uint32Array(EXPECTED_SUBSETS);
  distance[UD_X_CENTER_GOAL_MASK] = 0;
  queue[0] = UD_X_CENTER_GOAL_MASK;
  let head = 0;
  let tail = 1;
  let maxDepth = 0;

  while (head < tail) {
    const mask = queue[head];
    head += 1;
    const nextDepth = distance[mask] + 1;
    for (const moveIndex of activeMoveIndices) {
      const next = transformMask(mask, moveIndex, chunkMoves);
      if (distance[next] !== -1) continue;
      distance[next] = nextDepth;
      maxDepth = Math.max(maxDepth, nextDepth);
      if (tail >= queue.length) throw new Error('X-center pair queue exceeded C(24, 8).');
      queue[tail] = next;
      tail += 1;
    }
  }

  if (tail !== EXPECTED_SUBSETS) {
    throw new Error(
      `X-center pair table reached ${tail.toLocaleString()} of ${EXPECTED_SUBSETS.toLocaleString()} states.`,
    );
  }
  tables = {
    distance,
    chunkMoves,
    searchMoveIndices: activeMoveIndices,
    queue,
    preparationMs: performance.now() - startedAt,
    visitedStates: tail,
    maxDepth,
  };
  return tables;
}

export function solveUdXCenterPair(
  coordinates: FiveByFiveCoordinates,
): XCenterPairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareXCenterPairPhase();
  let mask = xCenterPairMask(coordinates);
  let remaining = activeTables.distance[mask];
  if (remaining < 0) throw new Error('U/D x-center pair coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.searchMoveIndices) {
      const next = transformMask(mask, moveIndex, activeTables.chunkMoves);
      if (activeTables.distance[next] !== remaining - 1) continue;
      moves.push(FIVE_BY_FIVE_TRANSFORMS[moveIndex].name);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`X-center pair reconstruction stalled at mask ${mask}.`);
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

export function isUdXCenterPairGrouped(coordinates: FiveByFiveCoordinates): boolean {
  return xCenterPairMask(coordinates) === UD_X_CENTER_GOAL_MASK;
}
