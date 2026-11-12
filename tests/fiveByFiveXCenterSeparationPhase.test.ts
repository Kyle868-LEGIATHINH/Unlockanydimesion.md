import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { extractFiveByFiveCoordinates } from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import { fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import {
  areUdXCentersSeparated,
  prepareXCenterSeparationPhase,
  solveUdXCenterSeparation,
} from '../src/puzzle/solver/five-by-five/xCenterSeparationPhase';
import { solveUdXCenterPair } from '../src/puzzle/solver/five-by-five/xCenterPairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('5×5 U/D x-center separation phase', () => {
  it('covers all C(8, 4) color arrangements inside the grouped pair', () => {
    const table = prepareXCenterSeparationPhase();
    expect(table.distance.size).toBe(70);
    expect(table.allowedMoveIndices.length).toBeGreaterThan(0);
    expect(table.maxDepth).toBeGreaterThan(0);
  }, 60_000);

  it('separates U and D x-centers for 30 replayed legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 45,
        random: deterministicRandom(seed),
      }));
      const pair = solveUdXCenterPair(extractFiveByFiveCoordinates(state));
      for (const name of pair.moves) state = applyMove(state, fiveByFiveAction(name).move);

      const separation = solveUdXCenterSeparation(extractFiveByFiveCoordinates(state));
      for (const name of separation.moves) {
        state = applyMove(state, fiveByFiveAction(name).move);
      }

      expect(
        areUdXCentersSeparated(extractFiveByFiveCoordinates(state)),
        `Seed ${seed}; pair distance ${pair.initialDistance}; separation distance ${separation.initialDistance}`,
      ).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
      expect(separation.moves.length).toBe(separation.initialDistance);
    }
  }, 60_000);
});
