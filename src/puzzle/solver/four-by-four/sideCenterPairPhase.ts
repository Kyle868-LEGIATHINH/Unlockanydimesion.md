import type { FourByFourCoordinates } from './fourByFourCoordinates';
import { FOUR_BY_FOUR_TRANSFORMS } from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import { applyCenterPairMove, prepareCenterPairPhase } from './centerPairPhase';
import {
  CENTER_COLOR_GOAL_MASKS,
  areUdCentersSeparated,
  centerColorMask,
} from './centerSeparationPhase';

const EXPECTED_STATES = 12_870; // C(16, 8)
const UD_SOLVED_MASK = CENTER_COLOR_GOAL_MASKS.U | CENTER_COLOR_GOAL_MASKS.D;
const FB_GOAL_MASK = CENTER_COLOR_GOAL_MASKS.F | CENTER_COLOR_GOAL_MASKS.B;

interface SideCenterPairTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface SideCenterPairSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: SideCenterPairTables | undefined;

function preservesSolvedUd(moveIndex: number): boolean {
  return applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.U
    && applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.D;
}

function currentFbMask(coordinates: FourByFourCoordinates): number {
  if (!areUdCentersSeparated(coordinates)) {
    throw new Error('F/B center grouping requires solved U and D center faces first.');
  }
  const mask = centerColorMask(coordinates.centers, 'F')
    | centerColorMask(coordinates.centers, 'B');
  if ((mask & UD_SOLVED_MASK) !== 0) {
    throw new Error('An F/B center lies in a solved U/D slot.');
  }
  return mask >>> 0;
}

export function prepareSideCenterPairPhase(): SideCenterPairTables {
  if (tables) return tables;
  prepareCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FOUR_BY_FOUR_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesSolvedUd);
  const distance = new Map<number, number>([[FB_GOAL_MASK, 0]]);
  const queue: number[] = [FB_GOAL_MASK];
  let maxDepth = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyCenterPairMove(mask, moveIndex);
      if ((next & UD_SOLVED_MASK) !== 0) {
        throw new Error('A side-center move entered a solved U/D slot.');
      }
      if (distance.has(next)) continue;
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }
  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `F/B pair table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} U/D-preserving moves.`,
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

export function solveFbCenterPair(
  coordinates: FourByFourCoordinates,
): SideCenterPairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareSideCenterPairPhase();
  let mask = currentFbMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('F/B center-pair coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: FourByFourMoveName[] = [];
  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const next = applyCenterPairMove(mask, moveIndex);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(FOUR_BY_FOUR_TRANSFORMS[moveIndex].name);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`F/B center-pair reconstruction stalled at mask ${mask}.`);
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

export function isFbCenterPairGrouped(coordinates: FourByFourCoordinates): boolean {
  return areUdCentersSeparated(coordinates) && currentFbMask(coordinates) === FB_GOAL_MASK;
}
