import type { Face } from '../../core/types';
import { createSolvedPuzzle } from '../../core/state';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import {
  extractFiveByFiveCoordinates,
  fiveByFiveCenterColor,
} from './fiveByFiveCoordinates';
import {
  UD_T_CENTER_GOAL_MASK,
  applyTCenterPairSearchMove,
  isUdTCenterPairGrouped,
  prepareTCenterPairPhase,
} from './tCenterPairPhase';

const EXPECTED_STATES = 70; // C(8, 4)

interface TCenterSeparationTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface TCenterSeparationSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: TCenterSeparationTables | undefined;

const T_CENTER_COLORS = Array.from({ length: 24 }, (_unused, identity) => (
  fiveByFiveCenterColor('t', identity)
));

export function tCenterColorMask(
  tCenters: readonly number[],
  color: Face,
): number {
  let mask = 0;
  let count = 0;
  tCenters.forEach((identity, slot) => {
    if (T_CENTER_COLORS[identity] !== color) return;
    mask |= 1 << slot;
    count += 1;
  });
  if (count !== 4) throw new Error(`T-center color ${color} occurs ${count} times instead of 4.`);
  return mask >>> 0;
}

const SOLVED_COORDINATES = extractFiveByFiveCoordinates(
  createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
);

export const T_CENTER_COLOR_GOAL_MASKS: Readonly<Record<Face, number>> = {
  U: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'U'),
  R: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'R'),
  F: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'F'),
  D: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'D'),
  L: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'L'),
  B: tCenterColorMask(SOLVED_COORDINATES.tCenters, 'B'),
};

function currentUMask(coordinates: FiveByFiveCoordinates): number {
  if (!isUdTCenterPairGrouped(coordinates)) {
    throw new Error('U/D T-center colors cannot be separated before the pair is grouped.');
  }
  const mask = tCenterColorMask(coordinates.tCenters, 'U');
  if ((mask & ~UD_T_CENTER_GOAL_MASK) !== 0) {
    throw new Error('A U T-center lies outside the grouped U/D T-center slots.');
  }
  return mask;
}

export function prepareTCenterSeparationPhase(): TCenterSeparationTables {
  if (tables) return tables;
  const pairTables = prepareTCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = pairTables.searchMoves
    .map((_move, index) => index)
    .filter((index) => (
      applyTCenterPairSearchMove(UD_T_CENTER_GOAL_MASK, index)
        === UD_T_CENTER_GOAL_MASK
    ));
  const goal = T_CENTER_COLOR_GOAL_MASKS.U;
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyTCenterPairSearchMove(mask, moveIndex);
      if (distance.has(next)) continue;
      if ((next & ~UD_T_CENTER_GOAL_MASK) !== 0) {
        throw new Error('T-center separation macro escaped the U/D pair invariant.');
      }
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `U/D T-center separation reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} invariant-preserving moves/macros.`,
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

export function solveUdTCenterSeparation(
  coordinates: FiveByFiveCoordinates,
): TCenterSeparationSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareTCenterSeparationPhase();
  const pairTables = prepareTCenterPairPhase();
  let mask = currentUMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('Grouped U/D T-center colors are unreachable.');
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
    if (!advanced) throw new Error(`U/D T-center separation stalled at mask ${mask}.`);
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

export function areUdTCentersSeparated(coordinates: FiveByFiveCoordinates): boolean {
  return isUdTCenterPairGrouped(coordinates)
    && currentUMask(coordinates) === T_CENTER_COLOR_GOAL_MASKS.U;
}
