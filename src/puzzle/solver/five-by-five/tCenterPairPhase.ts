import type { Face } from '../../core/types';
import { createSolvedPuzzle } from '../../core/state';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_TRANSFORMS,
  extractFiveByFiveCoordinates,
  fiveByFiveCenterColor,
} from './fiveByFiveCoordinates';
import { prepareXCenterPairPhase } from './xCenterPairPhase';
import { T_CENTER_MACROS } from './tCenterMacros';
import type { TCenterMacro } from './tCenterMacros';

const SLOT_COUNT = 24;
const MASK_SPACE = 1 << SLOT_COUNT;
const EXPECTED_SUBSETS = 735_471; // C(24, 8)
const CHUNK_VALUES = 256;
const CHUNK_COUNT = 3;

export interface TCenterPairTables {
  readonly distance: Int8Array;
  readonly actionChunkMoves: Uint32Array;
  readonly macroChunkMoves: Uint32Array;
  readonly searchMoves: readonly TCenterMacro[];
  readonly queue: Uint32Array;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxDepth: number;
}

export interface TCenterPairSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: TCenterPairTables | undefined;

const T_CENTER_COLORS = Array.from({ length: SLOT_COUNT }, (_unused, identity) => (
  fiveByFiveCenterColor('t', identity)
));

function createPairMask(
  tCenters: readonly number[],
  pair: readonly [Face, Face],
): number {
  let mask = 0;
  let count = 0;
  for (let slot = 0; slot < SLOT_COUNT; slot += 1) {
    const color = T_CENTER_COLORS[tCenters[slot]];
    if (color !== pair[0] && color !== pair[1]) continue;
    mask |= 1 << slot;
    count += 1;
  }
  if (count !== 8) {
    throw new Error(`T-center pair ${pair.join('/')} contains ${count} pieces instead of 8.`);
  }
  return mask >>> 0;
}

const SOLVED_COORDINATES = extractFiveByFiveCoordinates(
  createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
);

export const UD_T_CENTER_GOAL_MASK = createPairMask(
  SOLVED_COORDINATES.tCenters,
  ['U', 'D'],
);

export function tCenterPairMask(
  coordinates: FiveByFiveCoordinates,
  pair: readonly [Face, Face] = ['U', 'D'],
): number {
  return createPairMask(coordinates.tCenters, pair);
}

function sourceToDestination(sourceForDestination: readonly number[]): number[] {
  const destinationForSource = new Array<number>(SLOT_COUNT).fill(-1);
  sourceForDestination.forEach((source, destination) => {
    destinationForSource[source] = destination;
  });
  if (destinationForSource.some((destination) => destination < 0)) {
    throw new Error('T-center transform is not a complete permutation.');
  }
  return destinationForSource;
}

function buildChunkMoveTable(
  permutations: readonly (readonly number[])[],
): Uint32Array {
  const table = new Uint32Array(
    permutations.length * CHUNK_COUNT * CHUNK_VALUES,
  );
  permutations.forEach((permutation, moveIndex) => {
    const destinationForSource = sourceToDestination(permutation);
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

export function applyTCenterPairMove(mask: number, moveIndex: number): number {
  if (!Number.isInteger(mask) || mask < 0 || mask >= MASK_SPACE) {
    throw new RangeError('T-center pair mask must be a 24-bit unsigned integer.');
  }
  if (!Number.isInteger(moveIndex)
    || moveIndex < 0
    || moveIndex >= FIVE_BY_FIVE_TRANSFORMS.length) {
    throw new RangeError('T-center pair move index is outside the 81-move catalog.');
  }
  const chunkMoves = tables?.actionChunkMoves ?? buildChunkMoveTable(
    FIVE_BY_FIVE_TRANSFORMS.map((transform) => transform.tCenters),
  );
  return transformMask(mask, moveIndex, chunkMoves);
}

export function applyTCenterPairSearchMove(mask: number, moveIndex: number): number {
  if (!Number.isInteger(mask) || mask < 0 || mask >= MASK_SPACE) {
    throw new RangeError('T-center pair mask must be a 24-bit unsigned integer.');
  }
  const activeTables = prepareTCenterPairPhase();
  if (!Number.isInteger(moveIndex)
    || moveIndex < 0
    || moveIndex >= activeTables.searchMoves.length) {
    throw new RangeError('T-center search-move index is outside the macro catalog.');
  }
  return transformMask(mask, moveIndex, activeTables.macroChunkMoves);
}

export function prepareTCenterPairPhase(): TCenterPairTables {
  if (tables) return tables;
  const startedAt = performance.now();
  prepareXCenterPairPhase();
  const actionChunkMoves = buildChunkMoveTable(
    FIVE_BY_FIVE_TRANSFORMS.map((transform) => transform.tCenters),
  );
  const searchMoves = T_CENTER_MACROS;
  const macroChunkMoves = buildChunkMoveTable(
    searchMoves.map((macro) => macro.tCenters),
  );
  const distance = new Int8Array(MASK_SPACE);
  distance.fill(-1);
  const queue = new Uint32Array(EXPECTED_SUBSETS);
  distance[UD_T_CENTER_GOAL_MASK] = 0;
  queue[0] = UD_T_CENTER_GOAL_MASK;
  let head = 0;
  let tail = 1;
  let maxDepth = 0;

  while (head < tail) {
    const mask = queue[head];
    head += 1;
    const nextDepth = distance[mask] + 1;
    for (let moveIndex = 0; moveIndex < searchMoves.length; moveIndex += 1) {
      const next = transformMask(mask, moveIndex, macroChunkMoves);
      if (distance[next] !== -1) continue;
      distance[next] = nextDepth;
      maxDepth = Math.max(maxDepth, nextDepth);
      if (tail >= queue.length) throw new Error('T-center pair queue exceeded C(24, 8).');
      queue[tail] = next;
      tail += 1;
    }
  }

  if (tail !== EXPECTED_SUBSETS) {
    throw new Error(
      `T-center pair subgroup reached ${tail.toLocaleString()} of ${EXPECTED_SUBSETS.toLocaleString()} states with ${searchMoves.length} unique x-center-preserving actions/macros.`,
    );
  }
  tables = {
    distance,
    actionChunkMoves,
    macroChunkMoves,
    searchMoves,
    queue,
    preparationMs: performance.now() - startedAt,
    visitedStates: tail,
    maxDepth,
  };
  return tables;
}

export function solveUdTCenterPair(
  coordinates: FiveByFiveCoordinates,
): TCenterPairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareTCenterPairPhase();
  let mask = tCenterPairMask(coordinates);
  let remaining = activeTables.distance[mask];
  if (remaining < 0) {
    throw new Error('U/D T-center pair coordinate is outside the solved-x-center subgroup.');
  }
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (let moveIndex = 0; moveIndex < activeTables.searchMoves.length; moveIndex += 1) {
      const next = transformMask(mask, moveIndex, activeTables.macroChunkMoves);
      if (activeTables.distance[next] !== remaining - 1) continue;
      moves.push(...activeTables.searchMoves[moveIndex].moves);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`T-center pair reconstruction stalled at mask ${mask}.`);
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

export function isUdTCenterPairGrouped(coordinates: FiveByFiveCoordinates): boolean {
  return tCenterPairMask(coordinates) === UD_T_CENTER_GOAL_MASK;
}
