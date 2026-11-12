import { describe, expect, it } from 'vitest';
import { analyzeUniformCubePieces } from '../src/puzzle/core/pieceClassification';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove } from '../src/puzzle/moves/moveEngine';
import {
  FIVE_BY_FIVE_FIXED_CENTER_SLOTS,
  FIVE_BY_FIVE_MIDGE_SLOTS,
  FIVE_BY_FIVE_T_CENTER_SLOTS,
  FIVE_BY_FIVE_TRANSFORMS,
  FIVE_BY_FIVE_WING_SLOTS,
  FIVE_BY_FIVE_X_CENTER_SLOTS,
  applyFiveByFiveTransform,
  extractFiveByFiveCoordinates,
  fiveByFiveCenterColor,
  fiveByFiveTransform,
} from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_ACTIONS,
  fiveByFiveAction,
} from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';

const setup = [
  'Rw', "U'", '3Fw2', 'X[1]', "Y[2]'", 'B2', '3Uw', "X[3]'",
] as const;

function applyNames(names: readonly string[]) {
  let state = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
  for (const name of names) state = applyMove(state, fiveByFiveAction(name).move);
  return state;
}

describe('5×5 solver coordinate foundation', () => {
  it('separates every center and edge orbit with the expected cardinality', () => {
    expect(FIVE_BY_FIVE_FIXED_CENTER_SLOTS).toHaveLength(6);
    expect(FIVE_BY_FIVE_X_CENTER_SLOTS).toHaveLength(24);
    expect(FIVE_BY_FIVE_T_CENTER_SLOTS).toHaveLength(24);
    expect(FIVE_BY_FIVE_WING_SLOTS).toHaveLength(24);
    expect(FIVE_BY_FIVE_MIDGE_SLOTS).toHaveLength(12);

    const analysis = analyzeUniformCubePieces(createSolvedPuzzle({ x: 5, y: 5, z: 5 }));
    expect(analysis.valid, analysis.issues.join(' ')).toBe(true);
    expect(Object.fromEntries(analysis.edgeOrbitCounts)).toEqual({ 0: 24, 1: 12 });
    expect(Object.fromEntries(analysis.centerOrbitCounts)).toEqual({
      '0:0': 24,
      '0:1': 24,
      '1:1': 6,
    });
  });

  it('defines all search-relevant outer, inner, and wide actions exactly once', () => {
    expect(FIVE_BY_FIVE_ACTIONS.filter((action) => action.kind === 'outer')).toHaveLength(18);
    expect(FIVE_BY_FIVE_ACTIONS.filter((action) => action.kind === 'inner')).toHaveLength(27);
    expect(FIVE_BY_FIVE_ACTIONS.filter((action) => action.kind === 'wide')).toHaveLength(36);
    expect(FIVE_BY_FIVE_ACTIONS).toHaveLength(81);
    expect(FIVE_BY_FIVE_TRANSFORMS).toHaveLength(81);
    expect(new Set(FIVE_BY_FIVE_ACTIONS.map((action) => action.name)).size).toBe(81);
    expect(new Set(FIVE_BY_FIVE_ACTIONS.map((action) => (
      `${action.move.axis}:${action.move.layers.join(',')}:${action.move.quarterTurns}`
    ))).size).toBe(81);
  });

  it('extracts solved identity coordinates and center colors', () => {
    const coordinates = extractFiveByFiveCoordinates(
      createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
    );
    expect(coordinates.fixedCenters).toEqual([0, 1, 2, 3, 4, 5]);
    expect(coordinates.xCenters).toEqual(Array.from({ length: 24 }, (_, index) => index));
    expect(coordinates.tCenters).toEqual(Array.from({ length: 24 }, (_, index) => index));
    expect(coordinates.wings).toEqual(Array.from({ length: 24 }, (_, index) => index));
    expect(coordinates.midges).toEqual(Array.from({ length: 12 }, (_, index) => index));
    expect(coordinates.corners.permutation).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(coordinates.corners.orientation).toEqual(Array(8).fill(0));

    for (const orbit of ['fixed', 'x', 't'] as const) {
      const size = orbit === 'fixed' ? 6 : 24;
      const colors = Array.from({ length: size }, (_unused, identity) => (
        fiveByFiveCenterColor(orbit, identity)
      ));
      for (const face of ['U', 'R', 'F', 'D', 'L', 'B'] as const) {
        expect(colors.filter((color) => color === face)).toHaveLength(size / 6);
      }
    }
  });

  it('matches the universal engine for every independently derived slot transform', () => {
    const state = applyNames(setup);
    const coordinates = extractFiveByFiveCoordinates(state);
    for (const action of FIVE_BY_FIVE_ACTIONS) {
      const expected = extractFiveByFiveCoordinates(applyMove(state, action.move));
      const actual = applyFiveByFiveTransform(coordinates, fiveByFiveTransform(action.name));
      expect(actual, action.name).toEqual(expected);
    }
  });

  it('stays exact over a deterministic 300-action sequence', () => {
    let puzzle = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    let coordinates = extractFiveByFiveCoordinates(puzzle);
    for (let index = 0; index < 300; index += 1) {
      const action = FIVE_BY_FIVE_ACTIONS[(index * 37 + 19) % FIVE_BY_FIVE_ACTIONS.length];
      puzzle = applyMove(puzzle, action.move);
      coordinates = applyFiveByFiveTransform(coordinates, fiveByFiveTransform(action.name));
    }
    expect(coordinates).toEqual(extractFiveByFiveCoordinates(puzzle));
  });

  it('rejects non-5×5 states instead of implying solver support', () => {
    expect(() => extractFiveByFiveCoordinates(
      createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
    )).toThrow('Expected 5×5×5');
  });
});
