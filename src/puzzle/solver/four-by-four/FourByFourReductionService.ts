import { clonePuzzleState } from '../../core/state';
import type { PuzzleMove, PuzzleState } from '../../core/types';
import { applyMoves } from '../../moves/moveEngine';
import { validatePuzzleState } from '../../validation/validatePuzzle';
import {
  extractFourByFourCoordinates,
} from './fourByFourCoordinates';
import type { FourByFourCoordinates } from './fourByFourCoordinates';
import { fourByFourAction } from './fourByFourMoves';
import { isUdCenterPairGrouped } from './centerPairPhase';
import type {
  CenterPairRequest,
  CenterPairResponse,
  CenterPairSuccess,
} from './reductionProtocol';

interface PendingRequest {
  readonly resolve: (response: CenterPairSuccess) => void;
  readonly reject: (error: Error) => void;
  readonly timeout: ReturnType<typeof setTimeout>;
}

export interface CenterPairStageResult {
  readonly moves: readonly PuzzleMove[];
  readonly finalState: PuzzleState;
  readonly statistics: {
    readonly preparationMs: number;
    readonly searchMs: number;
    readonly verificationMs: number;
    readonly totalMs: number;
    readonly visitedStates: number;
    readonly maxTableDepth: number;
    readonly initialDistance: number;
  };
}

export class FourByFourReductionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FourByFourReductionError';
  }
}

export class FourByFourReductionService {
  private worker?: Worker;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  async solveUdCenterPair(state: PuzzleState): Promise<CenterPairStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    const response = await this.request(coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `Center-pair stage produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    if (!isUdCenterPairGrouped(extractFourByFourCoordinates(finalState))) {
      throw new FourByFourReductionError('Center-pair stage did not reach its U/D grouping invariant.');
    }
    const verificationMs = performance.now() - verificationStart;
    return {
      moves,
      finalState,
      statistics: {
        preparationMs: response.preparationMs,
        searchMs: response.searchMs,
        verificationMs,
        totalMs: performance.now() - totalStart,
        visitedStates: response.visitedStates,
        maxTableDepth: response.maxTableDepth,
        initialDistance: response.initialDistance,
      },
    };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new FourByFourReductionError('The 4×4 reduction worker was disposed.'));
    }
    this.pending.clear();
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') {
      throw new FourByFourReductionError('Web Workers are unavailable in this environment.');
    }
    this.worker = new Worker(
      new URL('./fourByFourReduction.worker.ts', import.meta.url),
      { type: 'module' },
    );
    this.worker.addEventListener('message', (event: MessageEvent<CenterPairResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(response.id);
      if (response.ok) pending.resolve(response);
      else pending.reject(new FourByFourReductionError(response.error));
    });
    this.worker.addEventListener('error', (event) => {
      const error = new FourByFourReductionError(event.message || 'The 4×4 reduction worker failed.');
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeout);
        pending.reject(error);
      }
      this.pending.clear();
      this.worker?.terminate();
      this.worker = undefined;
    });
    return this.worker;
  }

  private request(
    coordinates: FourByFourCoordinates,
  ): Promise<CenterPairSuccess> {
    const worker = this.getWorker();
    const id = this.nextRequestId;
    this.nextRequestId += 1;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new FourByFourReductionError('The U/D center-pair phase exceeded its 60 second timeout.'));
      }, 60_000);
      this.pending.set(id, { resolve, reject, timeout });
      const request: CenterPairRequest = {
        id,
        type: 'solve-ud-center-pair',
        coordinates,
      };
      worker.postMessage(request);
    });
  }
}
