import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { extractFiveByFiveCoordinates } from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import { FIVE_BY_FIVE_ACTIONS, fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import {
  applyTCenterPairMove,
  isUdTCenterPairGrouped,
  prepareTCenterPairPhase,
  solveUdTCenterPair,
  tCenterPairMask,
} from '../src/puzzle/solver/five-by-five/tCenterPairPhase';
import { solveUdXCenterPair } from '../src/puzzle/solver/five-by-five/xCenterPairPhase';
import {
  areAllXCentersSolved,
  solveRemainingXCenters,
} from '../src/puzzle/solver/five-by-five/xCenterRemainingPhase';
import { solveUdXCenterSeparation } from '../src/puzzle/solver/five-by-five/xCenterSeparationPhase';
import { solveFbXCenterPair } from '../src/puzzle/solver/five-by-five/xCenterSidePairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';
import {
  isFixedCenterFrameSolved,
  prepareFixedCenterFramePhase,
  solveFixedCenterFrame,
} from '../src/puzzle/solver/five-by-five/fixedCenterFramePhase';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 214013) + 2531011) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function replay(state: ReturnType<typeof createSolvedPuzzle>, moves: readonly string[]) {
  return moves.reduce(
    (current, name) => applyMove(current, fiveByFiveAction(name).move),
    state,
  );
}

function solveXCenters(state: ReturnType<typeof createSolvedPuzzle>) {
  let current = state;
  current = replay(current, solveUdXCenterPair(extractFiveByFiveCoordinates(current)).moves);
  current = replay(current, solveUdXCenterSeparation(extractFiveByFiveCoordinates(current)).moves);
  current = replay(current, solveFbXCenterPair(extractFiveByFiveCoordinates(current)).moves);
  return replay(current, solveRemainingXCenters(extractFiveByFiveCoordinates(current)).moves);
}

describe('5×5 U/D T-center pair phase', () => {
  it('measures a complete x-center-preserving subgroup over C(24, 8)', () => {
    const frames = prepareFixedCenterFramePhase();
    expect(frames.distance.size).toBe(24);
    const table = prepareTCenterPairPhase();
    expect(table.visitedStates).toBe(735_471);
    expect(table.searchMoves.length).toBeGreaterThan(27);
    expect(table.maxDepth).toBeGreaterThan(0);
  }, 60_000);

  it('matches every universal action at the T-center mask level', () => {
    let state = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (const name of ['Rw', "U'", '3Fw2', 'X[1]', "Y[2]'", 'B2'] as const) {
      state = applyMove(state, fiveByFiveAction(name).move);
    }
    const coordinates = extractFiveByFiveCoordinates(state);
    const mask = tCenterPairMask(coordinates);
    FIVE_BY_FIVE_ACTIONS.forEach((action, moveIndex) => {
      const expected = tCenterPairMask(extractFiveByFiveCoordinates(
        applyMove(state, action.move),
      ));
      expect(applyTCenterPairMove(mask, moveIndex), action.name).toBe(expected);
    });
  });

  it('groups U/D T-centers while preserving solved x-centers on 30 legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 50,
        random: deterministicRandom(seed),
      }));
      state = solveXCenters(state);
      expect(areAllXCentersSolved(extractFiveByFiveCoordinates(state))).toBe(true);
      state = replay(state, solveFixedCenterFrame(extractFiveByFiveCoordinates(state)).moves);
      expect(isFixedCenterFrameSolved(extractFiveByFiveCoordinates(state))).toBe(true);

      const solution = solveUdTCenterPair(extractFiveByFiveCoordinates(state));
      state = replay(state, solution.moves);
      const coordinates = extractFiveByFiveCoordinates(state);
      expect(isUdTCenterPairGrouped(coordinates), `Seed ${seed}`).toBe(true);
      expect(areAllXCentersSolved(coordinates), `Seed ${seed} disturbed x-centers`).toBe(true);
      expect(isFixedCenterFrameSolved(coordinates), `Seed ${seed} disturbed frame`).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);
});
