import type { Face } from '../../core/types';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import { FIVE_BY_FIVE_TRANSFORMS } from './fiveByFiveCoordinates';
import { X_CENTER_COLOR_GOAL_MASKS } from './xCenterSeparationPhase';
import { applyXCenterPairMove, prepareXCenterPairPhase } from './xCenterPairPhase';

const EXPECTED_FRAMES = 24;
const GOAL = [0, 1, 2, 3, 4, 5] as const;

interface FixedCenterFrameTables {
  readonly distance: ReadonlyMap<string, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface FixedCenterFrameSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: FixedCenterFrameTables | undefined;

function permutationKey(permutation: readonly number[]): string {
  return permutation.join(',');
}

function applyPermutation(
  state: readonly number[],
  sourceByDestination: readonly number[],
): number[] {
  return sourceByDestination.map((source) => state[source]);
}

function preservesSolvedXCenters(moveIndex: number): boolean {
  return (Object.keys(X_CENTER_COLOR_GOAL_MASKS) as Face[]).every((face) => (
    applyXCenterPairMove(X_CENTER_COLOR_GOAL_MASKS[face], moveIndex)
      === X_CENTER_COLOR_GOAL_MASKS[face]
  ));
}

export function prepareFixedCenterFramePhase(): FixedCenterFrameTables {
  if (tables) return tables;
  prepareXCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FIVE_BY_FIVE_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesSolvedXCenters);
  const goalKey = permutationKey(GOAL);
  const distance = new Map<string, number>([[goalKey, 0]]);
  const queue: number[][] = [[...GOAL]];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const frame = queue[head];
    const nextDepth = distance.get(permutationKey(frame))! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyPermutation(frame, FIVE_BY_FIVE_TRANSFORMS[moveIndex].fixedCenters);
      const key = permutationKey(next);
      if (distance.has(key)) continue;
      distance.set(key, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_FRAMES) {
    throw new Error(
      `Fixed-center frame table reached ${distance.size} of ${EXPECTED_FRAMES} cube orientations.`,
    );
  }
  tables = {
    distance,
    allowedMoveIndices,
    preparationMs: performance.now() - startedAt,
    maxDepth,
  };
  return tables;
}

export function solveFixedCenterFrame(
  coordinates: FiveByFiveCoordinates,
): FixedCenterFrameSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareFixedCenterFramePhase();
  let frame = [...coordinates.fixedCenters];
  let remaining = activeTables.distance.get(permutationKey(frame));
  if (remaining === undefined) throw new Error('Fixed-center permutation is not a legal cube frame.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const next = applyPermutation(frame, FIVE_BY_FIVE_TRANSFORMS[moveIndex].fixedCenters);
      if (activeTables.distance.get(permutationKey(next)) !== remaining - 1) continue;
      moves.push(FIVE_BY_FIVE_TRANSFORMS[moveIndex].name);
      frame = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`Fixed-center frame reconstruction stalled at ${frame.join(',')}.`);
  }

  return {
    moves,
    searchMs: performance.now() - startedAt,
    preparationMs: preparedBefore ? 0 : activeTables.preparationMs,
    visitedStates: activeTables.distance.size,
    maxTableDepth: activeTables.maxDepth,
    initialDistance,
  };
}

export function isFixedCenterFrameSolved(coordinates: FiveByFiveCoordinates): boolean {
  return coordinates.fixedCenters.every((identity, slot) => identity === slot);
}
