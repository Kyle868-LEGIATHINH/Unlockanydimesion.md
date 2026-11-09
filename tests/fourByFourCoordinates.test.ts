import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove } from '../src/puzzle/moves/moveEngine';
import {
  FOUR_BY_FOUR_CENTER_SLOTS,
  FOUR_BY_FOUR_TRANSFORMS,
  FOUR_BY_FOUR_WING_SLOTS,
  applyFourByFourTransform,
  extractFourByFourCoordinates,
  fourByFourTransform,
} from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import {
  FOUR_BY_FOUR_ACTIONS,
  fourByFourAction,
} from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import type { FourByFourMoveName } from '../src/puzzle/solver/four-by-four/fourByFourMoves';

const setup: readonly FourByFourMoveName[] = [
  'Rw', "U'", 'Fw2', 'L', "Dw'", 'B2', 'Uw', "R'",
];

function applyNames(names: readonly FourByFourMoveName[]) {
  let state = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
  for (const name of names) state = applyMove(state, fourByFourAction(name).move);
  return state;
}

describe('4×4 solver coordinates', () => {
  it('defines every center/wing slot and all 36 outer/wide actions', () => {
    expect(FOUR_BY_FOUR_CENTER_SLOTS).toHaveLength(24);
    expect(FOUR_BY_FOUR_WING_SLOTS).toHaveLength(24);
    expect(FOUR_BY_FOUR_ACTIONS).toHaveLength(36);
    expect(FOUR_BY_FOUR_TRANSFORMS).toHaveLength(36);
    expect(new Set(FOUR_BY_FOUR_ACTIONS.map((action) => action.name)).size).toBe(36);
  });

  it('extracts solved identity coordinates', () => {
    const coordinates = extractFourByFourCoordinates(
      createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
    );
    expect(coordinates.wings).toEqual(Array.from({ length: 24 }, (_, index) => index));
    expect(coordinates.corners.permutation).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(coordinates.corners.orientation).toEqual(Array(8).fill(0));
    expect(coordinates.centers.filter((color) => color === 'U')).toHaveLength(4);
    expect(coordinates.centers.filter((color) => color === 'R')).toHaveLength(4);
  });

  it('composes all 36 move transforms exactly like the universal move engine', () => {
    const state = applyNames(setup);
    const coordinates = extractFourByFourCoordinates(state);
    for (const action of FOUR_BY_FOUR_ACTIONS) {
      const expected = extractFourByFourCoordinates(applyMove(state, action.move));
      const actual = applyFourByFourTransform(coordinates, fourByFourTransform(action.name));
      expect(actual, action.name).toEqual(expected);
    }
  });

  it('matches the universal engine over a deterministic 200-move sequence', () => {
    let puzzle = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    let coordinates = extractFourByFourCoordinates(puzzle);
    for (let index = 0; index < 200; index += 1) {
      const action = FOUR_BY_FOUR_ACTIONS[(index * 17 + 11) % FOUR_BY_FOUR_ACTIONS.length];
      puzzle = applyMove(puzzle, action.move);
      coordinates = applyFourByFourTransform(coordinates, fourByFourTransform(action.name));
    }
    expect(coordinates).toEqual(extractFourByFourCoordinates(puzzle));
  });
});
