/// <reference lib="webworker" />

import { solveUdCenterPair } from './centerPairPhase';
import { solveUdCenterSeparation } from './centerSeparationPhase';
import { solveFbCenterPair } from './sideCenterPairPhase';
import { solveRemainingCenters } from './remainingCentersPhase';
import { solveWingPairs } from './wingPairPhase';
import { correctReducedParity } from './parityCorrectionPhase';
import type { ReductionRequest, ReductionResponse } from './reductionProtocol';

self.addEventListener('message', (event: MessageEvent<ReductionRequest>) => {
  const { id, type, coordinates } = event.data;
  try {
    let response: ReductionResponse;
    if (type === 'pair-wings') {
      const result = solveWingPairs(coordinates);
      response = {
        id,
        ok: true,
        moves: result.moves,
        preparationMs: result.preparationMs,
        searchMs: result.searchMs,
        visitedStates: result.visitedStates,
        maxDepth: result.maxSearchDepth,
        initialPairedEdgeCount: result.initialPairedEdgeCount,
        pairingMacroCount: result.pairingMacroCount,
        lastTwoSetupDepth: result.lastTwoSetupDepth,
        parity: result.parity,
      };
    } else if (type === 'correct-parity') {
      const result = correctReducedParity(coordinates);
      response = {
        id,
        ok: true,
        moves: result.moves,
        preparationMs: 0,
        searchMs: result.searchMs,
        visitedStates: 0,
        maxDepth: 0,
        initialParity: result.initialParity,
        parity: result.finalParity,
        ollCorrectionApplied: result.ollCorrectionApplied,
        pllCorrectionApplied: result.pllCorrectionApplied,
      };
    } else {
      let result;
      if (type === 'solve-ud-center-pair') result = solveUdCenterPair(coordinates);
      else if (type === 'separate-ud-centers') result = solveUdCenterSeparation(coordinates);
      else if (type === 'group-fb-centers') result = solveFbCenterPair(coordinates);
      else if (type === 'solve-remaining-centers') result = solveRemainingCenters(coordinates);
      else throw new Error(`Unknown reduction request ${String(type)}.`);
      response = {
        id,
        ok: true,
        moves: result.moves,
        preparationMs: result.preparationMs,
        searchMs: result.searchMs,
        visitedStates: result.visitedStates,
        maxDepth: result.maxTableDepth,
        initialDistance: result.initialDistance,
      };
    }
    self.postMessage(response);
  } catch (error) {
    const response: ReductionResponse = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
