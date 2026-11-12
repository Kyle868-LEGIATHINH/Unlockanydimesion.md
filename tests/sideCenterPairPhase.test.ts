import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { solveUdCenterPair } from '../src/puzzle/solver/four-by-four/centerPairPhase';
import { solveUdCenterSeparation } from '../src/puzzle/solver/four-by-four/centerSeparationPhase';
import { extractFourByFourCoordinates } from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import {
  isFbCenterPairGrouped,
  prepareSideCenterPairPhase,
  solveFbCenterPair,
} from '../src/puzzle/solver/four-by-four/sideCenterPairPhase';
import {
  areFbCentersSeparated,
  prepareSideCenterSeparationPhase,
  solveFbCenterSeparation,
} from '../src/puzzle/solver/four-by-four/sideCenterSeparationPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function random(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 134775813) + 1) >>> 0;
    return value / 0x1_0000_0000;
  };
}

describe('4×4 F/B center-pair phase', () => {
  it('covers all C(16, 8) arrangements while preserving solved U/D faces', () => {
    const table = prepareSideCenterPairPhase();
    expect(table.distance.size).toBe(12_870);
    expect(table.allowedMoveIndices.length).toBeGreaterThan(0);
  });

  it('groups the F/B pair on 20 independently generated legal states', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (let seed = 1; seed <= 20; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 35,
        random: random(seed),
      }));
      for (const name of solveUdCenterPair(extractFourByFourCoordinates(state)).moves) {
        state = applyMove(state, fourByFourAction(name).move);
      }
      for (const name of solveUdCenterSeparation(extractFourByFourCoordinates(state)).moves) {
        state = applyMove(state, fourByFourAction(name).move);
      }
      const side = solveFbCenterPair(extractFourByFourCoordinates(state));
      for (const name of side.moves) state = applyMove(state, fourByFourAction(name).move);
      expect(isFbCenterPairGrouped(extractFourByFourCoordinates(state)), `Seed ${seed}`).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);

  it('separates F and B colors while preserving solved U/D on 20 states', () => {
    const table = prepareSideCenterSeparationPhase();
    expect(table.distance.size).toBe(70);
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    for (let seed = 21; seed <= 40; seed += 1) {
      let state = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 35,
        random: random(seed),
      }));
      const run = (names: readonly Parameters<typeof fourByFourAction>[0][]) => {
        for (const name of names) state = applyMove(state, fourByFourAction(name).move);
      };
      run(solveUdCenterPair(extractFourByFourCoordinates(state)).moves);
      run(solveUdCenterSeparation(extractFourByFourCoordinates(state)).moves);
      run(solveFbCenterPair(extractFourByFourCoordinates(state)).moves);
      run(solveFbCenterSeparation(extractFourByFourCoordinates(state)).moves);
      const coordinates = extractFourByFourCoordinates(state);
      expect(areFbCentersSeparated(coordinates), `Seed ${seed}`).toBe(true);
      expect(validatePuzzleState(state).valid).toBe(true);
    }
  }, 60_000);
});
