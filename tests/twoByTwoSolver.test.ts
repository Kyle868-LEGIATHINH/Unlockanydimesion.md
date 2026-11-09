import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { applyMoves } from '../src/puzzle/moves/moveEngine';
import { formatAlgorithm, parseAlgorithm } from '../src/puzzle/moves/notation';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import {
  composeCornerState,
  extractCornerState,
  normalizeReferenceCorner,
} from '../src/puzzle/solver/two-by-two/cornerState';
import {
  TWO_BY_TWO_MOVE_TRANSFORMS,
  TWO_BY_TWO_MOVES,
  TWO_BY_TWO_STATE_COUNT,
  decodeOrientation,
  decodePermutation,
  encodeOrientation,
  encodePermutation,
  prepareTwoByTwoSearch,
  rankPermutation,
  solveNormalizedCorners,
  unrankPermutation,
} from '../src/puzzle/solver/two-by-two/twoByTwoSearch';
import { verifySolution } from '../src/puzzle/validation/verifySolution';

const dimensions = { x: 2, y: 2, z: 2 };

function solverNotation(move: (typeof TWO_BY_TWO_MOVES)[number]): string {
  if (move.endsWith('_PRIME')) return `${move[0]}'`;
  return move;
}

function deterministicRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('2×2 corner representation', () => {
  it('extracts solved permutation and orientation', () => {
    expect(extractCornerState(createSolvedPuzzle(dimensions))).toEqual({
      permutation: [0, 1, 2, 3, 4, 5, 6, 7],
      orientation: [0, 0, 0, 0, 0, 0, 0, 0],
    });
  });

  it('composes every search move exactly like the NEXUS move engine', () => {
    const initial = createSolvedPuzzle(dimensions);
    const setup = parseAlgorithm("R U F2 U' R2", dimensions);
    const state = applyMoves(initial, setup);
    const corners = extractCornerState(state);

    TWO_BY_TWO_MOVES.forEach((solverMove, moveIndex) => {
      const expected = extractCornerState(applyMoves(
        state,
        parseAlgorithm(solverNotation(solverMove), dimensions),
      ));
      expect(composeCornerState(corners, TWO_BY_TWO_MOVE_TRANSFORMS[moveIndex]))
        .toEqual(expected);
    });
  });

  it('normalizes the DBL reference corner with legal whole-puzzle moves', () => {
    const initial = createSolvedPuzzle(dimensions);
    const scramble = parseAlgorithm("L D B R U' F2 L'", dimensions);
    const state = applyMoves(initial, scramble);
    const normalized = normalizeReferenceCorner(state);
    expect(normalized.corners.permutation[6]).toBe(6);
    expect(normalized.corners.orientation[6]).toBe(0);
    expect(applyMoves(state, normalized.prefix)).toEqual(normalized.state);
  });

  it('round-trips all reduced permutation and sampled orientation coordinates', () => {
    for (let coordinate = 0; coordinate < 5040; coordinate += 1) {
      const permutation = unrankPermutation(coordinate);
      expect(rankPermutation(permutation)).toBe(coordinate);
      const full = decodePermutation(coordinate);
      expect(encodePermutation({ permutation: full, orientation: Array(8).fill(0) }))
        .toBe(coordinate);
    }
    for (let coordinate = 0; coordinate < 729; coordinate += 7) {
      const orientation = decodeOrientation(coordinate);
      expect(encodeOrientation({
        permutation: [0, 1, 2, 3, 4, 5, 6, 7],
        orientation,
      })).toBe(coordinate);
      expect(orientation.reduce((sum, value) => sum + value, 0) % 3).toBe(0);
    }
  });
});

describe('2×2 exact solver', () => {
  it('builds a complete reverse-distance table', () => {
    const tables = prepareTwoByTwoSearch();
    expect(tables.distance).toHaveLength(TWO_BY_TWO_STATE_COUNT);
    expect(tables.distance.includes(-1)).toBe(false);
    expect(tables.maxDepth).toBeGreaterThanOrEqual(9);
    expect(tables.maxDepth).toBeLessThanOrEqual(14);
  }, 60_000);

  it('solves and independently verifies 100 deterministic scrambles', () => {
    const solved = createSolvedPuzzle(dimensions);
    for (let seed = 1; seed <= 100; seed += 1) {
      const scramble = generateScramble(dimensions, {
        length: 20,
        random: deterministicRandom(seed),
      });
      const scrambled = applyMoves(solved, scramble);
      const normalized = normalizeReferenceCorner(scrambled);
      const result = solveNormalizedCorners(normalized.corners);
      const searchMoves = parseAlgorithm(
        result.moves.map(solverNotation).join(' '),
        dimensions,
      );
      const solution = [...normalized.prefix, ...searchMoves];
      const verification = verifySolution(scrambled, solution);
      expect(
        verification.valid,
        `Seed ${seed}; scramble ${formatAlgorithm(scramble, dimensions)}; ${verification.failure}`,
      ).toBe(true);
    }
  }, 60_000);
});
