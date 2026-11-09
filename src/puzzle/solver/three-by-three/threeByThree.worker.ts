/// <reference lib="webworker" />

import {
  cubeFromFaces,
  parseFaceletString,
  prepare,
  solve,
} from '@turnwise/cube-solver';
import type {
  ThreeByThreeSolveRequest,
  ThreeByThreeSolveResponse,
} from './solverProtocol';

let prepared = false;

self.addEventListener('message', (event: MessageEvent<ThreeByThreeSolveRequest>) => {
  const { id, facelets, effort } = event.data;
  try {
    const preparationStart = performance.now();
    if (!prepared) {
      prepare();
      prepared = true;
    }
    const preparationMs = performance.now() - preparationStart;

    const cube = cubeFromFaces(parseFaceletString(facelets));
    const searchStart = performance.now();
    const moves = solve(cube, { effort });
    const searchMs = performance.now() - searchStart;
    const response: ThreeByThreeSolveResponse = {
      id,
      ok: true,
      moves,
      preparationMs,
      searchMs,
    };
    self.postMessage(response);
  } catch (error) {
    const response: ThreeByThreeSolveResponse = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
