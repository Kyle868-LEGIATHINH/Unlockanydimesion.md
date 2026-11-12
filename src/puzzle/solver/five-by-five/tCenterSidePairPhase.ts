import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import {
  applyTCenterPairSearchMove,
  prepareTCenterPairPhase,
} from './tCenterPairPhase';
import {
  T_CENTER_COLOR_GOAL_MASKS,
  areUdTCentersSeparated,
  tCenterColorMask,
} from './tCenterSeparationPhase';

const EXPECTED_STATES = 12_870; // C(16, 8)
const UD_SOLVED_MASK = T_CENTER_COLOR_GOAL_MASKS.U | T_CENTER_COLOR_GOAL_MASKS.D;
const FB_GOAL_MASK = T_CENTER_COLOR_GOAL_MASKS.F | T_CENTER_COLOR_GOAL_MASKS.B;

interface TCenterSidePairTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface TCenterSidePairSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: TCenterSidePairTables | undefined;

function preservesSolvedUd(moveIndex: number): boolean {
  return applyTCenterPairSearchMove(T_CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === T_CENTER_COLOR_GOAL_MASKS.U
    && applyTCenterPairSearchMove(T_CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === T_CENTER_COLOR_GOAL_MASKS.D;
}

function currentFbMask(coordinates: FiveByFiveCoordinates): number {
  if (!areUdTCentersSeparated(coordinates)) {
    throw new Error('F/B T-center grouping requires solved U and D T-center faces first.');
  }
  const mask = tCenterColorMask(coordinates.tCenters, 'F')
    | tCenterColorMask(coordinates.tCenters, 'B');
  if ((mask & UD_SOLVED_MASK) !== 0) {
    throw new Error('An F/B T-center lies in a solved U/D slot.');
  }
  return mask >>> 0;
}

export function prepareTCenterSidePairPhase(): TCenterSidePairTables {
  if (tables) return tables;
  const pairTables = prepareTCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = pairTables.searchMoves
    .map((_move, index) => index)
    .filter(preservesSolvedUd);
  const distance = new Map<number, number>([[FB_GOAL_MASK, 0]]);
  const queue: number[] = [FB_GOAL_MASK];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyTCenterPairSearchMove(mask, moveIndex);
      if ((next & UD_SOLVED_MASK) !== 0) {
        throw new Error('A T-center side-pair macro entered a solved U/D slot.');
      }
      if (distance.has(next)) continue;
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `F/B T-center pair table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} preserving moves/macros.`,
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

export function solveFbTCenterPair(
  coordinates: FiveByFiveCoordinates,
): TCenterSidePairSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareTCenterSidePairPhase();
  const pairTables = prepareTCenterPairPhase();
  let mask = currentFbMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('F/B T-center pair coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const next = applyTCenterPairSearchMove(mask, moveIndex);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(...pairTables.searchMoves[moveIndex].moves);
      mask = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`F/B T-center pair reconstruction stalled at mask ${mask}.`);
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

export function isFbTCenterPairGrouped(coordinates: FiveByFiveCoordinates): boolean {
  return areUdTCentersSeparated(coordinates) && currentFbMask(coordinates) === FB_GOAL_MASK;
}
