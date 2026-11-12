import type { PuzzleMove } from '../core/types';

export interface MoveHistory {
  readonly undo: readonly PuzzleMove[];
  readonly redo: readonly PuzzleMove[];
}

export interface MoveHistoryStep {
  readonly move: PuzzleMove;
  readonly history: MoveHistory;
}

export function createMoveHistory(): MoveHistory {
  return { undo: [], redo: [] };
}

export function recordMoves(
  history: MoveHistory,
  moves: readonly PuzzleMove[],
): MoveHistory {
  if (moves.length === 0) return history;
  return {
    undo: [...history.undo, ...moves],
    redo: [],
  };
}

export function undoHistory(history: MoveHistory): MoveHistoryStep | undefined {
  const move = history.undo[history.undo.length - 1];
  if (!move) return undefined;
  return {
    move,
    history: {
      undo: history.undo.slice(0, -1),
      redo: [...history.redo, move],
    },
  };
}

export function redoHistory(history: MoveHistory): MoveHistoryStep | undefined {
  const move = history.redo[history.redo.length - 1];
  if (!move) return undefined;
  return {
    move,
    history: {
      undo: [...history.undo, move],
      redo: history.redo.slice(0, -1),
    },
  };
}
