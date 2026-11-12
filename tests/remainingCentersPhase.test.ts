import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { solveUdCenterPair } from '../src/puzzle/solver/four-by-four/centerPairPhase';
import { solveUdCenterSeparation } from '../src/puzzle/solver/four-by-four/centerSeparationPhase';
import { extractFourByFourCoordinates } from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import {
  areAllCentersSolved,
  prepareRemainingCentersPhase,
  solveRemainingCenters,
} from '../src/puzzle/solver/four-by-four/remainingCentersPhase';
import { solveFbCenterPair } from '../src/puzzle/solver/four-by-four/sideCenterPairPhase';
import { analyzeFourByFour } from '../src/puzzle/solver/four-by-four/fourByFourState';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function random(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 747796405) + 2891336453) >>> 0;
    return value / 0x1_0000_0000;
  };
}

describe('4×4 remaining center phase', () => {
  it('covers all paired F/B and R/L color arrangements', () => {
    const table = prepareRemainingCentersPhase();
    expect(table.distance.size).toBe(4_900);
    expect(table.allowedMoveIndices.length).toBeGreaterThan(0);
  });

  it('solves all six center faces on 30 independently generated states', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 40,
        random: random(seed),
      }));
      const run = (names: readonly Parameters<typeof fourByFourAction>[0][]) => {
        for (const name of names) state = applyMove(state, fourByFourAction(name).move);
      };
      run(solveUdCenterPair(extractFourByFourCoordinates(state)).moves);
      run(solveUdCenterSeparation(extractFourByFourCoordinates(state)).moves);
      run(solveFbCenterPair(extractFourByFourCoordinates(state)).moves);
      run(solveRemainingCenters(extractFourByFourCoordinates(state)).moves);

      const coordinates = extractFourByFourCoordinates(state);
      expect(areAllCentersSolved(coordinates), `Seed ${seed}`).toBe(true);
      expect(analyzeFourByFour(state).centersSolved).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);
});
