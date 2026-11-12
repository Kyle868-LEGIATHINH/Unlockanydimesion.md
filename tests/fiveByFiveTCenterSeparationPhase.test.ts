import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { extractFiveByFiveCoordinates } from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import { fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import { solveUdTCenterPair } from '../src/puzzle/solver/five-by-five/tCenterPairPhase';
import {
  areUdTCentersSeparated,
  prepareTCenterSeparationPhase,
  solveUdTCenterSeparation,
} from '../src/puzzle/solver/five-by-five/tCenterSeparationPhase';
import {
  areAllTCentersSolved,
  prepareTCenterRemainingPhase,
  solveRemainingTCenters,
} from '../src/puzzle/solver/five-by-five/tCenterRemainingPhase';
import {
  prepareTCenterSidePairPhase,
  solveFbTCenterPair,
} from '../src/puzzle/solver/five-by-five/tCenterSidePairPhase';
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
  solveFixedCenterFrame,
} from '../src/puzzle/solver/five-by-five/fixedCenterFramePhase';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 134775813) + 1) >>> 0;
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

describe('5×5 U/D T-center separation phase', () => {
  it('covers the exact separation, side-pair, and remaining-color state spaces', () => {
    const separation = prepareTCenterSeparationPhase();
    expect(separation.distance.size).toBe(70);
    expect(separation.allowedMoveIndices.length).toBeGreaterThan(0);
    const sidePair = prepareTCenterSidePairPhase();
    expect(sidePair.distance.size).toBe(12_870);
    expect(sidePair.allowedMoveIndices.length).toBeGreaterThan(0);
    const remaining = prepareTCenterRemainingPhase();
    expect(remaining.distance.size).toBe(4_900);
    expect(remaining.allowedMoveIndices.length).toBeGreaterThan(0);
  }, 60_000);

  it('solves all 24 T-centers while preserving solved x-centers on 30 legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 50,
        random: deterministicRandom(seed),
      }));
      state = solveXCenters(state);
      state = replay(state, solveFixedCenterFrame(extractFiveByFiveCoordinates(state)).moves);
      state = replay(state, solveUdTCenterPair(extractFiveByFiveCoordinates(state)).moves);
      const separation = solveUdTCenterSeparation(extractFiveByFiveCoordinates(state));
      state = replay(state, separation.moves);
      state = replay(state, solveFbTCenterPair(extractFiveByFiveCoordinates(state)).moves);
      state = replay(state, solveRemainingTCenters(extractFiveByFiveCoordinates(state)).moves);

      const coordinates = extractFiveByFiveCoordinates(state);
      expect(areUdTCentersSeparated(coordinates), `Seed ${seed} lost U/D T-centers`).toBe(true);
      expect(areAllTCentersSolved(coordinates), `Seed ${seed}`).toBe(true);
      expect(areAllXCentersSolved(coordinates), `Seed ${seed} disturbed x-centers`).toBe(true);
      expect(isFixedCenterFrameSolved(coordinates), `Seed ${seed} fixed-center frame`).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);
});
