import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle, puzzleStateKey } from '../src/puzzle/core/state';
import {
  formatAlgorithm,
  formatMove,
  parseAlgorithm,
  parseAndValidateAlgorithm,
} from '../src/puzzle/moves/notation';

describe('move notation', () => {
  const dimensions = { x: 3, y: 3, z: 3 };

  it('round-trips all standard face turns', () => {
    const algorithm = "U U' U2 R R' R2 F F' F2 D D' D2 L L' L2 B B' B2";
    expect(formatAlgorithm(parseAlgorithm(algorithm, dimensions), dimensions)).toBe(algorithm);
  });

  it('supports explicit layer notation for slices and wide selections', () => {
    const moves = parseAlgorithm("X[1] Y[0,1]' Z[2]2", dimensions);
    expect(moves).toEqual([
      { axis: 'x', layers: [1], quarterTurns: 1 },
      { axis: 'y', layers: [0, 1], quarterTurns: -1 },
      { axis: 'z', layers: [2], quarterTurns: 2 },
    ]);
    expect(moves.map((move) => formatMove(move, dimensions))).toEqual([
      'X[1]',
      "Dw'",
      'F2',
    ]);
  });

  it('reports the exact invalid token', () => {
    expect(() => parseAlgorithm('R U Q3 F', dimensions)).toThrow(/Q3.*token 3/);
  });

  it('supports 3×3 wide moves, cube rotations, and middle slices', () => {
    const state = createSolvedPuzzle(dimensions);
    const validated = parseAndValidateAlgorithm("Rw Uw' Fw2 x y' z2 M E' S2", state);
    expect(validated.moves).toHaveLength(9);
    expect(validated.normalized).toBe("Rw Uw' Fw2 x y' z2 X[1] Y[1]' Z[1]2");
    expect(validated.moves[3]).toEqual({ axis: 'x', layers: [0, 1, 2], quarterTurns: -1 });
  });

  it('supports 4×4 outer, wide, rotation, and explicit inner moves', () => {
    const state = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    const validated = parseAndValidateAlgorithm(
      "R U' F2 Rw Uw' Lw2 x' y2 Z[1] X[2]'",
      state,
    );
    expect(validated.moves).toHaveLength(10);
    expect(validated.normalized).toBe("R U' F2 Rw Uw' Lw2 x' y2 Z[1] X[2]'");
  });

  it('rejects invalid width, ambiguous even slices, and illegal cuboid turns', () => {
    const four = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    expect(() => parseAndValidateAlgorithm('R  5Rw', four))
      .toThrow(/5Rw.*token 2, character 4.*2…4/);
    expect(() => parseAndValidateAlgorithm('M', four)).toThrow(/unambiguous middle layer/);

    const cuboid = createSolvedPuzzle({ x: 2, y: 3, z: 4 });
    expect(() => parseAndValidateAlgorithm('Rw', cuboid))
      .toThrow(/equal perpendicular cross-section/);
  });

  it('validates without modifying the current state', () => {
    const state = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    const before = puzzleStateKey(state);
    const validated = parseAndValidateAlgorithm("Rw U2 X[1]' z", state);
    expect(validated.moves).toHaveLength(4);
    expect(puzzleStateKey(state)).toBe(before);
    expect(state.revision).toBe(0);
  });
});
