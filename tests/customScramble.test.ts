import {
  Efforts,
  cubeFromFaces,
  formatAlgorithm as formatSolverAlgorithm,
  parseFaceletString,
  prepare,
  solve,
} from '@turnwise/cube-solver';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle, puzzleStateKey } from '../src/puzzle/core/state';
import { applyMove, applyMoves, inverseMove, inverseMoves } from '../src/puzzle/moves/moveEngine';
import {
  createMoveHistory,
  recordMoves,
  redoHistory,
  undoHistory,
} from '../src/puzzle/moves/moveHistory';
import { parseAlgorithm, parseAndValidateAlgorithm } from '../src/puzzle/moves/notation';
import { toFaceletString } from '../src/puzzle/solver/three-by-three/facelets';
import { normalizeThreeByThreeOrientation } from '../src/puzzle/solver/three-by-three/normalizeOrientation';
import { normalizeReferenceCorner } from '../src/puzzle/solver/two-by-two/cornerState';
import { solveNormalizedCorners } from '../src/puzzle/solver/two-by-two/twoByTwoSearch';
import {
  analyzeFourByFour,
  toReducedFaceletString,
} from '../src/puzzle/solver/four-by-four/fourByFourState';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';
import { verifySolution } from '../src/puzzle/validation/verifySolution';

describe('custom scramble workflow', () => {
  it('solves a custom 2×2 scramble with the exact NEXUS corner solver', () => {
    const solved = createSolvedPuzzle({ x: 2, y: 2, z: 2 });
    const validated = parseAndValidateAlgorithm("R U F2 R' U2 F'", solved);
    const scrambled = applyMoves(solved, validated.moves);
    const normalized = normalizeReferenceCorner(scrambled);
    const search = solveNormalizedCorners(normalized.corners);
    const solution = [
      ...normalized.prefix,
      ...parseAlgorithm(
        search.moves.map((move) => move.endsWith('_PRIME') ? `${move[0]}'` : move).join(' '),
        solved.dimensions,
      ),
    ];
    expect(verifySolution(scrambled, solution).valid).toBe(true);
  });

  it('parses multiline 3×3 input and solves the exact generated state', () => {
    prepare();
    const solved = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const custom = "R U R' U'\nFw2 x y'\nM E2 S'";
    const validated = parseAndValidateAlgorithm(custom, solved);
    const scrambled = applyMoves(solved, validated.moves);
    expect(validatePuzzleState(scrambled).valid).toBe(true);
    expect(puzzleStateKey(scrambled)).not.toBe(puzzleStateKey(solved));

    const normalized = normalizeThreeByThreeOrientation(scrambled);
    const solverCube = cubeFromFaces(parseFaceletString(toFaceletString(normalized.state)));
    const solution = [...normalized.prefix, ...parseAlgorithm(
      formatSolverAlgorithm(solve(solverCube, { effort: Efforts.fast })),
      solved.dimensions,
    )];
    expect(verifySolution(scrambled, solution).valid).toBe(true);
  });

  it('applies 4×4 wide, outer, rotation, and explicit inner moves reversibly', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    const validated = parseAndValidateAlgorithm(
      "Rw U2 Fw'\nLw2 x' Z[1] Y[2]' B",
      solved,
    );
    const scrambled = applyMoves(solved, validated.moves);
    expect(validatePuzzleState(scrambled).valid).toBe(true);
    const restored = applyMoves(scrambled, inverseMoves(validated.moves));
    expect(puzzleStateKey(restored)).toBe(puzzleStateKey(solved));
  });

  it('passes a reduction-ready custom 4×4 scramble to the supported finisher projection', () => {
    prepare();
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    const validated = parseAndValidateAlgorithm("R U2 F' L2 D B2 R' F U'", solved);
    const scrambled = applyMoves(solved, validated.moves);
    expect(analyzeFourByFour(scrambled).reductionReady).toBe(true);
    const solverCube = cubeFromFaces(parseFaceletString(toReducedFaceletString(scrambled)));
    const solution = parseAlgorithm(
      formatSolverAlgorithm(solve(solverCube, { effort: Efforts.fast })),
      solved.dimensions,
    );
    expect(verifySolution(scrambled, solution).valid).toBe(true);
  });

  it('rejects the complete input without mutating state when any token is invalid', () => {
    const state = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const before = puzzleStateKey(state);
    expect(() => parseAndValidateAlgorithm("R U2\nBAD F'", state))
      .toThrow(/BAD.*token 3, character 6/);
    expect(puzzleStateKey(state)).toBe(before);
    expect(state.revision).toBe(0);
  });

  it('keeps whole-cube rotations distinct from single face turns', () => {
    const state = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
    const rotation = parseAndValidateAlgorithm('x', state).moves[0];
    const face = parseAndValidateAlgorithm('R', state).moves[0];
    expect(rotation.layers).toEqual([0, 1, 2]);
    expect(face.layers).toEqual([2]);
    expect(rotation).not.toEqual(face);
  });

  it('round-trips the applied state through the real undo/redo history model', () => {
    const solved = createSolvedPuzzle({ x: 4, y: 4, z: 4 });
    const validated = parseAndValidateAlgorithm("Rw U2 Fw' X[1]2 Lw D' B2", solved);
    const scrambled = applyMoves(solved, validated.moves);
    let state = scrambled;
    let history = recordMoves(createMoveHistory(), validated.moves);

    while (history.undo.length > 0) {
      const step = undoHistory(history)!;
      state = applyMove(state, inverseMove(step.move));
      history = step.history;
      expect(validatePuzzleState(state).valid).toBe(true);
    }
    expect(puzzleStateKey(state)).toBe(puzzleStateKey(solved));
    expect(history.redo).toHaveLength(validated.moves.length);

    while (history.redo.length > 0) {
      const step = redoHistory(history)!;
      state = applyMove(state, step.move);
      history = step.history;
      expect(validatePuzzleState(state).valid).toBe(true);
    }
    expect(puzzleStateKey(state)).toBe(puzzleStateKey(scrambled));
    expect(history.undo).toHaveLength(validated.moves.length);
  });
});
