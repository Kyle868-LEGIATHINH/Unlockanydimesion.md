import { createSolvedPuzzle, cubieAt } from '../../core/state';
import type { Face, PuzzleState, Vector3Int } from '../../core/types';
import { applyMove } from '../../moves/moveEngine';
import {
  composeCornerState,
  extractCornerState,
} from '../two-by-two/cornerState';
import type { CornerState } from '../two-by-two/cornerState';
import { analyzeFourByFour } from './fourByFourState';
import { FOUR_BY_FOUR_ACTIONS } from './fourByFourMoves';
import type { FourByFourMoveName } from './fourByFourMoves';

export interface FourByFourCoordinates {
  /** Color occupying each of the 24 geometrically ordered center slots. */
  readonly centers: readonly Face[];
  /** Solved wing-piece index occupying each of the 24 wing slots. */
  readonly wings: readonly number[];
  readonly corners: CornerState;
}

export interface FourByFourCoordinateTransform {
  readonly name: FourByFourMoveName;
  /** Source center slot for each destination slot. */
  readonly centers: readonly number[];
  /** Source wing slot for each destination slot. */
  readonly wings: readonly number[];
  readonly corners: CornerState;
}

function boundaryCount(position: Vector3Int): number {
  return [position.x, position.y, position.z]
    .filter((value) => value === 0 || value === 3)
    .length;
}

function coordinateKey(position: Vector3Int): string {
  return `${position.x}:${position.y}:${position.z}`;
}

function orderedSlots(boundaries: number): readonly Vector3Int[] {
  const slots: Vector3Int[] = [];
  for (let x = 0; x < 4; x += 1) {
    for (let y = 0; y < 4; y += 1) {
      for (let z = 0; z < 4; z += 1) {
        const position = { x, y, z };
        if (boundaryCount(position) === boundaries) slots.push(position);
      }
    }
  }
  return slots;
}

export const FOUR_BY_FOUR_CENTER_SLOTS = orderedSlots(1);
export const FOUR_BY_FOUR_WING_SLOTS = orderedSlots(2);

if (FOUR_BY_FOUR_CENTER_SLOTS.length !== 24 || FOUR_BY_FOUR_WING_SLOTS.length !== 24) {
  throw new Error('4×4 coordinate slot generation failed.');
}

const SOLVED = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
const SOLVED_WING_INDEX = new Map(
  FOUR_BY_FOUR_WING_SLOTS.map((position, index) => [cubieAt(SOLVED, position)!.id, index]),
);
const SOLVED_CENTER_INDEX = new Map(
  FOUR_BY_FOUR_CENTER_SLOTS.map((position, index) => [cubieAt(SOLVED, position)!.id, index]),
);

export function extractFourByFourCoordinates(state: PuzzleState): FourByFourCoordinates {
  const analysis = analyzeFourByFour(state);
  if (!analysis.valid) throw new Error(`Invalid 4×4 coordinate state: ${analysis.issues[0]}`);

  const centers = FOUR_BY_FOUR_CENTER_SLOTS.map((position) => {
    const cubie = cubieAt(state, position);
    if (!cubie || cubie.stickers.length !== 1) {
      throw new Error(`Expected one center at ${coordinateKey(position)}.`);
    }
    return cubie.stickers[0].color;
  });
  const wings = FOUR_BY_FOUR_WING_SLOTS.map((position) => {
    const cubie = cubieAt(state, position);
    if (!cubie || cubie.stickers.length !== 2) {
      throw new Error(`Expected one wing at ${coordinateKey(position)}.`);
    }
    const index = SOLVED_WING_INDEX.get(cubie.id);
    if (index === undefined) throw new Error(`Unknown wing identity ${cubie.id}.`);
    return index;
  });
  if (new Set(wings).size !== 24) throw new Error('Wing permutation contains duplicates.');
  return { centers, wings, corners: extractCornerState(state) };
}

function permutationFromMovedSolved(
  state: PuzzleState,
  slots: readonly Vector3Int[],
  solvedIndices: ReadonlyMap<string, number>,
): number[] {
  return slots.map((position) => {
    const cubie = cubieAt(state, position);
    if (!cubie) throw new Error(`Move transform left slot ${coordinateKey(position)} empty.`);
    const source = solvedIndices.get(cubie.id);
    if (source === undefined) throw new Error(`Move transform has unknown piece ${cubie.id}.`);
    return source;
  });
}

export const FOUR_BY_FOUR_TRANSFORMS: readonly FourByFourCoordinateTransform[] =
  FOUR_BY_FOUR_ACTIONS.map((action) => {
    const moved = applyMove(SOLVED, action.move);
    return {
      name: action.name,
      centers: permutationFromMovedSolved(moved, FOUR_BY_FOUR_CENTER_SLOTS, SOLVED_CENTER_INDEX),
      wings: permutationFromMovedSolved(moved, FOUR_BY_FOUR_WING_SLOTS, SOLVED_WING_INDEX),
      corners: extractCornerState(moved),
    };
  });

const TRANSFORM_BY_NAME = new Map(
  FOUR_BY_FOUR_TRANSFORMS.map((transform) => [transform.name, transform]),
);

export function fourByFourTransform(name: FourByFourMoveName): FourByFourCoordinateTransform {
  const transform = TRANSFORM_BY_NAME.get(name);
  if (!transform) throw new Error(`Unknown 4×4 transform ${name}.`);
  return transform;
}

export function applyFourByFourTransform(
  state: FourByFourCoordinates,
  transform: FourByFourCoordinateTransform,
): FourByFourCoordinates {
  return {
    centers: transform.centers.map((source) => state.centers[source]),
    wings: transform.wings.map((source) => state.wings[source]),
    corners: composeCornerState(state.corners, transform.corners),
  };
}
