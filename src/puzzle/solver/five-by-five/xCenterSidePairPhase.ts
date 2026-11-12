import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import { FIVE_BY_FIVE_TRANSFORMS } from './fiveByFiveCoordinates';
import { applyXCenterPairMove, prepareXCenterPairPhase } from './xCenterPairPhase';
import {
  X_CENTER_COLOR_GOAL_MASKS,
  areUdXCentersSeparated,
  xCenterColorMask,
} from './xCenterSeparationPhase';

const EXPECTED_STATES = 12_870; // C(16, 8)
const UD_SOLVED_MASK = X_CENTER_COLOR_GOAL_MASKS.U | X_CENTER_COLOR_GOAL_MASKS.D;
const FB_GOAL_MASK = X_CENTER_COLOR_GOAL_MASKS.F | X_CENTER_COLOR_GOAL_MASKS.B;

interface XCenterSidePairTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface XCenterSidePairSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: XCenterSidePairTables | undefined;

function preservesSolvedUd(moveIndex: number): boolean {
  return applyXCenterPairMove(X_CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === X_CENTER_COLOR_GOAL_MASKS.U
    && applyXCenterPairMove(X_CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === X_CENTER_COLOR_GOAL_MASKS.D;
}

function currentFbMask(coordinates: FiveByFiveCoordinates): number {
  if (!areUdXCentersSeparated(coordinates)) {
    throw new Error('F/B x-center grouping requires solved U and D x-center faces first.');
  }
  const mask = xCenterColorMask(coordinates.xCenters, 'F')
    | xCenterColorMask(coordinates.xCenters, 'B');
  if ((mask & UD_SOLVED_MASK) !== 0) {
    throw new Error('An F/B x-center lies in a solved U/D slot.');
  }
  return mask >>> 0;
}

export function prepareXCenterSidePairPhase(): XCenterSidePairTables {
  if (tables) return tables;
  prepareXCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FIVE_BY_FIVE_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesSolvedUd);
  const distance = new Map<number, number>([[FB_GOAL_MASK, 0]]);
  const queue: number[] = [FB_GOAL_MASK];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyXCenterPairMove(mask, moveIndex);
      if ((next & UD_SOLVED_MASK) !== 0) {
        throw new Error('An x-center side-pair move entered a solved U/D slot.');
      }
      if (distance.has(next)) continue;
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `F/B x-center pair table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} U/D-preserving moves.`,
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

export function solveFbXCenterPair(
  coordinates: FiveByFiveCoordinates,
): XCenterSidePairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareXCenterSidePairPhase();
  let mask = currentFbMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('F/B x-center pair coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const next = applyXCenterPairMove(mask, moveIndex);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(FIVE_BY_FIVE_TRANSFORMS[moveIndex].name);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`F/B x-center pair reconstruction stalled at mask ${mask}.`);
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

export function isFbXCenterPairGrouped(coordinates: FiveByFiveCoordinates): boolean {
  return areUdXCentersSeparated(coordinates) && currentFbMask(coordinates) === FB_GOAL_MASK;
}
