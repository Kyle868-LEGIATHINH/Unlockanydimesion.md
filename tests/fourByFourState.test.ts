import {
  Moves,
  cubeFromFaces,
  cubeFromMoves,
  facesFromCube,
  formatAlgorithm as formatSolverAlgorithm,
  parseFaceletString,
  prepare,
  solve,
} from '@turnwise/cube-solver';
import type { Face, Move as SolverMove } from '@turnwise/cube-solver';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import type { PuzzleMove } from '../src/puzzle/core/types';
import { applyMove, applyMoves, inverseMoves } from '../src/puzzle/moves/moveEngine';
import { parseAlgorithm } from '../src/puzzle/moves/notation';
import {
  analyzeFourByFour,
  toReducedFaceletString,
} from '../src/puzzle/solver/four-by-four/fourByFourState';
import { verifySolution } from '../src/puzzle/validation/verifySolution';

const dimensions = { x: 4, y: 4, z: 4 };
const faceOrder: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

function referenceFacelets(moves: readonly SolverMove[]): string {
  const faces = facesFromCube(cubeFromMoves(moves));
  return faceOrder.map((face) => faces[face].join('')).join('');
}

describe('4×4 reduction state', () => {
  it('classifies every solved piece and reports reduction readiness', () => {
    const analysis = analyzeFourByFour(createSolvedPuzzle(dimensions));
    expect(analysis.valid, analysis.issues.join(' ')).toBe(true);
    expect(analysis.centers).toHaveLength(24);
    expect(analysis.wings).toHaveLength(24);
    expect(analysis.corners).toHaveLength(8);
    expect(analysis.centersSolved).toBe(true);
    expect(analysis.pairedEdgeCount).toBe(12);
    expect(analysis.reductionReady).toBe(true);
  });

  it('maps every outer turn to the exact independent 3×3 facelet state', () => {
    const solved = createSolvedPuzzle(dimensions);
    for (const solverMove of Object.values(Moves)) {
      const notation = formatSolverAlgorithm([solverMove]);
      const state = applyMoves(solved, parseAlgorithm(notation, dimensions));
      const analysis = analyzeFourByFour(state);
      expect(analysis.reductionReady, notation).toBe(true);
      expect(toReducedFaceletString(state), notation).toBe(referenceFacelets([solverMove]));
    }
  });

  it('produces a legal reduced state after an arbitrary outer-only sequence', () => {
    const solved = createSolvedPuzzle(dimensions);
    const moves = parseAlgorithm("R U2 F' L2 D B2 R' F U' L D2 B'", dimensions);
    const state = applyMoves(solved, moves);
    expect(() => cubeFromFaces(parseFaceletString(toReducedFaceletString(state)))).not.toThrow();
  });

  it('finishes a reduction-ready state and independently verifies the 4×4 replay', () => {
    prepare();
    const solved = createSolvedPuzzle(dimensions);
    const scramble = parseAlgorithm("R U2 F' L2 D B2 R' F U' L D2 B'", dimensions);
    const state = applyMoves(solved, scramble);
    const reducedCube = cubeFromFaces(parseFaceletString(toReducedFaceletString(state)));
    const solution = parseAlgorithm(
      formatSolverAlgorithm(solve(reducedCube, { effort: 'fast' })),
      dimensions,
    );
    const verification = verifySolution(state, solution);
    expect(verification.valid, verification.failure).toBe(true);
  });

  it('tracks center and wing reduction damage caused by inner turns', () => {
    const solved = createSolvedPuzzle(dimensions);
    const state = applyMove(solved, { axis: 'x', layers: [1], quarterTurns: 1 });
    const analysis = analyzeFourByFour(state);
    expect(analysis.valid, analysis.issues.join(' ')).toBe(true);
    expect(analysis.centersSolved).toBe(false);
    expect(analysis.pairedEdgeCount).toBeLessThan(12);
    expect(analysis.reductionReady).toBe(false);
    expect(() => toReducedFaceletString(state)).toThrow(/not reduction-ready/);
  });

  it('preserves classification under all 18 inner-slice turns', () => {
    const solved = createSolvedPuzzle(dimensions);
    const moves: PuzzleMove[] = [];
    for (const axis of ['x', 'y', 'z'] as const) {
      for (const layer of [1, 2]) {
        for (const quarterTurns of [-1, 1, 2] as const) {
          moves.push({ axis, layers: [layer], quarterTurns });
        }
      }
    }
    moves.forEach((move) => {
      const analysis = analyzeFourByFour(applyMove(solved, move));
      expect(analysis.valid, `${move.axis}[${move.layers[0]}] ${move.quarterTurns}: ${analysis.issues.join(' ')}`)
        .toBe(true);
      expect(analysis.centers).toHaveLength(24);
      expect(analysis.wings).toHaveLength(24);
      expect(analysis.corners).toHaveLength(8);
    });
  });

  it('restores exact reduction state after inner/outer sequence inversion', () => {
    const solved = createSolvedPuzzle(dimensions);
    const moves: PuzzleMove[] = [
      { axis: 'x', layers: [1], quarterTurns: 1 },
      ...parseAlgorithm("U R2 F'", dimensions),
      { axis: 'z', layers: [0, 1], quarterTurns: -1 },
      { axis: 'y', layers: [2], quarterTurns: 2 },
    ];
    const restored = applyMoves(applyMoves(solved, moves), inverseMoves(moves));
    const analysis = analyzeFourByFour(restored);
    expect(analysis.valid).toBe(true);
    expect(analysis.reductionReady).toBe(true);
    expect(toReducedFaceletString(restored)).toBe(referenceFacelets([]));
  });
});
