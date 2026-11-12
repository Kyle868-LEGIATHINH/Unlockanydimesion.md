import type { Face } from '../../core/types';
import { createSolvedPuzzle } from '../../core/state';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_TRANSFORMS,
  extractFiveByFiveCoordinates,
  fiveByFiveCenterColor,
} from './fiveByFiveCoordinates';
import {
  UD_X_CENTER_GOAL_MASK,
  applyXCenterPairMove,
  isUdXCenterPairGrouped,
  prepareXCenterPairPhase,
} from './xCenterPairPhase';

const EXPECTED_STATES = 70; // C(8, 4)

interface XCenterSeparationTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface XCenterSeparationSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: XCenterSeparationTables | undefined;

const X_CENTER_COLORS = Array.from({ length: 24 }, (_unused, identity) => (
  fiveByFiveCenterColor('x', identity)
));

export function xCenterColorMask(
  xCenters: readonly number[],
  color: Face,
): number {
  let mask = 0;
  let count = 0;
  xCenters.forEach((identity, slot) => {
    if (X_CENTER_COLORS[identity] !== color) return;
    mask |= 1 << slot;
    count += 1;
  });
  if (count !== 4) throw new Error(`X-center color ${color} occurs ${count} times instead of 4.`);
  return mask >>> 0;
}

const SOLVED_COORDINATES = extractFiveByFiveCoordinates(
  createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
);

export const X_CENTER_COLOR_GOAL_MASKS: Readonly<Record<Face, number>> = {
  U: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'U'),
  R: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'R'),
  F: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'F'),
  D: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'D'),
  L: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'L'),
  B: xCenterColorMask(SOLVED_COORDINATES.xCenters, 'B'),
};

function currentUMask(coordinates: FiveByFiveCoordinates): number {
  if (!isUdXCenterPairGrouped(coordinates)) {
    throw new Error('U/D x-center colors cannot be separated before the opposite pair is grouped.');
  }
  const mask = xCenterColorMask(coordinates.xCenters, 'U');
  if ((mask & ~UD_X_CENTER_GOAL_MASK) !== 0) {
    throw new Error('A U x-center lies outside the grouped U/D x-center slots.');
  }
  return mask;
}

export function prepareXCenterSeparationPhase(): XCenterSeparationTables {
  if (tables) return tables;
  prepareXCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FIVE_BY_FIVE_TRANSFORMS
    .map((_transform, index) => index)
    .filter((index) => (
      applyXCenterPairMove(UD_X_CENTER_GOAL_MASK, index) === UD_X_CENTER_GOAL_MASK
    ));
  const goal = X_CENTER_COLOR_GOAL_MASKS.U;
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyXCenterPairMove(mask, moveIndex);
      if (distance.has(next)) continue;
      if ((next & ~UD_X_CENTER_GOAL_MASK) !== 0) {
        throw new Error('X-center separation move escaped the U/D pair invariant.');
      }
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `U/D x-center separation reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} invariant-preserving moves.`,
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

export function solveUdXCenterSeparation(
  coordinates: FiveByFiveCoordinates,
): XCenterSeparationSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareXCenterSeparationPhase();
  let mask = currentUMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('Grouped U/D x-center colors are unreachable.');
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
    if (!advanced) throw new Error(`U/D x-center separation stalled at mask ${mask}.`);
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

export function areUdXCentersSeparated(coordinates: FiveByFiveCoordinates): boolean {
  return isUdXCenterPairGrouped(coordinates)
    && currentUMask(coordinates) === X_CENTER_COLOR_GOAL_MASKS.U;
}
