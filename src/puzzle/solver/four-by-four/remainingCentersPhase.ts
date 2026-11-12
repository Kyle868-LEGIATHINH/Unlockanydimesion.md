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

const MASK_BASE = 2 ** 24;
const EXPECTED_STATES = 4_900; // C(8, 4) × C(8, 4)
const FB_GOAL_MASK = CENTER_COLOR_GOAL_MASKS.F | CENTER_COLOR_GOAL_MASKS.B;
const RL_GOAL_MASK = CENTER_COLOR_GOAL_MASKS.R | CENTER_COLOR_GOAL_MASKS.L;

interface RemainingCentersTables {
  readonly distance: ReadonlyMap<number, number>;
  readonly allowedMoveIndices: readonly number[];
  readonly preparationMs: number;
  readonly maxDepth: number;
}

export interface RemainingCentersSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

let tables: RemainingCentersTables | undefined;

function stateKey(fMask: number, rMask: number): number {
  return fMask * MASK_BASE + rMask;
}

function decodeKey(key: number): readonly [number, number] {
  const fMask = Math.floor(key / MASK_BASE);
  return [fMask, key - fMask * MASK_BASE];
}

function preservesPrerequisites(moveIndex: number): boolean {
  return applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.U, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.U
    && applyCenterPairMove(CENTER_COLOR_GOAL_MASKS.D, moveIndex)
      === CENTER_COLOR_GOAL_MASKS.D
    && applyCenterPairMove(FB_GOAL_MASK, moveIndex) === FB_GOAL_MASK;
}

function currentState(coordinates: FourByFourCoordinates): readonly [number, number] {
  if (!areUdCentersSeparated(coordinates) || !isFbCenterPairGrouped(coordinates)) {
    throw new Error('Remaining-center search requires solved U/D and grouped F/B centers.');
  }
  const fMask = centerColorMask(coordinates.centers, 'F');
  const rMask = centerColorMask(coordinates.centers, 'R');
  if ((fMask & ~FB_GOAL_MASK) !== 0 || (rMask & ~RL_GOAL_MASK) !== 0) {
    throw new Error('A remaining center color lies outside its opposite-face pair.');
  }
  return [fMask, rMask];
}

export function prepareRemainingCentersPhase(): RemainingCentersTables {
  if (tables) return tables;
  prepareCenterPairPhase();
  const startedAt = performance.now();
  const allowedMoveIndices = FOUR_BY_FOUR_TRANSFORMS
    .map((_transform, index) => index)
    .filter(preservesPrerequisites);
  const goal = stateKey(CENTER_COLOR_GOAL_MASKS.F, CENTER_COLOR_GOAL_MASKS.R);
  const distance = new Map<number, number>([[goal, 0]]);
  const queue: number[] = [goal];
  let maxDepth = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [fMask, rMask] = decodeKey(queue[head]);
    const nextDepth = distance.get(queue[head])! + 1;
    for (const moveIndex of allowedMoveIndices) {
      const nextF = applyCenterPairMove(fMask, moveIndex);
      const nextR = applyCenterPairMove(rMask, moveIndex);
      if ((nextF & ~FB_GOAL_MASK) !== 0 || (nextR & ~RL_GOAL_MASK) !== 0) {
        throw new Error('Remaining-center move escaped an opposite-face pair.');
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
      `Remaining-center table reached ${distance.size} of ${EXPECTED_STATES} states with ${allowedMoveIndices.length} preserving moves.`,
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

export function solveRemainingCenters(
  coordinates: FourByFourCoordinates,
): RemainingCentersSolution {
  const preparedBefore = Boolean(tables);
  const activeTables = prepareRemainingCentersPhase();
  let [fMask, rMask] = currentState(coordinates);
  let key = stateKey(fMask, rMask);
  let remaining = activeTables.distance.get(key);
  if (remaining === undefined) throw new Error('Remaining-center coordinate is unreachable.');
  const initialDistance = remaining;
  const startedAt = performance.now();
  const moves: FourByFourMoveName[] = [];
  while (remaining > 0) {
    let advanced = false;
    for (const moveIndex of activeTables.allowedMoveIndices) {
      const nextF = applyCenterPairMove(fMask, moveIndex);
      const nextR = applyCenterPairMove(rMask, moveIndex);
      const next = stateKey(nextF, nextR);
      if (activeTables.distance.get(next) !== remaining - 1) continue;
      moves.push(FOUR_BY_FOUR_TRANSFORMS[moveIndex].name);
      fMask = nextF;
      rMask = nextR;
      key = next;
      remaining -= 1;
      advanced = true;
      break;
    }
    if (!advanced) throw new Error(`Remaining-center reconstruction stalled at key ${key}.`);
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

export function areAllCentersSolved(coordinates: FourByFourCoordinates): boolean {
  return (Object.keys(CENTER_COLOR_GOAL_MASKS) as Array<keyof typeof CENTER_COLOR_GOAL_MASKS>)
    .every((face) => centerColorMask(coordinates.centers, face)
      === CENTER_COLOR_GOAL_MASKS[face]);
}
