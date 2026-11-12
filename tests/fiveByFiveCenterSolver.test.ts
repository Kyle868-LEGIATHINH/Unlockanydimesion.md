import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle, puzzleStateKey } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  areAllFiveByFiveCentersSolved,
  solveFiveByFiveCenters,
} from '../src/puzzle/solver/five-by-five/FiveByFiveCenterSolver';
import { fiveByFiveAction } from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 747796405) + 2891336453) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('5×5 center solver pipeline', () => {
  it('solves and independently replays all 54 centers for 30 legal states', () => {
    const solved = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
    for (let seed = 1; seed <= 30; seed += 1) {
      const initial = applyMoves(solved, generateScramble(solved.dimensions, {
        length: 60,
        random: deterministicRandom(seed),
      }));
      const result = solveFiveByFiveCenters(initial);
      expect(result.stages.map((stage) => stage.stage)).toEqual([
        'ud-x-pair',
        'ud-x-separation',
        'fb-x-pair',
        'remaining-x',
        'fixed-frame',
        'ud-t-pair',
        'ud-t-separation',
        'fb-t-pair',
        'remaining-t',
      ]);
      expect(areAllFiveByFiveCentersSolved(result.finalState), `Seed ${seed}`).toBe(true);
      expect(validatePuzzleState(result.finalState).valid).toBe(true);

      const replayed = result.moves.reduce(
        (state, name) => applyMove(state, fiveByFiveAction(name).move),
        initial,
      );
      expect(puzzleStateKey(replayed), `Seed ${seed} replay`).toBe(
        puzzleStateKey(result.finalState),
      );
      expect(result.statistics.moveCount).toBe(result.moves.length);
    }
  }, 120_000);

  it('rejects non-5×5 inputs without changing solver availability claims', () => {
    expect(() => solveFiveByFiveCenters(
      createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
    )).toThrow('Expected 5×5×5');
  });
});
