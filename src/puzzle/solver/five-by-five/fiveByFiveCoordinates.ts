import { createSolvedPuzzle, cubieAt } from '../../core/state';
import type {
  Face,
  PuzzleMove,
  PuzzleState,
  QuarterTurns,
  Vector3Int,
} from '../../core/types';
import { applyMove } from '../../moves/moveEngine';
import { validatePuzzleState } from '../../validation/validatePuzzle';
import {
  composeCornerState,
  extractCornerState,
} from '../two-by-two/cornerState';
import type { CornerState } from '../two-by-two/cornerState';
import { FIVE_BY_FIVE_ACTIONS } from './fiveByFiveMoves';
import type { FiveByFiveAction } from './fiveByFiveMoves';

export interface FiveByFiveCoordinates {
  /** Six face-center identities; this orbit remains distinct on odd cubes. */
  readonly fixedCenters: readonly number[];
  /** Twenty-four diagonal (x-center) identities. */
  readonly xCenters: readonly number[];
  /** Twenty-four orthogonal (t-center) identities. */
  readonly tCenters: readonly number[];
  /** Twenty-four off-center wing identities. */
  readonly wings: readonly number[];
  /** Twelve central edge identities; frame-aware flip coordinates are intentionally deferred. */
  readonly midges: readonly number[];
  readonly corners: CornerState;
}

export interface FiveByFiveCoordinateTransform {
  readonly name: string;
  readonly action: FiveByFiveAction;
  /** Source slot for each destination slot. */
  readonly fixedCenters: readonly number[];
  /** Source slot for each destination slot. */
  readonly xCenters: readonly number[];
  /** Source slot for each destination slot. */
  readonly tCenters: readonly number[];
  /** Source slot for each destination slot. */
  readonly wings: readonly number[];
  /** Source slot for each destination slot. */
  readonly midges: readonly number[];
  readonly corners: CornerState;
}

const SIZE = 5;
const MAXIMUM = SIZE - 1;

function coordinateKey(position: Vector3Int): string {
  return `${position.x}:${position.y}:${position.z}`;
}

function boundaryCount(position: Vector3Int): number {
  return [position.x, position.y, position.z]
    .filter((value) => value === 0 || value === MAXIMUM)
    .length;
}

function orbitOffset(value: number): number {
  return Math.min(value - 1, SIZE - 2 - value);
}

function centerOrbitKey(position: Vector3Int): string | undefined {
  if (boundaryCount(position) !== 1) return undefined;
  return [position.x, position.y, position.z]
    .filter((value) => value !== 0 && value !== MAXIMUM)
    .map(orbitOffset)
    .sort((left, right) => left - right)
    .join(':');
}

function edgeOrbit(position: Vector3Int): number | undefined {
  if (boundaryCount(position) !== 2) return undefined;
  const interior = [position.x, position.y, position.z]
    .find((value) => value !== 0 && value !== MAXIMUM);
  return interior === undefined ? undefined : orbitOffset(interior);
}

function orderedSlots(predicate: (position: Vector3Int) => boolean): readonly Vector3Int[] {
  const slots: Vector3Int[] = [];
  for (let x = 0; x < SIZE; x += 1) {
    for (let y = 0; y < SIZE; y += 1) {
      for (let z = 0; z < SIZE; z += 1) {
        const position = { x, y, z };
        if (predicate(position)) slots.push(position);
      }
    }
  }
  return slots;
}

export const FIVE_BY_FIVE_FIXED_CENTER_SLOTS = orderedSlots(
  (position) => centerOrbitKey(position) === '1:1',
);
export const FIVE_BY_FIVE_X_CENTER_SLOTS = orderedSlots(
  (position) => centerOrbitKey(position) === '0:0',
);
export const FIVE_BY_FIVE_T_CENTER_SLOTS = orderedSlots(
  (position) => centerOrbitKey(position) === '0:1',
);
export const FIVE_BY_FIVE_WING_SLOTS = orderedSlots(
  (position) => edgeOrbit(position) === 0,
);
export const FIVE_BY_FIVE_MIDGE_SLOTS = orderedSlots(
  (position) => edgeOrbit(position) === 1,
);

if (FIVE_BY_FIVE_FIXED_CENTER_SLOTS.length !== 6
  || FIVE_BY_FIVE_X_CENTER_SLOTS.length !== 24
  || FIVE_BY_FIVE_T_CENTER_SLOTS.length !== 24
  || FIVE_BY_FIVE_WING_SLOTS.length !== 24
  || FIVE_BY_FIVE_MIDGE_SLOTS.length !== 12) {
  throw new Error('5×5 coordinate slot generation failed.');
}

const SOLVED = createSolvedPuzzle({ x: SIZE, y: SIZE, z: SIZE });

function solvedIndex(slots: readonly Vector3Int[]): ReadonlyMap<string, number> {
  return new Map(slots.map((position, index) => {
    const cubie = cubieAt(SOLVED, position);
    if (!cubie) throw new Error(`Solved 5×5 slot ${coordinateKey(position)} is empty.`);
    return [cubie.id, index];
  }));
}

const SOLVED_FIXED_CENTER_INDEX = solvedIndex(FIVE_BY_FIVE_FIXED_CENTER_SLOTS);
const SOLVED_X_CENTER_INDEX = solvedIndex(FIVE_BY_FIVE_X_CENTER_SLOTS);
const SOLVED_T_CENTER_INDEX = solvedIndex(FIVE_BY_FIVE_T_CENTER_SLOTS);
const SOLVED_WING_INDEX = solvedIndex(FIVE_BY_FIVE_WING_SLOTS);
const SOLVED_MIDGE_INDEX = solvedIndex(FIVE_BY_FIVE_MIDGE_SLOTS);

function assertPermutation(values: readonly number[], size: number, label: string): void {
  if (values.length !== size
    || new Set(values).size !== size
    || values.some((value) => !Number.isInteger(value) || value < 0 || value >= size)) {
    throw new Error(`${label} must contain every index from 0 through ${size - 1} exactly once.`);
  }
}

function extractPermutation(
  state: PuzzleState,
  slots: readonly Vector3Int[],
  solvedIndices: ReadonlyMap<string, number>,
  expectedStickerCount: number,
  label: string,
): number[] {
  const permutation = slots.map((position) => {
    const cubie = cubieAt(state, position);
    if (!cubie || cubie.stickers.length !== expectedStickerCount) {
      throw new Error(`Expected ${label} at ${coordinateKey(position)}.`);
    }
    const identity = solvedIndices.get(cubie.id);
    if (identity === undefined) {
      throw new Error(`${cubie.id} does not belong to the ${label} orbit.`);
    }
    return identity;
  });
  assertPermutation(permutation, slots.length, `${label} permutation`);
  return permutation;
}

export function extractFiveByFiveCoordinates(state: PuzzleState): FiveByFiveCoordinates {
  if (state.dimensions.x !== SIZE
    || state.dimensions.y !== SIZE
    || state.dimensions.z !== SIZE) {
    throw new Error(
      `Expected 5×5×5; received ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`,
    );
  }
  const validation = validatePuzzleState(state);
  if (!validation.valid) {
    throw new Error(`Invalid 5×5 coordinate state: ${validation.issues[0]?.message ?? 'unknown issue'}`);
  }
  return {
    fixedCenters: extractPermutation(
      state,
      FIVE_BY_FIVE_FIXED_CENTER_SLOTS,
      SOLVED_FIXED_CENTER_INDEX,
      1,
      'fixed center',
    ),
    xCenters: extractPermutation(
      state,
      FIVE_BY_FIVE_X_CENTER_SLOTS,
      SOLVED_X_CENTER_INDEX,
      1,
      'x-center',
    ),
    tCenters: extractPermutation(
      state,
      FIVE_BY_FIVE_T_CENTER_SLOTS,
      SOLVED_T_CENTER_INDEX,
      1,
      't-center',
    ),
    wings: extractPermutation(
      state,
      FIVE_BY_FIVE_WING_SLOTS,
      SOLVED_WING_INDEX,
      2,
      'wing',
    ),
    midges: extractPermutation(
      state,
      FIVE_BY_FIVE_MIDGE_SLOTS,
      SOLVED_MIDGE_INDEX,
      2,
      'midge',
    ),
    corners: extractCornerState(state),
  };
}

/** Independent coordinate rotation used to derive solver transforms without Move Engine slot mapping. */
function rotatePositionIndependent(
  position: Vector3Int,
  axis: PuzzleMove['axis'],
  turns: QuarterTurns,
): Vector3Int {
  const repetitions = Math.abs(turns) === 2 ? 2 : turns === -1 ? 3 : 1;
  let result = { ...position };
  for (let index = 0; index < repetitions; index += 1) {
    if (axis === 'x') {
      result = { x: result.x, y: MAXIMUM - result.z, z: result.y };
    } else if (axis === 'y') {
      result = { x: result.z, y: result.y, z: MAXIMUM - result.x };
    } else {
      result = { x: MAXIMUM - result.y, y: result.x, z: result.z };
    }
  }
  return result;
}

function sourceByDestination(
  slots: readonly Vector3Int[],
  move: PuzzleMove,
  label: string,
): number[] {
  const destinationIndex = new Map(slots.map((position, index) => [coordinateKey(position), index]));
  const selectedLayers = new Set(move.layers);
  const permutation = new Array<number>(slots.length).fill(-1);
  slots.forEach((sourcePosition, source) => {
    const destinationPosition = selectedLayers.has(sourcePosition[move.axis])
      ? rotatePositionIndependent(sourcePosition, move.axis, move.quarterTurns)
      : sourcePosition;
    const destination = destinationIndex.get(coordinateKey(destinationPosition));
    if (destination === undefined) {
      throw new Error(`${label} transform escaped its orbit at ${coordinateKey(destinationPosition)}.`);
    }
    if (permutation[destination] !== -1) {
      throw new Error(`${label} transform maps two sources to destination ${destination}.`);
    }
    permutation[destination] = source;
  });
  assertPermutation(permutation, slots.length, `${label} transform`);
  return permutation;
}

export const FIVE_BY_FIVE_TRANSFORMS: readonly FiveByFiveCoordinateTransform[] =
  FIVE_BY_FIVE_ACTIONS.map((action) => {
    const movedSolved = applyMove(SOLVED, action.move);
    return {
      name: action.name,
      action,
      fixedCenters: sourceByDestination(
        FIVE_BY_FIVE_FIXED_CENTER_SLOTS,
        action.move,
        'Fixed-center',
      ),
      xCenters: sourceByDestination(FIVE_BY_FIVE_X_CENTER_SLOTS, action.move, 'X-center'),
      tCenters: sourceByDestination(FIVE_BY_FIVE_T_CENTER_SLOTS, action.move, 'T-center'),
      wings: sourceByDestination(FIVE_BY_FIVE_WING_SLOTS, action.move, 'Wing'),
      midges: sourceByDestination(FIVE_BY_FIVE_MIDGE_SLOTS, action.move, 'Midge'),
      corners: extractCornerState(movedSolved),
    };
  });

const TRANSFORM_BY_NAME = new Map(
  FIVE_BY_FIVE_TRANSFORMS.map((transform) => [transform.name, transform]),
);

export function fiveByFiveTransform(name: string): FiveByFiveCoordinateTransform {
  const transform = TRANSFORM_BY_NAME.get(name);
  if (!transform) throw new Error(`Unknown 5×5 transform ${name}.`);
  return transform;
}

function applyPermutation(
  state: readonly number[],
  sourceByDestinationPermutation: readonly number[],
): number[] {
  return sourceByDestinationPermutation.map((source) => state[source]);
}

export function applyFiveByFiveTransform(
  state: FiveByFiveCoordinates,
  transform: FiveByFiveCoordinateTransform,
): FiveByFiveCoordinates {
  return {
    fixedCenters: applyPermutation(state.fixedCenters, transform.fixedCenters),
    xCenters: applyPermutation(state.xCenters, transform.xCenters),
    tCenters: applyPermutation(state.tCenters, transform.tCenters),
    wings: applyPermutation(state.wings, transform.wings),
    midges: applyPermutation(state.midges, transform.midges),
    corners: composeCornerState(state.corners, transform.corners),
  };
}

export function fiveByFiveCenterColor(
  orbit: 'fixed' | 'x' | 't',
  identity: number,
): Face {
  const slots = orbit === 'fixed'
    ? FIVE_BY_FIVE_FIXED_CENTER_SLOTS
    : orbit === 'x'
      ? FIVE_BY_FIVE_X_CENTER_SLOTS
      : FIVE_BY_FIVE_T_CENTER_SLOTS;
  const cubie = cubieAt(SOLVED, slots[identity]);
  const color = cubie?.stickers[0]?.color;
  if (!color) throw new Error(`Unknown ${orbit}-center identity ${identity}.`);
  return color;
}
