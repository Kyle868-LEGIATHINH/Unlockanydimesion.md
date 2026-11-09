import { clonePuzzleState, isSolved } from '../core/state';
import type { PuzzleMove, PuzzleState } from '../core/types';
import { applyMove } from '../moves/moveEngine';
import { formatMove } from '../moves/notation';
import { validatePuzzleState } from './validatePuzzle';

export interface SolutionVerification {
  readonly valid: boolean;
  readonly appliedMoves: number;
  readonly finalState: PuzzleState;
  readonly failure?: string;
}

export function verifySolution(
  initialState: PuzzleState,
  solution: readonly PuzzleMove[],
): SolutionVerification {
  let current = clonePuzzleState(initialState);
  for (let index = 0; index < solution.length; index += 1) {
    const move = solution[index];
    try {
      current = applyMove(current, move);
    } catch (error) {
      return {
        valid: false,
        appliedMoves: index,
        finalState: current,
        failure: `Move ${index + 1} (${formatMove(move, initialState.dimensions)}) failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  }

  const validation = validatePuzzleState(current);
  if (!validation.valid) {
    return {
      valid: false,
      appliedMoves: solution.length,
      finalState: current,
      failure: `Final state is structurally invalid: ${validation.issues[0]?.message ?? 'unknown issue'}`,
    };
  }
  if (!isSolved(current)) {
    return {
      valid: false,
      appliedMoves: solution.length,
      finalState: current,
      failure: 'All moves were legal, but the final sticker state is not solved.',
    };
  }
  return { valid: true, appliedMoves: solution.length, finalState: current };
}
