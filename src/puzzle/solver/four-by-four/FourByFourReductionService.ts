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
import { areUdCentersSeparated } from './centerSeparationPhase';
import { isFbCenterPairGrouped } from './sideCenterPairPhase';
import { areAllCentersSolved } from './remainingCentersPhase';
import { analyzeFourByFour } from './fourByFourState';
import { classifyReducedParity } from './reducedParity';
import type { ReducedParitySignature } from './reducedParity';
import type {
  ReductionRequest,
  ReductionResponse,
  ReductionSuccess,
} from './reductionProtocol';

interface PendingRequest {
  readonly resolve: (response: ReductionSuccess) => void;
  readonly reject: (error: Error) => void;
  readonly timeout: ReturnType<typeof setTimeout>;
}

export interface ReductionStageResult {
  readonly moves: readonly PuzzleMove[];
  readonly finalState: PuzzleState;
  readonly initialParity?: ReducedParitySignature;
  readonly parity?: ReducedParitySignature;
  readonly ollCorrectionApplied?: boolean;
  readonly pllCorrectionApplied?: boolean;
  readonly statistics: {
    readonly preparationMs: number;
    readonly searchMs: number;
    readonly verificationMs: number;
    readonly totalMs: number;
    readonly visitedStates: number;
    readonly maxDepth: number;
    readonly initialDistance?: number;
    readonly initialPairedEdgeCount?: number;
    readonly pairingMacroCount?: number;
    readonly lastTwoSetupDepth?: number;
  };
}

export class FourByFourReductionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FourByFourReductionError';
  }
}

function paritySignaturesEqual(
  left: ReducedParitySignature,
  right: ReducedParitySignature,
): boolean {
  return left.kind === right.kind
    && left.parityFree === right.parityFree
    && left.ollParity === right.ollParity
    && left.pllParity === right.pllParity
    && left.flippedDedgeCount === right.flippedDedgeCount
    && left.dedgePermutationOdd === right.dedgePermutationOdd
    && left.cornerPermutationOdd === right.cornerPermutationOdd
    && left.dedgePermutation.every((piece, index) => piece === right.dedgePermutation[index])
    && left.dedgeOrientation.every(
      (orientation, index) => orientation === right.dedgeOrientation[index],
    );
}

export class FourByFourReductionService {
  private worker?: Worker;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  async solveUdCenterPair(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    const response = await this.request('solve-ud-center-pair', coordinates);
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
        maxDepth: response.maxDepth,
        initialDistance: response.initialDistance,
      },
    };
  }

  async separateUdCenters(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    if (!isUdCenterPairGrouped(coordinates)) {
      throw new FourByFourReductionError(
        'U/D center separation requires the opposite center pair to be grouped first.',
      );
    }
    const response = await this.request('separate-ud-centers', coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `Center separation produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    const finalCoordinates = extractFourByFourCoordinates(finalState);
    if (!isUdCenterPairGrouped(finalCoordinates) || !areUdCentersSeparated(finalCoordinates)) {
      throw new FourByFourReductionError(
        'Center separation did not reach its U/D color invariant.',
      );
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
        maxDepth: response.maxDepth,
        initialDistance: response.initialDistance,
      },
    };
  }

  async groupFbCenters(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    if (!areUdCentersSeparated(coordinates)) {
      throw new FourByFourReductionError(
        'F/B center grouping requires separated U and D center faces first.',
      );
    }
    const response = await this.request('group-fb-centers', coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `F/B center grouping produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    const finalCoordinates = extractFourByFourCoordinates(finalState);
    if (!areUdCentersSeparated(finalCoordinates) || !isFbCenterPairGrouped(finalCoordinates)) {
      throw new FourByFourReductionError(
        'F/B center grouping did not preserve U/D or reach its pair invariant.',
      );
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
        maxDepth: response.maxDepth,
        initialDistance: response.initialDistance,
      },
    };
  }

  async solveRemainingCenters(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    if (!areUdCentersSeparated(coordinates) || !isFbCenterPairGrouped(coordinates)) {
      throw new FourByFourReductionError(
        'Remaining-center solving requires separated U/D and grouped F/B centers.',
      );
    }
    const response = await this.request('solve-remaining-centers', coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `Remaining-center solving produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    const finalCoordinates = extractFourByFourCoordinates(finalState);
    if (!areAllCentersSolved(finalCoordinates)) {
      throw new FourByFourReductionError('Remaining-center stage did not solve all six center faces.');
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
        maxDepth: response.maxDepth,
        initialDistance: response.initialDistance,
      },
    };
  }

  async pairWings(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    if (!areAllCentersSolved(coordinates)) {
      throw new FourByFourReductionError(
        'Wing pairing requires all six center faces to be solved first.',
      );
    }
    const response = await this.request('pair-wings', coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `Wing pairing produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    const analysis = analyzeFourByFour(finalState);
    if (!analysis.valid || !analysis.centersSolved || !analysis.edgesPaired) {
      throw new FourByFourReductionError(
        `Wing pairing verification failed: centers ${analysis.centersSolved ? 'solved' : 'unsolved'}, edges ${analysis.pairedEdgeCount}/12 paired.`,
      );
    }
    const parity = classifyReducedParity(extractFourByFourCoordinates(finalState));
    if (!response.parity || !paritySignaturesEqual(response.parity, parity)) {
      throw new FourByFourReductionError(
        'Wing pairing parity metadata disagreed with independent final-state classification.',
      );
    }
    const verificationMs = performance.now() - verificationStart;
    return {
      moves,
      finalState,
      parity,
      statistics: {
        preparationMs: response.preparationMs,
        searchMs: response.searchMs,
        verificationMs,
        totalMs: performance.now() - totalStart,
        visitedStates: response.visitedStates,
        maxDepth: response.maxDepth,
        initialPairedEdgeCount: response.initialPairedEdgeCount,
        pairingMacroCount: response.pairingMacroCount,
        lastTwoSetupDepth: response.lastTwoSetupDepth,
      },
    };
  }

  async correctParity(state: PuzzleState): Promise<ReductionStageResult> {
    const totalStart = performance.now();
    const initial = clonePuzzleState(state);
    const coordinates = extractFourByFourCoordinates(initial);
    const initialParity = classifyReducedParity(coordinates);
    const response = await this.request('correct-parity', coordinates);
    const moves = response.moves.map((name) => fourByFourAction(name).move);
    const verificationStart = performance.now();
    const finalState = applyMoves(initial, moves);
    const validation = validatePuzzleState(finalState);
    if (!validation.valid) {
      throw new FourByFourReductionError(
        `Parity correction produced invalid state: ${validation.issues[0]?.message}`,
      );
    }
    const analysis = analyzeFourByFour(finalState);
    if (!analysis.valid || !analysis.centersSolved || !analysis.edgesPaired) {
      throw new FourByFourReductionError(
        `Parity correction damaged reduction: centers ${analysis.centersSolved ? 'solved' : 'unsolved'}, edges ${analysis.pairedEdgeCount}/12 paired.`,
      );
    }
    const parity = classifyReducedParity(extractFourByFourCoordinates(finalState));
    if (!parity.parityFree) {
      throw new FourByFourReductionError(
        `Parity correction left unresolved ${parity.kind} parity.`,
      );
    }
    if (!response.initialParity
      || !response.parity
      || !paritySignaturesEqual(response.initialParity, initialParity)
      || !paritySignaturesEqual(response.parity, parity)) {
      throw new FourByFourReductionError(
        'Parity correction metadata disagreed with independent state classification.',
      );
    }
    if (response.ollCorrectionApplied !== initialParity.ollParity
      || response.pllCorrectionApplied !== initialParity.pllParity) {
      throw new FourByFourReductionError(
        'Parity correction flags disagreed with the classified input signature.',
      );
    }
    const verificationMs = performance.now() - verificationStart;
    return {
      moves,
      finalState,
      initialParity,
      parity,
      ollCorrectionApplied: response.ollCorrectionApplied,
      pllCorrectionApplied: response.pllCorrectionApplied,
      statistics: {
        preparationMs: response.preparationMs,
        searchMs: response.searchMs,
        verificationMs,
        totalMs: performance.now() - totalStart,
        visitedStates: response.visitedStates,
        maxDepth: response.maxDepth,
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
    this.worker.addEventListener('message', (event: MessageEvent<ReductionResponse>) => {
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
    type: ReductionRequest['type'],
    coordinates: FourByFourCoordinates,
  ): Promise<ReductionSuccess> {
    const worker = this.getWorker();
    const id = this.nextRequestId;
    this.nextRequestId += 1;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        const stage = {
          'solve-ud-center-pair': 'U/D center-pair phase',
          'separate-ud-centers': 'U/D center-separation phase',
          'group-fb-centers': 'F/B center-pair phase',
          'solve-remaining-centers': 'remaining-center phase',
          'pair-wings': 'wing-pair phase',
          'correct-parity': 'parity-correction phase',
        }[type];
        reject(new FourByFourReductionError(`The ${stage} exceeded its 60 second timeout.`));
      }, 60_000);
      this.pending.set(id, { resolve, reject, timeout });
      const request: ReductionRequest = {
        id,
        type,
        coordinates,
      };
      worker.postMessage(request);
    });
  }
}
