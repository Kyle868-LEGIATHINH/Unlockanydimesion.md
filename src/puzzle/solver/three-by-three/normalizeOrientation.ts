import { createSolvedPuzzle, puzzleStateKey } from '../../core/state';
import type { Axis, PuzzleMove, PuzzleState } from '../../core/types';
import { applyMove, applyMoves } from '../../moves/moveEngine';
import { toFaceletString } from './facelets';

const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'] as const;

function wholeRotation(axis: Axis, quarterTurns: -1 | 1): PuzzleMove {
  return { axis, layers: [0, 1, 2], quarterTurns };
}

function createOrientationSequences(): readonly (readonly PuzzleMove[])[] {
  const solved = createSolvedPuzzle({ x: 3, y: 3, z: 3 });
  const generators = [
    wholeRotation('x', 1),
    wholeRotation('x', -1),
    wholeRotation('y', 1),
    wholeRotation('y', -1),
    wholeRotation('z', 1),
    wholeRotation('z', -1),
  ];
  const queue: Array<{ state: PuzzleState; moves: readonly PuzzleMove[] }> = [
    { state: solved, moves: [] },
  ];
  const seen = new Set([puzzleStateKey(solved)]);
  const result: Array<readonly PuzzleMove[]> = [];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    result.push(current.moves);
    for (const move of generators) {
      const next = applyMove(current.state, move);
      const key = puzzleStateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: next, moves: [...current.moves, move] });
    }
  }
  if (result.length !== 24) {
    throw new Error(`3×3 orientation generation produced ${result.length} states instead of 24.`);
  }
  return result;
}

export const THREE_BY_THREE_ORIENTATION_MOVES = createOrientationSequences();

function hasCanonicalCenters(state: PuzzleState): boolean {
  const facelets = toFaceletString(state);
  return FACE_ORDER.every((face, index) => facelets[index * 9 + 4] === face);
}

export interface NormalizedThreeByThree {
  readonly state: PuzzleState;
  readonly prefix: readonly PuzzleMove[];
  readonly facelets: string;
}

export function normalizeThreeByThreeOrientation(state: PuzzleState): NormalizedThreeByThree {
  if (state.dimensions.x !== 3 || state.dimensions.y !== 3 || state.dimensions.z !== 3) {
    throw new Error('3×3 orientation normalization requires a 3×3×3 state.');
  }
  for (const prefix of THREE_BY_THREE_ORIENTATION_MOVES) {
    const candidate = prefix.length === 0 ? state : applyMoves(state, prefix);
    if (!hasCanonicalCenters(candidate)) continue;
    return { state: candidate, prefix, facelets: toFaceletString(candidate) };
  }
  throw new Error(
    'The six center colors do not form a legal whole-cube orientation. The state cannot be passed to the 3×3 solver.',
  );
}
