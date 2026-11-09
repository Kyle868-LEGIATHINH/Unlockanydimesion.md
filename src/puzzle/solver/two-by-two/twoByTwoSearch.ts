import type { Move as SolverMove } from '@turnwise/cube-solver';
import { createSolvedPuzzle } from '../../core/state';
import type { PuzzleState } from '../../core/types';
import { applyMoves } from '../../moves/moveEngine';
import { parseAlgorithm } from '../../moves/notation';
import {
  composeCornerState,
  extractCornerState,
  isReferenceCornerNormalized,
} from './cornerState';
import type { CornerState } from './cornerState';

export const TWO_BY_TWO_MOVES = [
  'U', 'U2', 'U_PRIME',
  'R', 'R2', 'R_PRIME',
  'F', 'F2', 'F_PRIME',
] as const satisfies readonly SolverMove[];

const MOVE_NOTATION: Readonly<Record<(typeof TWO_BY_TWO_MOVES)[number], string>> = {
  U: 'U',
  U2: 'U2',
  U_PRIME: "U'",
  R: 'R',
  R2: 'R2',
  R_PRIME: "R'",
  F: 'F',
  F2: 'F2',
  F_PRIME: "F'",
};

const MOVABLE_POSITIONS = [0, 1, 2, 3, 4, 5, 7] as const;
const MOVABLE_PIECES = [0, 1, 2, 3, 4, 5, 7] as const;
const ORIENTATION_BASE = 3 ** 6;
const PERMUTATION_COUNT = 5040;
export const TWO_BY_TWO_STATE_COUNT = PERMUTATION_COUNT * ORIENTATION_BASE;

interface SearchTables {
  readonly distance: Int8Array;
  readonly permutationMove: Uint16Array;
  readonly orientationMove: Uint16Array;
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface TwoByTwoSearchResult {
  readonly moves: readonly (typeof TWO_BY_TWO_MOVES)[number][];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly tableStates: number;
  readonly maxTableDepth: number;
}

let tables: SearchTables | undefined;

function factorial(value: number): number {
  let result = 1;
  for (let factor = 2; factor <= value; factor += 1) result *= factor;
  return result;
}

export function rankPermutation(permutation: readonly number[]): number {
  if (permutation.length !== 7 || new Set(permutation).size !== 7
    || permutation.some((value) => value < 0 || value > 6 || !Number.isInteger(value))) {
    throw new Error('Expected a permutation of integers 0…6.');
  }
  let rank = 0;
  for (let index = 0; index < permutation.length; index += 1) {
    let smaller = 0;
    for (let next = index + 1; next < permutation.length; next += 1) {
      if (permutation[next] < permutation[index]) smaller += 1;
    }
    rank += smaller * factorial(permutation.length - index - 1);
  }
  return rank;
}

export function unrankPermutation(rank: number): number[] {
  if (!Number.isInteger(rank) || rank < 0 || rank >= PERMUTATION_COUNT) {
    throw new RangeError(`Permutation rank must be 0…${PERMUTATION_COUNT - 1}.`);
  }
  const available = [0, 1, 2, 3, 4, 5, 6];
  const permutation: number[] = [];
  let remaining = rank;
  for (let index = 0; index < 7; index += 1) {
    const place = factorial(6 - index);
    const digit = Math.floor(remaining / place);
    remaining %= place;
    permutation.push(available.splice(digit, 1)[0]);
  }
  return permutation;
}

function reducedPermutation(corners: CornerState): number[] {
  if (!isReferenceCornerNormalized(corners)) {
    throw new Error('The DBL reference corner must be normalized before encoding.');
  }
  return MOVABLE_POSITIONS.map((position) => {
    const piece = corners.permutation[position];
    const reduced = MOVABLE_PIECES.indexOf(piece as (typeof MOVABLE_PIECES)[number]);
    if (reduced < 0) throw new Error(`Reference piece appears at movable position ${position}.`);
    return reduced;
  });
}

export function encodePermutation(corners: CornerState): number {
  return rankPermutation(reducedPermutation(corners));
}

export function decodePermutation(rank: number): number[] {
  const reduced = unrankPermutation(rank);
  const full = new Array<number>(8).fill(-1);
  full[6] = 6;
  MOVABLE_POSITIONS.forEach((position, index) => {
    full[position] = MOVABLE_PIECES[reduced[index]];
  });
  return full;
}

export function encodeOrientation(corners: CornerState): number {
  if (!isReferenceCornerNormalized(corners)) {
    throw new Error('The DBL reference corner must be normalized before encoding.');
  }
  let coordinate = 0;
  for (let index = 0; index < 6; index += 1) {
    const twist = corners.orientation[MOVABLE_POSITIONS[index]];
    if (!Number.isInteger(twist) || twist < 0 || twist > 2) {
      throw new Error(`Invalid corner orientation ${twist}.`);
    }
    coordinate = coordinate * 3 + twist;
  }
  return coordinate;
}

export function decodeOrientation(coordinate: number): number[] {
  if (!Number.isInteger(coordinate) || coordinate < 0 || coordinate >= ORIENTATION_BASE) {
    throw new RangeError(`Orientation coordinate must be 0…${ORIENTATION_BASE - 1}.`);
  }
  const orientation = new Array<number>(8).fill(0);
  let remaining = coordinate;
  let sum = 0;
  for (let index = 5; index >= 0; index -= 1) {
    const twist = remaining % 3;
    remaining = Math.floor(remaining / 3);
    orientation[MOVABLE_POSITIONS[index]] = twist;
    sum += twist;
  }
  orientation[6] = 0;
  orientation[MOVABLE_POSITIONS[6]] = (3 - (sum % 3)) % 3;
  return orientation;
}

function createMoveTransforms(): readonly CornerState[] {
  const solved = createSolvedPuzzle({ x: 2, y: 2, z: 2 });
  return TWO_BY_TWO_MOVES.map((move) => {
    const puzzleMoves = parseAlgorithm(MOVE_NOTATION[move], solved.dimensions);
    return extractCornerState(applyMoves(solved, puzzleMoves));
  });
}

export const TWO_BY_TWO_MOVE_TRANSFORMS = createMoveTransforms();

function buildPermutationMoveTable(): Uint16Array {
  const table = new Uint16Array(PERMUTATION_COUNT * TWO_BY_TWO_MOVES.length);
  const solvedOrientation = new Array<number>(8).fill(0);
  for (let coordinate = 0; coordinate < PERMUTATION_COUNT; coordinate += 1) {
    const state: CornerState = {
      permutation: decodePermutation(coordinate),
      orientation: solvedOrientation,
    };
    TWO_BY_TWO_MOVE_TRANSFORMS.forEach((move, moveIndex) => {
      table[coordinate * TWO_BY_TWO_MOVES.length + moveIndex] = encodePermutation(
        composeCornerState(state, move),
      );
    });
  }
  return table;
}

function buildOrientationMoveTable(): Uint16Array {
  const table = new Uint16Array(ORIENTATION_BASE * TWO_BY_TWO_MOVES.length);
  const solvedPermutation = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let coordinate = 0; coordinate < ORIENTATION_BASE; coordinate += 1) {
    const state: CornerState = {
      permutation: solvedPermutation,
      orientation: decodeOrientation(coordinate),
    };
    TWO_BY_TWO_MOVE_TRANSFORMS.forEach((move, moveIndex) => {
      table[coordinate * TWO_BY_TWO_MOVES.length + moveIndex] = encodeOrientation(
        composeCornerState(state, move),
      );
    });
  }
  return table;
}

export function prepareTwoByTwoSearch(): SearchTables {
  if (tables) return tables;
  const startedAt = performance.now();
  const permutationMove = buildPermutationMoveTable();
  const orientationMove = buildOrientationMoveTable();
  const distance = new Int8Array(TWO_BY_TWO_STATE_COUNT);
  distance.fill(-1);
  const queue = new Uint32Array(TWO_BY_TWO_STATE_COUNT);
  distance[0] = 0;
  queue[0] = 0;
  let head = 0;
  let tail = 1;
  let maxDepth = 0;

  while (head < tail) {
    const stateIndex = queue[head];
    head += 1;
    const permutation = Math.floor(stateIndex / ORIENTATION_BASE);
    const orientation = stateIndex % ORIENTATION_BASE;
    const nextDepth = distance[stateIndex] + 1;
    for (let moveIndex = 0; moveIndex < TWO_BY_TWO_MOVES.length; moveIndex += 1) {
      const nextPermutation = permutationMove[
        permutation * TWO_BY_TWO_MOVES.length + moveIndex
      ];
      const nextOrientation = orientationMove[
        orientation * TWO_BY_TWO_MOVES.length + moveIndex
      ];
      const nextIndex = nextPermutation * ORIENTATION_BASE + nextOrientation;
      if (distance[nextIndex] !== -1) continue;
      distance[nextIndex] = nextDepth;
      maxDepth = Math.max(maxDepth, nextDepth);
      queue[tail] = nextIndex;
      tail += 1;
    }
  }

  if (tail !== TWO_BY_TWO_STATE_COUNT) {
    throw new Error(
      `2×2 pruning table reached ${tail.toLocaleString()} of ${TWO_BY_TWO_STATE_COUNT.toLocaleString()} normalized states.`,
    );
  }
  tables = {
    distance,
    permutationMove,
    orientationMove,
    preparationMs: performance.now() - startedAt,
    maxDepth,
  };
  return tables;
}

export function solveNormalizedCorners(corners: CornerState): TwoByTwoSearchResult {
  if (!isReferenceCornerNormalized(corners)) {
    throw new Error('Cannot search a 2×2 state before normalizing its DBL reference corner.');
  }
  const preparedBefore = Boolean(tables);
  const activeTables = prepareTwoByTwoSearch();
  let permutation = encodePermutation(corners);
  let orientation = encodeOrientation(corners);
  let stateIndex = permutation * ORIENTATION_BASE + orientation;
  let remaining = activeTables.distance[stateIndex];
  if (remaining < 0) throw new Error('Normalized 2×2 state is not reachable.');
  const startedAt = performance.now();
  const moves: (typeof TWO_BY_TWO_MOVES)[number][] = [];

  while (remaining > 0) {
    let advanced = false;
    for (let moveIndex = 0; moveIndex < TWO_BY_TWO_MOVES.length; moveIndex += 1) {
      const nextPermutation = activeTables.permutationMove[
        permutation * TWO_BY_TWO_MOVES.length + moveIndex
      ];
      const nextOrientation = activeTables.orientationMove[
        orientation * TWO_BY_TWO_MOVES.length + moveIndex
      ];
      const nextIndex = nextPermutation * ORIENTATION_BASE + nextOrientation;
      if (activeTables.distance[nextIndex] !== remaining - 1) continue;
      moves.push(TWO_BY_TWO_MOVES[moveIndex]);
      permutation = nextPermutation;
      orientation = nextOrientation;
      stateIndex = nextIndex;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) {
      throw new Error(`2×2 table reconstruction stalled at state ${stateIndex}.`);
    }
  }

  return {
    moves,
    searchMs: performance.now() - startedAt,
    preparationMs: preparedBefore ? 0 : activeTables.preparationMs,
    tableStates: TWO_BY_TWO_STATE_COUNT,
    maxTableDepth: activeTables.maxDepth,
  };
}

export function applySolverMovesForTest(
  state: PuzzleState,
  moves: readonly (typeof TWO_BY_TWO_MOVES)[number][],
): PuzzleState {
  const notation = moves.map((move) => MOVE_NOTATION[move]).join(' ');
  return applyMoves(state, parseAlgorithm(notation, state.dimensions));
}
