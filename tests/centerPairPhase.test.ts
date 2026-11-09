import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  applyCenterPairMove,
  centerPairMask,
  isUdCenterPairGrouped,
  prepareCenterPairPhase,
  solveUdCenterPair,
} from '../src/puzzle/solver/four-by-four/centerPairPhase';
import {
  extractFourByFourCoordinates,
} from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import {
  FOUR_BY_FOUR_ACTIONS,
  fourByFourAction,
} from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('4×4 U/D center-pair phase', () => {
  it('builds an exact table for all C(24, 8) subset states', () => {
    const table = prepareCenterPairPhase();
    expect(table.visitedStates).toBe(735_471);
    expect(table.maxDepth).toBeGreaterThan(0);
    expect(table.distance.length).toBe(1 << 24);
  }, 60_000);

  it('matches every universal move transform at the mask level', () => {
    let state = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (const name of ['Rw', "U'", 'Fw2', 'L', "Dw'", 'B2'] as const) {
      state = applyMove(state, fourByFourAction(name).move);
    }
    const coordinates = extractFourByFourCoordinates(state);
    const mask = centerPairMask(coordinates);
    FOUR_BY_FOUR_ACTIONS.forEach((action, moveIndex) => {
      const expected = centerPairMask(extractFourByFourCoordinates(
        applyMove(state, action.move),
      ));
      expect(applyCenterPairMove(mask, moveIndex), action.name).toBe(expected);
    });
  });

  it('groups U/D center pieces for 50 independently generated legal states', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (let seed = 1; seed <= 50; seed += 1) {
      const scramble = generateScramble(solved.dimensions, {
        length: 35,
        random: deterministicRandom(seed),
      });
      let state = applyMoves(solved, scramble);
      const solution = solveUdCenterPair(extractFourByFourCoordinates(state));
      for (const name of solution.moves) {
        state = applyMove(state, fourByFourAction(name).move);
      }
      expect(
        isUdCenterPairGrouped(extractFourByFourCoordinates(state)),
        `Seed ${seed}; initial table distance ${solution.initialDistance}`,
      ).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
      expect(solution.moves.length).toBe(solution.initialDistance);
    }
  }, 60_000);
});
