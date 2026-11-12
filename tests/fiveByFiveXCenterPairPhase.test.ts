import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  FIVE_BY_FIVE_TRANSFORMS,
  extractFiveByFiveCoordinates,
} from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_ACTIONS,
  fiveByFiveAction,
} from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import {
  applyXCenterPairMove,
  isUdXCenterPairGrouped,
  prepareXCenterPairPhase,
  solveUdXCenterPair,
  xCenterPairMask,
} from '../src/puzzle/solver/five-by-five/xCenterPairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('5×5 U/D x-center pair phase', () => {
  it('builds an exact table for all C(24, 8) subset states', () => {
    const table = prepareXCenterPairPhase();
    expect(table.visitedStates).toBe(735_471);
    expect(table.searchMoveIndices.length).toBeGreaterThan(0);
    expect(table.maxDepth).toBeGreaterThan(0);
    expect(table.distance.length).toBe(1 << 24);
  }, 60_000);

  it('matches all 81 universal move transforms at the mask level', () => {
    let state = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (const name of ['Rw', "U'", '3Fw2', 'X[1]', "Y[2]'", 'B2'] as const) {
      state = applyMove(state, fiveByFiveAction(name).move);
    }
    const coordinates = extractFiveByFiveCoordinates(state);
    const mask = xCenterPairMask(coordinates);
    FIVE_BY_FIVE_ACTIONS.forEach((action, moveIndex) => {
      const expected = xCenterPairMask(extractFiveByFiveCoordinates(
        applyMove(state, action.move),
      ));
      expect(FIVE_BY_FIVE_TRANSFORMS[moveIndex].name).toBe(action.name);
      expect(applyXCenterPairMove(mask, moveIndex), action.name).toBe(expected);
    });
  });

  it('groups U/D x-centers for 30 independently generated legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      const scramble = generateScramble(solved.dimensions, {
        length: 45,
        random: deterministicRandom(seed),
      });
      let state = applyMoves(solved, scramble);
      const solution = solveUdXCenterPair(extractFiveByFiveCoordinates(state));
      for (const name of solution.moves) {
        state = applyMove(state, fiveByFiveAction(name).move);
      }
      expect(
        isUdXCenterPairGrouped(extractFiveByFiveCoordinates(state)),
        `Seed ${seed}; initial table distance ${solution.initialDistance}`,
      ).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
      expect(solution.moves.length).toBe(solution.initialDistance);
    }
  }, 60_000);
});
