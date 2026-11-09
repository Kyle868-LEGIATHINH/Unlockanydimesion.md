import { describe, expect, it } from 'vitest';
import { formatAlgorithm, formatMove, parseAlgorithm } from '../src/puzzle/moves/notation';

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
      "Y[0,1]'",
      'F2',
    ]);
  });

  it('reports the exact invalid token', () => {
    expect(() => parseAlgorithm('R U Q3 F', dimensions)).toThrow(/Q3.*token 3/);
  });
});
