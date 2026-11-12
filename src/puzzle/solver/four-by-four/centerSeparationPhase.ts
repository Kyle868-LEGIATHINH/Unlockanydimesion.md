import type { Face } from '../../core/types';
import { createSolvedPuzzle } from '../../core/state';
import type { FourByFourCoordinates } from './fourByFourCoordinates';
import {
  FOUR_BY_FOUR_TRANSFORMS,
  extractFourByFourCoordinates,
} from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import {
  UD_CENTER_GOAL_MASK,
  applyCenterPairMove,
  centerPairMask,
  isUdCenterPairGrouped,
  prepareCenterPairPhase,
} from './centerPairPhase';

const EXPECTED_STATES = 70; // C(8, 4)

interface CenterSeparationTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface CenterSeparationSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: CenterSeparationTables | undefined;

export function centerColorMask(centers: readonly Face[], color: Face): number {
  let mask = 0;
  let count = 0;
  centers.forEach((center, slot) => {
    if (center !== color) return;
    mask |= 1 << slot;
    count += 1;
  });
  if (count !== 4) throw new Error(`Center color ${color} occurs ${count} times instead of 4.`);
  return mask >>> 0;
}

const SOLVED_COORDINATES = extractFourByFourCoordinates(
  createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
);
export const CENTER_COLOR_GOAL_MASKS: Readonly<Record<Face, number>> = {
  U: centerColorMask(SOLVED_COORDINATES.centers, 'U'),
  R: centerColorMask(SOLVED_COORDINATES.centers, 'R'),
  F: centerColorMask(SOLVED_COORDINATES.centers, 'F'),
  D: centerColorMask(SOLVED_COORDINATES.centers, 'D'),
  L: centerColorMask(SOLVED_COORDINATES.centers, 'L'),
  B: centerColorMask(SOLVED_COORDINATES.centers, 'B'),
};

function currentUMask(coordinates: FourByFourCoordinates): number {
  if (!isUdCenterPairGrouped(coordinates)) {
    throw new Error('U/D center colors cannot be separated before the opposite pair is grouped.');
  }
  const mask = centerColorMask(coordinates.centers, 'U');
  if ((mask & ~UD_CENTER_GOAL_MASK) !== 0) {
    throw new Error('A U center lies outside the grouped U/D center slots.');
  }
  return mask;
}

export function prepareCenterSeparationPhase(): CenterSeparationTables {
  if (tables) return tables;
  prepareCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FOUR_BY_FOUR_TRANSFORMS
    .map((_transform, index) => index)
    .filter((index) => applyCenterPairMove(UD_CENTER_GOAL_MASK, index) === UD_CENTER_GOAL_MASK);
  const goal = CENTER_COLOR_GOAL_MASKS.U;
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const mask = queue[head];
    const nextDepth = distance.get(mask)! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const next = applyCenterPairMove(mask, moveIndex);
      if (distance.has(next)) continue;
      if ((next & ~UD_CENTER_GOAL_MASK) !== 0) {
        throw new Error('Phase-2 move escaped the U/D pair invariant.');
      }
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }
  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `U/D separation table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} invariant-preserving moves.`,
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

export function solveUdCenterSeparation(
  coordinates: FourByFourCoordinates,
): CenterSeparationSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareCenterSeparationPhase();
  let mask = currentUMask(coordinates);
  let remaining = activeTables.distance.get(mask);
  if (remaining === undefined) throw new Error('Grouped U/D center colors are unreachable.');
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
    if (!advanced) throw new Error(`U/D center separation stalled at mask ${mask}.`);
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

export function areUdCentersSeparated(
  coordinates: FourByFourCoordinates,
): boolean {
  return isUdCenterPairGrouped(coordinates)
    && currentUMask(coordinates) === CENTER_COLOR_GOAL_MASKS.U;
}
