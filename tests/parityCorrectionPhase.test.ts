import {
  cubeFromFaces,
  EdgeFlipError,
  ParityError,
  parseFaceletString,
} from '@turnwise/cube-solver';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMove } from '../src/puzzle/moves/moveEngine';
import {
  applyFourByFourTransform,
  extractFourByFourCoordinates,
  fourByFourTransform,
} from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import type { FourByFourMoveName } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import {
  correctReducedParity,
  OLL_PARITY_TOGGLE,
  PLL_PARITY_TOGGLE,
} from '../src/puzzle/solver/four-by-four/parityCorrectionPhase';
import {
  analyzeFourByFour,
  toReducedFaceletString,
} from '../src/puzzle/solver/four-by-four/fourByFourState';
import { classifyReducedParity } from '../src/puzzle/solver/four-by-four/reducedParity';

const dimensions = { x: 4, y: 4, z: 4 } as const;

function applyNames(
  state: ReturnType<typeof createSolvedPuzzle>,
  names: readonly FourByFourMoveName[],
) {
  return names.reduce(
    (current, name) => applyMove(current, fourByFourAction(name).move),
    state,
  );
}

describe('4×4 parity correction phase', () => {
  it('uses center- and pairing-preserving pure OLL and PLL parity toggles', () => {
    const solved = createSolvedPuzzle(dimensions);
    const ollState = applyNames(solved, OLL_PARITY_TOGGLE);
    const pllState = applyNames(solved, PLL_PARITY_TOGGLE);

    expect(analyzeFourByFour(ollState).reductionReady).toBe(true);
    expect(classifyReducedParity(extractFourByFourCoordinates(ollState)).kind).toBe('oll');
    expect(() => cubeFromFaces(parseFaceletString(toReducedFaceletString(ollState))))
      .toThrow(EdgeFlipError);

    expect(analyzeFourByFour(pllState).reductionReady).toBe(true);
    expect(classifyReducedParity(extractFourByFourCoordinates(pllState)).kind).toBe('pll');
    expect(() => cubeFromFaces(parseFaceletString(toReducedFaceletString(pllState))))
      .toThrow(ParityError);
  });

  it('corrects OLL, PLL, and combined parity through exact coordinate replay', () => {
    const solved = createSolvedPuzzle(dimensions);
    const cases: readonly (readonly FourByFourMoveName[])[] = [
      OLL_PARITY_TOGGLE,
      PLL_PARITY_TOGGLE,
      [...OLL_PARITY_TOGGLE, ...PLL_PARITY_TOGGLE],
    ];

    for (const setup of cases) {
      const state = applyNames(solved, setup);
      const initial = extractFourByFourCoordinates(state);
      const solution = correctReducedParity(initial);
      const replayed = applyNames(state, solution.moves);
      const transformed = solution.moves.reduce(
        (coordinates, name) => applyFourByFourTransform(coordinates, fourByFourTransform(name)),
        initial,
      );

      expect(solution.initialParity.parityFree).toBe(false);
      expect(solution.finalParity.parityFree).toBe(true);
      expect(transformed).toEqual(extractFourByFourCoordinates(replayed));
      expect(analyzeFourByFour(replayed).reductionReady).toBe(true);
      expect(classifyReducedParity(extractFourByFourCoordinates(replayed)).parityFree).toBe(true);
      expect(() => cubeFromFaces(parseFaceletString(toReducedFaceletString(replayed))))
        .not.toThrow();
    }
  });

  it('returns no moves for an already parity-free reduced state', () => {
    const solution = correctReducedParity(extractFourByFourCoordinates(
      createSolvedPuzzle(dimensions),
    ));
    expect(solution.moves).toEqual([]);
    expect(solution.initialParity.parityFree).toBe(true);
    expect(solution.finalParity).toEqual(solution.initialParity);
    expect(solution.ollCorrectionApplied).toBe(false);
    expect(solution.pllCorrectionApplied).toBe(false);
  });
});
