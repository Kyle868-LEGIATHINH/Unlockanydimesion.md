import { describe, expect, it } from 'vitest';
import { analyzeUniformCubePieces } from '../src/puzzle/core/pieceClassification';
import { createSolvedPuzzle, isSolved, puzzleStateKey } from '../src/puzzle/core/state';
import type { PuzzleDimensions } from '../src/puzzle/core/types';
import { applyMoves, inverseMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('universal cube engine', () => {
  it.each([2, 3, 4, 5, 6, 7])('classifies every visible piece on %d×%d×%d', (size) => {
    const state = createSolvedPuzzle({ x: size, y: size, z: size });
    const analysis = analyzeUniformCubePieces(state);
    expect(analysis.valid, analysis.issues.join(' ')).toBe(true);
    expect(analysis.counts).toEqual({
      corner: 8,
      edge: 12 * (size - 2),
      center: 6 * (size - 2) ** 2,
      unsupported: 0,
    });
  });

  it.each([4, 5, 6, 7])('round-trips a full inner/wide scramble on size %d', (size) => {
    const dimensions = { x: size, y: size, z: size };
    const solved = createSolvedPuzzle(dimensions);
    const moves = generateScramble(dimensions, {
      length: 80,
      random: deterministicRandom(size),
    });
    const scrambled = applyMoves(solved, moves);
    expect(validatePuzzleState(scrambled).valid).toBe(true);
    expect(isSolved(scrambled)).toBe(false);
    const restored = applyMoves(scrambled, inverseMoves(moves));
    expect(puzzleStateKey(restored)).toBe(puzzleStateKey(solved));
  });

  it.each([
    { x: 2, y: 3, z: 2 },
    { x: 2, y: 3, z: 4 },
    { x: 3, y: 4, z: 5 },
    { x: 4, y: 8, z: 19 },
    { x: 9, y: 1, z: 10 },
  ] satisfies PuzzleDimensions[])('round-trips legal moves on cuboid $x×$y×$z', (dimensions) => {
    const solved = createSolvedPuzzle(dimensions);
    const moves = generateScramble(dimensions, {
      length: 60,
      random: deterministicRandom(dimensions.x * 100 + dimensions.y * 10 + dimensions.z),
    });
    const scrambled = applyMoves(solved, moves);
    expect(validatePuzzleState(scrambled).valid).toBe(true);
    const restored = applyMoves(scrambled, inverseMoves(moves));
    expect(puzzleStateKey(restored)).toBe(puzzleStateKey(solved));
  });
});
