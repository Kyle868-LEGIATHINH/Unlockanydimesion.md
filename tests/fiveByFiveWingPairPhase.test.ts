import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle, puzzleStateKey } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  areAllFiveByFiveCenterCoordinatesSolved,
  areAllFiveByFiveCentersSolved,
  solveFiveByFiveCenters,
} from '../src/puzzle/solver/five-by-five/FiveByFiveCenterSolver';
import {
  applyFiveByFiveTransform,
  extractFiveByFiveCoordinates,
  fiveByFiveTransform,
} from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import { fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import {
  areReducedEdgesPaired,
  pairedReducedEdgeCount,
  prepareFiveByFiveWingPairPhase,
  solveFiveByFiveWingPairs,
} from '../src/puzzle/solver/five-by-five/wingPairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1597334677) + 3812015801) >>> 0;
    return state / 0x1_0000_0000;
  };
}

const WING_PAIR_REGRESSION_SEEDS = [
  8,
  ...Array.from({ length: 20 }, (_value, index) => index + 1)
    .filter((seed) => seed !== 8),
];

describe('5×5 reduced-edge pairing', () => {
  it('generates center-preserving pairing and last-two macros', () => {
    const tables = prepareFiveByFiveWingPairPhase();
    expect(tables.pairingMacros.length).toBeGreaterThan(0);
    expect(tables.pairingMacros.length + tables.lastTwoMacros.length)
      .toBeGreaterThan(1_160);
  }, 60_000);

  it('pairs the pure midge-transposition last-two class', () => {
    const solved = extractFiveByFiveCoordinates(
      createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
    );
    const midges = [...solved.midges];
    [midges[0], midges[5]] = [midges[5], midges[0]];
    const blocker: ReturnType<typeof extractFiveByFiveCoordinates> = {
      ...solved,
      midges,
    };
    expect(pairedReducedEdgeCount(blocker)).toBe(10);

    const solution = solveFiveByFiveWingPairs(blocker);
    const replayed = solution.moves.reduce(
      (state, name) => applyFiveByFiveTransform(state, fiveByFiveTransform(name)),
      blocker,
    );
    expect(areAllFiveByFiveCenterCoordinatesSolved(replayed)).toBe(true);
    expect(pairedReducedEdgeCount(replayed)).toBe(12);
    expect(areReducedEdgesPaired(replayed)).toBe(true);
  });

  it('pairs both wings with their midge for 20 legal center-solved states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (const seed of WING_PAIR_REGRESSION_SEEDS) {
      const initial = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 55,
        random: deterministicRandom(seed),
      }));
      const centers = solveFiveByFiveCenters(initial);
      expect(areAllFiveByFiveCentersSolved(centers.finalState), `Centers seed ${seed}`).toBe(true);

      let solution;
      try {
        solution = solveFiveByFiveWingPairs(
          extractFiveByFiveCoordinates(centers.finalState),
        );
      } catch (error) {
        throw new Error(`Seed ${seed}: ${error instanceof Error ? error.message : String(error)}`);
      }
      const replayed = solution.moves.reduce(
        (state, name) => applyMove(state, fiveByFiveAction(name).move),
        centers.finalState,
      );
      const coordinates = extractFiveByFiveCoordinates(replayed);
      expect(areAllFiveByFiveCentersSolved(replayed), `Seed ${seed} centers`).toBe(true);
      expect(pairedReducedEdgeCount(coordinates), `Seed ${seed}`).toBe(12);
      expect(areReducedEdgesPaired(coordinates), `Seed ${seed}`).toBe(true);
      expect(validatePuzzleState(replayed).valid).toBe(true);

      const coordinateReplay = solution.moves.reduce(
        (state, name) => applyMove(state, fiveByFiveAction(name).move),
        centers.finalState,
      );
      expect(puzzleStateKey(coordinateReplay)).toBe(puzzleStateKey(replayed));
    }
  }, 180_000);

  it('returns no moves for the solved state and rejects unsolved centers', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    expect(solveFiveByFiveWingPairs(extractFiveByFiveCoordinates(solved)).moves).toEqual([]);
    const unsolvedCenters = applyMove(solved, fiveByFiveAction('Rw').move);
    expect(() => solveFiveByFiveWingPairs(extractFiveByFiveCoordinates(unsolvedCenters)))
      .toThrow(/solved centers/i);
  });
});
