import type { Face } from '../../core/types';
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
import { isFbTCenterPairGrouped } from './tCenterSidePairPhase';

const MASK_BASE = 2 ** 24;
const EXPECTED_STATES = 4_900; // C(8, 4) × C(8, 4)
const FB_GOAL_MASK = T_CENTER_COLOR_GOAL_MASKS.F | T_CENTER_COLOR_GOAL_MASKS.B;
const RL_GOAL_MASK = T_CENTER_COLOR_GOAL_MASKS.R | T_CENTER_COLOR_GOAL_MASKS.L;

interface TCenterRemainingTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface TCenterRemainingSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: TCenterRemainingTables | undefined;

function stateKey(fMask: number, rMask: number): number {
  return fMask * MASK_BASE + rMask;
}

function decodeKey(key: number): readonly [number, number] {
  const fMask = Math.floor(key / MASK_BASE);
  return [fMask, key - fMask * MASK_BASE];
}

function preservesPrerequisites(moveIndex: number): boolean {
  return applyTCenterPairSearchMove(T_CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === T_CENTER_COLOR_GOAL_MASKS.U
    && applyTCenterPairSearchMove(T_CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === T_CENTER_COLOR_GOAL_MASKS.D
    && applyTCenterPairSearchMove(FB_GOAL_MASK, moveIndex) === FB_GOAL_MASK;
}

function currentState(coordinates: FiveByFiveCoordinates): readonly [number, number] {
  if (!areUdTCentersSeparated(coordinates) || !isFbTCenterPairGrouped(coordinates)) {
    throw new Error('Remaining T-center search requires solved U/D and grouped F/B T-centers.');
  }
  const fMask = tCenterColorMask(coordinates.tCenters, 'F');
  const rMask = tCenterColorMask(coordinates.tCenters, 'R');
  if ((fMask & ~FB_GOAL_MASK) !== 0 || (rMask & ~RL_GOAL_MASK) !== 0) {
    throw new Error('A remaining T-center color lies outside its opposite-face pair.');
  }
  return [fMask, rMask];
}

export function prepareTCenterRemainingPhase(): TCenterRemainingTables {
  if (tables) return tables;
  const pairTables = prepareTCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = pairTables.searchMoves
    .map((_move, index) => index)
    .filter(preservesPrerequisites);
  const goal = stateKey(T_CENTER_COLOR_GOAL_MASKS.F, T_CENTER_COLOR_GOAL_MASKS.R);
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const [fMask, rMask] = decodeKey(queue[head]);
    const nextDepth = distance.get(queue[head])! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const nextF = applyTCenterPairSearchMove(fMask, moveIndex);
      const nextR = applyTCenterPairSearchMove(rMask, moveIndex);
      if ((nextF & ~FB_GOAL_MASK) !== 0 || (nextR & ~RL_GOAL_MASK) !== 0) {
        throw new Error('Remaining T-center macro escaped an opposite-face pair.');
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
      `Remaining T-center table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} preserving moves/macros.`,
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

export function solveRemainingTCenters(
  coordinates: FiveByFiveCoordinates,
): TCenterRemainingSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareTCenterRemainingPhase();
  const pairTables = prepareTCenterPairPhase();
  let [fMask, rMask] = currentState(coordinates);
  let key = stateKey(fMask, rMask);
  let remaining = activeTables.distance.get(key);
  if (remaining === undefined) throw new Error('Remaining T-center coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: string[] = [];

  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const nextF = applyTCenterPairSearchMove(fMask, moveIndex);
      const nextR = applyTCenterPairSearchMove(rMask, moveIndex);
      const next = stateKey(nextF, nextR);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(...pairTables.searchMoves[moveIndex].moves);
      fMask = nextF;
      rMask = nextR;
      key = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`Remaining T-center reconstruction stalled at key ${key}.`);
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

export function areAllTCentersSolved(coordinates: FiveByFiveCoordinates): boolean {
  return (Object.keys(T_CENTER_COLOR_GOAL_MASKS) as Face[])
    .every((face) => (
      tCenterColorMask(coordinates.tCenters, face) === T_CENTER_COLOR_GOAL_MASKS[face]
    ));
}
