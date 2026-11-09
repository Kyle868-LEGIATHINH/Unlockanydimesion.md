/// <reference lib="webworker" />

import { solveNormalizedCorners } from './twoByTwoSearch';
import type { TwoByTwoSolveRequest, TwoByTwoSolveResponse } from './solverProtocol';

self.addEventListener('message', (event: MessageEvent<TwoByTwoSolveRequest>) => {
  const { id, corners } = event.data;
  try {
    const result = solveNormalizedCorners(corners);
    const response: TwoByTwoSolveResponse = {
      id,
      ok: true,
      moves: result.moves,
      preparationMs: result.preparationMs,
      searchMs: result.searchMs,
      tableStates: result.tableStates,
      maxTableDepth: result.maxTableDepth,
    };
    self.postMessage(response);
  } catch (error) {
    const response: TwoByTwoSolveResponse = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
