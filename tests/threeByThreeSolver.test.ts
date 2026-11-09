import {
  Efforts,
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
import { applyMoves } from '../src/puzzle/moves/moveEngine';
import { parseAlgorithm } from '../src/puzzle/moves/notation';
import { toFaceletString } from '../src/puzzle/solver/three-by-three/facelets';
import { verifySolution } from '../src/puzzle/validation/verifySolution';

const faceOrder: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

function referenceFacelets(moves: readonly SolverMove[]): string {
  const faces = facesFromCube(cubeFromMoves(moves));
  return faceOrder.map((face) => faces[face].join('')).join('');
}

describe('3×3 solver integration', () => {
  it('serializes every standard move exactly like the independent cubie solver', () => {
    const allMoves = Object.values(Moves);
    for (const solverMove of allMoves) {
      const notation = formatSolverAlgorithm([solverMove]);
      const initial = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
      const nexusState = applyMoves(initial, parseAlgorithm(notation, initial.dimensions));
      expect(toFaceletString(nexusState), notation).toBe(referenceFacelets([solverMove]));
    }
  });

  it('accepts NEXUS facelets as a legal cubie state', () => {
    const initial = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const state = applyMoves(initial, parseAlgorithm("R U R' U' F2 D L2 B'", initial.dimensions));
    expect(() => cubeFromFaces(parseFaceletString(toFaceletString(state)))).not.toThrow();
  });

  it('solves and independently verifies a non-trivial scramble', () => {
    prepare();
    const initial = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const scramble = parseAlgorithm("R U2 F' L2 D B2 R' F U' L D2 B'", initial.dimensions);
    const state = applyMoves(initial, scramble);
    const cube = cubeFromFaces(parseFaceletString(toFaceletString(state)));
    const solverMoves = solve(cube, { effort: Efforts.fast });
    const solution = parseAlgorithm(formatSolverAlgorithm(solverMoves), state.dimensions);
    const verification = verifySolution(state, solution);
    expect(verification.valid, verification.failure).toBe(true);
    expect(solution.length).toBeGreaterThan(0);
  });
});
