import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { extractFiveByFiveCoordinates } from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import { fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import { solveUdXCenterPair } from '../src/puzzle/solver/five-by-five/xCenterPairPhase';
import {
  areAllXCentersSolved,
  prepareXCenterRemainingPhase,
  solveRemainingXCenters,
} from '../src/puzzle/solver/five-by-five/xCenterRemainingPhase';
import { solveUdXCenterSeparation } from '../src/puzzle/solver/five-by-five/xCenterSeparationPhase';
import {
  prepareXCenterSidePairPhase,
  solveFbXCenterPair,
} from '../src/puzzle/solver/five-by-five/xCenterSidePairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 22695477) + 1) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function replay(state: ReturnType<typeof createSolvedPuzzle>, moves: readonly string[]) {
  return moves.reduce(
    (current, name) => applyMove(current, fiveByFiveAction(name).move),
    state,
  );
}

describe('5×5 x-center orbit completion', () => {
  it('covers the exact side-pair and remaining-color state spaces', () => {
    const sidePair = prepareXCenterSidePairPhase();
    expect(sidePair.distance.size).toBe(12_870);
    expect(sidePair.allowedMoveIndices.length).toBeGreaterThan(0);
    const remaining = prepareXCenterRemainingPhase();
    expect(remaining.distance.size).toBe(4_900);
    expect(remaining.allowedMoveIndices.length).toBeGreaterThan(0);
  }, 60_000);

  it('solves all 24 x-centers for 30 independently generated legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 50,
        random: deterministicRandom(seed),
      }));

      const pair = solveUdXCenterPair(extractFiveByFiveCoordinates(state));
      state = replay(state, pair.moves);
      const separation = solveUdXCenterSeparation(extractFiveByFiveCoordinates(state));
      state = replay(state, separation.moves);
      const sidePair = solveFbXCenterPair(extractFiveByFiveCoordinates(state));
      state = replay(state, sidePair.moves);
      const remaining = solveRemainingXCenters(extractFiveByFiveCoordinates(state));
      state = replay(state, remaining.moves);

      expect(
        areAllXCentersSolved(extractFiveByFiveCoordinates(state)),
        `Seed ${seed}; stage distances ${[
          pair.initialDistance,
          separation.initialDistance,
          sidePair.initialDistance,
          remaining.initialDistance,
        ].join('/')}`,
      ).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);
});
