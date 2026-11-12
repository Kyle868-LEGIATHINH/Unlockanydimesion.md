import type { FourByFourCoordinates } from './fourByFourCoordinates';
import { FOUR_BY_FOUR_TRANSFORMS } from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import { applyCenterPairMove, prepareCenterPairPhase } from './centerPairPhase';
import {
  CENTER_COLOR_GOAL_MASKS,
  areUdCentersSeparated,
  centerColorMask,
} from './centerSeparationPhase';
import { isFbCenterPairGrouped } from './sideCenterPairPhase';

const EXPECTED_STATES = 70;
const FB_GOAL_MASK = CENTER_COLOR_GOAL_MASKS.F | CENTER_COLOR_GOAL_MASKS.B;

interface SideCenterSeparationTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface SideCenterSeparationSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: SideCenterSeparationTables | undefined;

function preservesPreviousCenters(moveIndex: number): boolean {
  return applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.U
    && applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.D
    && applyCenterPairMove(FB_GOAL_MASK, moveIndex) === FB_GOAL_MASK;
}

function currentFMask(coordinates: FourByFourCoordinates): number {
  if (!areUdCentersSeparated(coordinates) || !isFbCenterPairGrouped(coordinates)) {
    throw new Error('F/B color separation requires solved U/D and grouped F/B centers.');
  }
  const mask = centerColorMask(coordinates.centers, 'F');
  if ((mask & ~FB_GOAL_MASK) !== 0) throw new Error('An F center lies outside F/B slots.');
  return mask;
}

export function prepareSideCenterSeparationPhase(): SideCenterSeparationTables {
  if (tables) return tables;
  prepareCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FOUR_BY_FOUR_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesPreviousCenters);
  const distance = new Map<number, number>([[CENTER_COLOR_GOAL_MASKS.F, 0]]);
  const queue: number[] = [CENTER_COLOR_GOAL_MASKS.F];
  let maxDepth = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyCenterPairMove(mask, moveIndex);
      if ((next & ~FB_GOAL_MASK) !== 0) {
        throw new Error('F/B separation move escaped the F/B pair invariant.');
      }
      if (distance.has(next)) continue;
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }
  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `F/B separation reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} preserving moves.`,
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

export function solveFbCenterSeparation(
  coordinates: FourByFourCoordinates,
): SideCenterSeparationSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareSideCenterSeparationPhase();
  let mask = currentFMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('Grouped F/B center colors are unreachable.');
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
    if (!advanced) throw new Error(`F/B center separation stalled at mask ${mask}.`);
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

export function areFbCentersSeparated(coordinates: FourByFourCoordinates): boolean {
  return isFbCenterPairGrouped(coordinates)
    && currentFMask(coordinates) === CENTER_COLOR_GOAL_MASKS.F;
}
