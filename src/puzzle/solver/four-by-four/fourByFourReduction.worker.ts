/// <reference lib="webworker" />

import { solveUdCenterPair } from './centerPairPhase';
import type { CenterPairRequest, CenterPairResponse } from './reductionProtocol';

self.addEventListener('message', (event: MessageEvent<CenterPairRequest>) => {
  const { id, type, coordinates } = event.data;
  try {
    if (type !== 'solve-ud-center-pair') throw new Error(`Unknown reduction request ${type}.`);
    const result = solveUdCenterPair(coordinates);
    const response: CenterPairResponse = { id, ok: true, ...result };
    self.postMessage(response);
  } catch (error) {
    const response: CenterPairResponse = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
});
