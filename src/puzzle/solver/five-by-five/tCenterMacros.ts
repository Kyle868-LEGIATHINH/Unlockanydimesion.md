import type { Face, PuzzleMove, QuarterTurns } from '../../core/types';
import { FIVE_BY_FIVE_TRANSFORMS } from './fiveByFiveCoordinates';
import { FIVE_BY_FIVE_ACTIONS } from './fiveByFiveMoves';
import { X_CENTER_COLOR_GOAL_MASKS } from './xCenterSeparationPhase';

export interface TCenterMacro {
  readonly name: string;
  readonly moves: readonly string[];
  /** Source T-center slot for each destination slot. */
  readonly tCenters: readonly number[];
}

const SLOT_COUNT = 24;
const IDENTITY = Array.from({ length: SLOT_COUNT }, (_unused, index) => index);
const IDENTITY_KEY = IDENTITY.join(',');

function moveKey(move: PuzzleMove): string {
  return `${move.axis}:${move.layers.join(',')}:${move.quarterTurns}`;
}

function inverseTurns(turns: QuarterTurns): QuarterTurns {
  return Math.abs(turns) === 2 ? 2 : (turns * -1) as QuarterTurns;
}

const ACTION_INDEX_BY_MOVE = new Map(
  FIVE_BY_FIVE_ACTIONS.map((action, index) => [moveKey(action.move), index]),
);

function inverseActionIndex(index: number): number {
  const action = FIVE_BY_FIVE_ACTIONS[index];
  const inverse = ACTION_INDEX_BY_MOVE.get(moveKey({
    ...action.move,
    quarterTurns: inverseTurns(action.move.quarterTurns),
  }));
  if (inverse === undefined) throw new Error(`5×5 action ${action.name} has no inverse.`);
  return inverse;
}

function composePermutation(
  state: readonly number[],
  move: readonly number[],
): number[] {
  return move.map((source) => state[source]);
}

function sequencePermutation(
  actionIndices: readonly number[],
  orbit: 'xCenters' | 'tCenters',
): number[] {
  let permutation = [...IDENTITY];
  for (const actionIndex of actionIndices) {
    permutation = composePermutation(
      permutation,
      FIVE_BY_FIVE_TRANSFORMS[actionIndex][orbit],
    );
  }
  return permutation;
}

function transformMask(mask: number, sourceByDestination: readonly number[]): number {
  let transformed = 0;
  sourceByDestination.forEach((source, destination) => {
    if ((mask & (1 << source)) !== 0) transformed |= 1 << destination;
  });
  return transformed >>> 0;
}

function preservesSolvedXColors(permutation: readonly number[]): boolean {
  return (Object.keys(X_CENTER_COLOR_GOAL_MASKS) as Face[]).every((face) => (
    transformMask(X_CENTER_COLOR_GOAL_MASKS[face], permutation)
      === X_CENTER_COLOR_GOAL_MASKS[face]
  ));
}

function macroFromSequence(
  actionIndices: readonly number[],
  label: string,
): TCenterMacro | undefined {
  const xCenters = sequencePermutation(actionIndices, 'xCenters');
  if (!preservesSolvedXColors(xCenters)) return undefined;
  const fixedCenters = actionIndices.reduce<readonly number[]>(
    (permutation, actionIndex) => composePermutation(
      permutation,
      FIVE_BY_FIVE_TRANSFORMS[actionIndex].fixedCenters,
    ),
    [0, 1, 2, 3, 4, 5],
  );
  if (fixedCenters.some((source, destination) => source !== destination)) return undefined;
  const tCenters = sequencePermutation(actionIndices, 'tCenters');
  if (tCenters.join(',') === IDENTITY_KEY) return undefined;
  return {
    name: label,
    moves: actionIndices.map((index) => FIVE_BY_FIVE_ACTIONS[index].name),
    tCenters,
  };
}

function buildMacroCatalog(): readonly TCenterMacro[] {
  const byEffect = new Map<string, TCenterMacro>();
  const add = (macro: TCenterMacro | undefined) => {
    if (!macro) return;
    const key = macro.tCenters.join(',');
    const previous = byEffect.get(key);
    if (!previous
      || macro.moves.length < previous.moves.length
      || (macro.moves.length === previous.moves.length && macro.name < previous.name)) {
      byEffect.set(key, macro);
    }
  };

  FIVE_BY_FIVE_ACTIONS.forEach((action, actionIndex) => {
    add(macroFromSequence([actionIndex], action.name));
  });

  const generatorIndices = FIVE_BY_FIVE_ACTIONS
    .map((_action, index) => index)
    .filter((index) => FIVE_BY_FIVE_ACTIONS[index].power !== 3);
  const preservingSingleIndices = FIVE_BY_FIVE_ACTIONS
    .map((_action, index) => index)
    .filter((index) => preservesSolvedXColors(
      FIVE_BY_FIVE_TRANSFORMS[index].xCenters,
    ));

  for (const first of generatorIndices) {
    const firstInverse = inverseActionIndex(first);
    for (const second of generatorIndices) {
      const secondInverse = inverseActionIndex(second);
      add(macroFromSequence(
        [first, second, firstInverse, secondInverse],
        `[${FIVE_BY_FIVE_ACTIONS[first].name},${FIVE_BY_FIVE_ACTIONS[second].name}]`,
      ));
    }
    for (const middle of preservingSingleIndices) {
      add(macroFromSequence(
        [first, middle, firstInverse],
        `${FIVE_BY_FIVE_ACTIONS[first].name} ${FIVE_BY_FIVE_ACTIONS[middle].name} ${FIVE_BY_FIVE_ACTIONS[firstInverse].name}`,
      ));
    }
  }

  return [...byEffect.values()].sort((left, right) => (
    left.moves.length - right.moves.length || left.name.localeCompare(right.name)
  ));
}

export const T_CENTER_MACROS = buildMacroCatalog();
