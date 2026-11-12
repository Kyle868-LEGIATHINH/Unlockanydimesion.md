import type { PuzzleState } from '../../core/types';
import { puzzleStateKey } from '../../core/state';
import { applyMove } from '../../moves/moveEngine';
import { validatePuzzleState } from '../../validation/validatePuzzle';
import { extractFiveByFiveCoordinates } from './fiveByFiveCoordinates';
import { fiveByFiveAction } from './fiveByFiveMoves';
import {
  isFixedCenterFrameSolved,
  solveFixedCenterFrame,
} from './fixedCenterFramePhase';
import { solveUdTCenterPair } from './tCenterPairPhase';
import {
  areAllTCentersSolved,
  solveRemainingTCenters,
} from './tCenterRemainingPhase';
import { solveUdTCenterSeparation } from './tCenterSeparationPhase';
import { solveFbTCenterPair } from './tCenterSidePairPhase';
import { solveUdXCenterPair } from './xCenterPairPhase';
import {
  areAllXCentersSolved,
  solveRemainingXCenters,
} from './xCenterRemainingPhase';
import { solveUdXCenterSeparation } from './xCenterSeparationPhase';
import { solveFbXCenterPair } from './xCenterSidePairPhase';

export type FiveByFiveCenterStageId =
  | 'ud-x-pair'
  | 'ud-x-separation'
  | 'fb-x-pair'
  | 'remaining-x'
  | 'fixed-frame'
  | 'ud-t-pair'
  | 'ud-t-separation'
  | 'fb-t-pair'
  | 'remaining-t';

export interface FiveByFiveCenterStageResult {
  readonly stage: FiveByFiveCenterStageId;
  readonly moves: readonly string[];
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly coordinateDistance: number;
}

export interface FiveByFiveCenterSolution {
  readonly moves: readonly string[];
  readonly stages: readonly FiveByFiveCenterStageResult[];
  readonly finalState: PuzzleState;
  readonly statistics: {
    readonly preparationMs: number;
    readonly searchMs: number;
    readonly totalMs: number;
    readonly moveCount: number;
  };
}

interface StageSearchResult {
  readonly moves: readonly string[];
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly initialDistance: number;
}

function applyNames(state: PuzzleState, moves: readonly string[]): PuzzleState {
  return moves.reduce(
    (current, name) => applyMove(current, fiveByFiveAction(name).move),
    state,
  );
}

function stageResult(
  stage: FiveByFiveCenterStageId,
  result: StageSearchResult,
): FiveByFiveCenterStageResult {
  return {
    stage,
    moves: result.moves,
    preparationMs: result.preparationMs,
    searchMs: result.searchMs,
    coordinateDistance: result.initialDistance,
  };
}

export function areAllFiveByFiveCenterCoordinatesSolved(
  coordinates: ReturnType<typeof extractFiveByFiveCoordinates>,
): boolean {
  return areAllXCentersSolved(coordinates)
    && isFixedCenterFrameSolved(coordinates)
    && areAllTCentersSolved(coordinates);
}

export function areAllFiveByFiveCentersSolved(state: PuzzleState): boolean {
  return areAllFiveByFiveCenterCoordinatesSolved(extractFiveByFiveCoordinates(state));
}

export function solveFiveByFiveCenters(initialState: PuzzleState): FiveByFiveCenterSolution {
  extractFiveByFiveCoordinates(initialState);
  const startedAt = performance.now();
  let state = initialState;
  const stages: FiveByFiveCenterStageResult[] = [];

  const run = (
    stage: FiveByFiveCenterStageId,
    solve: (current: ReturnType<typeof extractFiveByFiveCoordinates>) => StageSearchResult,
  ) => {
    const result = solve(extractFiveByFiveCoordinates(state));
    state = applyNames(state, result.moves);
    stages.push(stageResult(stage, result));
  };

  run('ud-x-pair', solveUdXCenterPair);
  run('ud-x-separation', solveUdXCenterSeparation);
  run('fb-x-pair', solveFbXCenterPair);
  run('remaining-x', solveRemainingXCenters);
  if (!areAllXCentersSolved(extractFiveByFiveCoordinates(state))) {
    throw new Error('5×5 x-center pipeline failed its solved-orbit invariant.');
  }

  run('fixed-frame', solveFixedCenterFrame);
  if (!isFixedCenterFrameSolved(extractFiveByFiveCoordinates(state))) {
    throw new Error('5×5 fixed-center frame normalization failed.');
  }

  run('ud-t-pair', solveUdTCenterPair);
  run('ud-t-separation', solveUdTCenterSeparation);
  run('fb-t-pair', solveFbTCenterPair);
  run('remaining-t', solveRemainingTCenters);

  const finalCoordinates = extractFiveByFiveCoordinates(state);
  if (!areAllXCentersSolved(finalCoordinates)
    || !isFixedCenterFrameSolved(finalCoordinates)
    || !areAllTCentersSolved(finalCoordinates)) {
    throw new Error('5×5 center pipeline did not solve all 54 center pieces.');
  }
  const validation = validatePuzzleState(state);
  if (!validation.valid) {
    throw new Error(`5×5 center pipeline produced an invalid state: ${validation.issues[0]?.message}`);
  }

  const moves = stages.flatMap((stage) => stage.moves);
  const replayed = applyNames(initialState, moves);
  if (puzzleStateKey(replayed) !== puzzleStateKey(state)) {
    throw new Error('5×5 center pipeline replay diverged from its staged result.');
  }
  const preparationMs = stages.reduce((total, stage) => total + stage.preparationMs, 0);
  const searchMs = stages.reduce((total, stage) => total + stage.searchMs, 0);
  return {
    moves,
    stages,
    finalState: state,
    statistics: {
      preparationMs,
      searchMs,
      totalMs: performance.now() - startedAt,
      moveCount: moves.length,
    },
  };
}
