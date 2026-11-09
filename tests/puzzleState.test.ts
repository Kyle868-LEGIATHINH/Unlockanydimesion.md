import { describe, expect, it } from 'vitest';
import { IDENTITY_ORIENTATION, rotationOrientation } from '../src/puzzle/core/orientation';
import {
  createSolvedPuzzle,
  isSolved,
  puzzleStateKey,
  surfaceCubieCount,
} from '../src/puzzle/core/state';
import { applyMove, applyMoves, inverseMoves } from '../src/puzzle/moves/moveEngine';
import { faceMove, parseAlgorithm } from '../src/puzzle/moves/notation';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

describe('puzzle state', () => {
  it('creates complete, valid surface geometry for cube and cuboid dimensions', () => {
    for (const dimensions of [
      { x: 3, y: 3, z: 3 },
      { x: 2, y: 3, z: 12 },
      { x: 9, y: 1, z: 10 },
    ]) {
      const state = createSolvedPuzzle(dimensions);
      expect(state.cubies).toHaveLength(surfaceCubieCount(dimensions));
      expect(validatePuzzleState(state)).toEqual({ valid: true, issues: [] });
      expect(isSolved(state)).toBe(true);
    }
  });

  it('keeps orientations discrete over four quarter-turns', () => {
    expect(rotationOrientation('z', 1)).not.toEqual(IDENTITY_ORIENTATION);
    const initial = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const move = faceMove('R', '', initial.dimensions);
    const result = applyMoves(initial, [move, move, move, move]);
    expect(puzzleStateKey(result)).toBe(puzzleStateKey(initial));
    expect(isSolved(result)).toBe(true);
  });

  it('round-trips arbitrary legal move sequences through their inverse', () => {
    const initial = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const moves = parseAlgorithm("R U R' U' F2 D L2 B'", initial.dimensions);
    const scrambled = applyMoves(initial, moves);
    expect(isSolved(scrambled)).toBe(false);
    const restored = applyMoves(scrambled, inverseMoves(moves));
    expect(puzzleStateKey(restored)).toBe(puzzleStateKey(initial));
  });

  it('generates deterministic legal scrambles when supplied a deterministic source', () => {
    const dimensions = { x: 3, y: 3, z: 3 };
    let value = 0;
    const moves = generateScramble(dimensions, {
      length: 40,
      random: () => {
        value = (value + 0.271828) % 1;
        return value;
      },
    });
    expect(moves).toHaveLength(40);
    moves.forEach((move, index) => {
      if (index > 0) expect(move.axis).not.toBe(moves[index - 1].axis);
    });
    expect(() => applyMoves(createSolvedPuzzle(dimensions), moves)).not.toThrow();
  });

  it('includes inner and wide layers for larger cubes', () => {
    const dimensions = { x: 4, y: 4, z: 4 };
    let value = 0;
    const moves = generateScramble(dimensions, {
      length: 120,
      random: () => {
        value = (value + 0.381966) % 1;
        return value;
      },
    });
    expect(moves.some((move) => move.layers.some((layer) => layer > 0 && layer < 3)))
      .toBe(true);
    expect(moves.some((move) => move.layers.length > 1)).toBe(true);
    expect(() => applyMoves(createSolvedPuzzle(dimensions), moves)).not.toThrow();
  });

  it('supports exact half-turns but rejects shape-changing cuboid quarter-turns', () => {
    const cuboid = createSolvedPuzzle({ x: 2, y: 3, z: 4 });
    expect(() => applyMove(cuboid, { axis: 'x', layers: [1], quarterTurns: 1 }))
      .toThrow(/equal perpendicular cross-section/);

    const halfTurned = applyMove(cuboid, { axis: 'x', layers: [1], quarterTurns: 2 });
    expect(validatePuzzleState(halfTurned).valid).toBe(true);
    const restored = applyMove(halfTurned, { axis: 'x', layers: [1], quarterTurns: 2 });
    expect(puzzleStateKey(restored)).toBe(puzzleStateKey(cuboid));
  });
});
