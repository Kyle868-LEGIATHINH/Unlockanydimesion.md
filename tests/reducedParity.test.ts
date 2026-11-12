import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove } from '../src/puzzle/moves/moveEngine';
import { extractFourByFourCoordinates } from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { FOUR_BY_FOUR_ACTIONS, fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import { classifyReducedParity } from '../src/puzzle/solver/four-by-four/reducedParity';

const dimensions = { x: 4, y: 4, z: 4 } as const;

describe('4×4 reduced parity classifier', () => {
  it('reports the solved state and every outer turn as parity-free', () => {
    const solved = createSolvedPuzzle(dimensions);
    const solvedSignature = classifyReducedParity(extractFourByFourCoordinates(solved));
    expect(solvedSignature).toEqual({
      kind: 'parity-free',
      parityFree: true,
      ollParity: false,
      pllParity: false,
      dedgePermutation: Array.from({ length: 12 }, (_, index) => index),
      dedgeOrientation: Array(12).fill(0),
      flippedDedgeCount: 0,
      dedgePermutationOdd: false,
      cornerPermutationOdd: false,
    });

    FOUR_BY_FOUR_ACTIONS
      .filter((action) => !action.wide)
      .forEach((action) => {
        const moved = applyMove(solved, fourByFourAction(action.name).move);
        const signature = classifyReducedParity(extractFourByFourCoordinates(moved));
        expect(signature.parityFree, action.name).toBe(true);
        expect(signature.ollParity, action.name).toBe(false);
        expect(signature.pllParity, action.name).toBe(false);
      });
  });

  it('rejects coordinates before centers and wings are reduced', () => {
    const wideTurn = applyMove(createSolvedPuzzle(dimensions), fourByFourAction('Rw').move);
    expect(() => classifyReducedParity(extractFourByFourCoordinates(wideTurn)))
      .toThrow(/solved centers/i);

    const coordinates = extractFourByFourCoordinates(createSolvedPuzzle(dimensions));
    const wings = [...coordinates.wings];
    [wings[0], wings[2]] = [wings[2], wings[0]];
    expect(() => classifyReducedParity({ ...coordinates, wings }))
      .toThrow(/paired dedges/i);
  });
});
