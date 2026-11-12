import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  isUdCenterPairGrouped,
  solveUdCenterPair,
} from '../src/puzzle/solver/four-by-four/centerPairPhase';
import {
  areUdCentersSeparated,
  prepareCenterSeparationPhase,
  solveUdCenterSeparation,
} from '../src/puzzle/solver/four-by-four/centerSeparationPhase';
import { extractFourByFourCoordinates } from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import { analyzeFourByFour } from '../src/puzzle/solver/four-by-four/fourByFourState';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 22695477) + 1) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('4×4 U/D center separation phase', () => {
  it('covers all C(8, 4) color arrangements using invariant-preserving moves', () => {
    const tables = prepareCenterSeparationPhase();
    expect(tables.distance.size).toBe(70);
    expect(tables.allowedMoveIndices.length).toBeGreaterThanOrEqual(18);
    expect(tables.maxDepth).toBeGreaterThan(0);
  });

  it('separates U and D colors for 50 independently generated legal states', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (let seed = 1; seed <= 50; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 35,
        random: deterministicRandom(seed),
      }));
      const pair = solveUdCenterPair(extractFourByFourCoordinates(state));
      for (const name of pair.moves) state = applyMove(state, fourByFourAction(name).move);
      expect(isUdCenterPairGrouped(extractFourByFourCoordinates(state))).toBe(true);

      const separation = solveUdCenterSeparation(extractFourByFourCoordinates(state));
      for (const name of separation.moves) {
        state = applyMove(state, fourByFourAction(name).move);
        expect(isUdCenterPairGrouped(extractFourByFourCoordinates(state))).toBe(true);
      }
      const coordinates = extractFourByFourCoordinates(state);
      expect(areUdCentersSeparated(coordinates), `Seed ${seed}`).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
      expect(separation.moves.length).toBe(separation.initialDistance);

      const analysis = analyzeFourByFour(state);
      expect(analysis.centers.filter((center) => center.color === 'U' && center.face === 'U'))
        .toHaveLength(4);
      expect(analysis.centers.filter((center) => center.color === 'D' && center.face === 'D'))
        .toHaveLength(4);
    }
  }, 60_000);
});
