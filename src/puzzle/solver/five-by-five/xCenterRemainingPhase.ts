import type { Face } from '../../core/types';
import type { FiveByFiveCoordinates } from './fiveByFiveCoordinates';
import { FIVE_BY_FIVE_TRANSFORMS } from './fiveByFiveCoordinates';
import { applyXCenterPairMove, prepareXCenterPairPhase } from './xCenterPairPhase';
import {
  X_CENTER_COLOR_GOAL_MASKS,
  areUdXCentersSeparated,
  xCenterColorMask,
} from './xCenterSeparationPhase';
import { isFbXCenterPairGrouped } from './xCenterSidePairPhase';

const MASK_BASE = 2 ** 24;
const EXPECTED_STATES = 4_900; // C(8, 4) × C(8, 4)
const FB_GOAL_MASK = X_CENTER_COLOR_GOAL_MASKS.F | X_CENTER_COLOR_GOAL_MASKS.B;
const RL_GOAL_MASK = X_CENTER_COLOR_GOAL_MASKS.R | X_CENTER_COLOR_GOAL_MASKS.L;

interface XCenterRemainingTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface XCenterRemainingSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: XCenterRemainingTables | undefined;

function stateKey(fMask: number, rMask: number): number {
  return fMask * MASK_BASE + rMask;
}

function decodeKey(key: number): readonly [number, number] {
  const fMask = Math.floor(key / MASK_BASE);
  return [fMask, key - fMask * MASK_BASE];
}

function preservesPrerequisites(moveIndex: number): boolean {
  return applyXCenterPairMove(X_CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === X_CENTER_COLOR_GOAL_MASKS.U
    && applyXCenterPairMove(X_CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === X_CENTER_COLOR_GOAL_MASKS.D
    && applyXCenterPairMove(FB_GOAL_MASK, moveIndex) === FB_GOAL_MASK;
}

function currentState(coordinates: FiveByFiveCoordinates): readonly [number, number] {
  if (!areUdXCentersSeparated(coordinates) || !isFbXCenterPairGrouped(coordinates)) {
    throw new Error('Remaining x-center search requires solved U/D and grouped F/B x-centers.');
  }
  const fMask = xCenterColorMask(coordinates.xCenters, 'F');
  const rMask = xCenterColorMask(coordinates.xCenters, 'R');
  if ((fMask & ~FB_GOAL_MASK) !== 0 || (rMask & ~RL_GOAL_MASK) !== 0) {
    throw new Error('A remaining x-center color lies outside its opposite-face pair.');
  }
  return [fMask, rMask];
}

export function prepareXCenterRemainingPhase(): XCenterRemainingTables {
  if (tables) return tables;
  prepareXCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FIVE_BY_FIVE_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesPrerequisites);
  const goal = stateKey(X_CENTER_COLOR_GOAL_MASKS.F, X_CENTER_COLOR_GOAL_MASKS.R);
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const [fMask, rMask] = decodeKey(queue[head]);
    const nextDepth = distance.get(queue[head])! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const nextF = applyXCenterPairMove(fMask, moveIndex);
      const nextR = applyXCenterPairMove(rMask, moveIndex);
      if ((nextF & ~FB_GOAL_MASK) !== 0 || (nextR & ~RL_GOAL_MASK) !== 0) {
        throw new Error('Remaining x-center move escaped an opposite-face pair.');
      }
      const next = stateKey(nextF, nextR);
      if (distance.has(next)) continue;
      distance.set(next, nextDepth);
      maxDepth = Math.max(maxDepth, nextDepth);
      queue.push(next);
    }
  }

  if (distance.size !== EXPECTED_STATES) {
    throw new Error(
      `Remaining x-center table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} preserving moves.`,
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

export function solveRemainingXCenters(
  coordinates: FiveByFiveCoordinates,
): XCenterRemainingSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareXCenterRemainingPhase();
  let [fMask, rMask] = currentState(coordinates);
  let key = stateKey(fMask, rMask);
  let remaining = activeTables.distance.get(key);
  if (remaining === undefined) throw new Error('Remaining x-center coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const nextF = applyXCenterPairMove(fMask, moveIndex);
      const nextR = applyXCenterPairMove(rMask, moveIndex);
      const next = stateKey(nextF, nextR);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(FIVE_BY_FIVE_TRANSFORMS[moveIndex].name);
      fMask = nextF;
      rMask = nextR;
      key = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`Remaining x-center reconstruction stalled at key ${key}.`);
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

export function areAllXCentersSolved(coordinates: FiveByFiveCoordinates): boolean {
  return (Object.keys(X_CENTER_COLOR_GOAL_MASKS) as Face[])
    .every((face) => (
      xCenterColorMask(coordinates.xCenters, face) === X_CENTER_COLOR_GOAL_MASKS[face]
    ));
}
