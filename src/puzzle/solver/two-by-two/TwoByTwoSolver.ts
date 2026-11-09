import type { Move as SolverMove } from '@turnwise/cube-solver';
import type { Face, PuzzleMove, PuzzleState } from '../../core/types';
import { faceMove } from '../../moves/notation';
import { verifySolution } from '../../validation/verifySolution';
import type { PuzzleSolver, SolverDescriptor, SolverResult } from '../interfaces/Solver';
import { normalizeReferenceCorner } from './cornerState';
import type {
  TwoByTwoSolveRequest,
  TwoByTwoSolveResponse,
  TwoByTwoSolveSuccess,
} from './solverProtocol';

interface PendingRequest {
  readonly resolve: (response: TwoByTwoSolveSuccess) => void;
  readonly reject: (error: Error) => void;
  readonly timeout: ReturnType<typeof setTimeout>;
}

export class TwoByTwoSolverError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TwoByTwoSolverError';
  }
}

function solverMoveToPuzzleMove(move: SolverMove): PuzzleMove {
  const face = move[0] as Face;
  const suffix = move.endsWith('_PRIME') ? "'" : move.endsWith('2') ? '2' : '';
  return faceMove(face, suffix, { x: 2, y: 2, z: 2 });
}

export class TwoByTwoSolver implements PuzzleSolver {
  readonly descriptor: SolverDescriptor = {
    id: 'exact-corner-table-2x2',
    name: '2×2 Exact Corner Solver',
    method: 'Reference-corner normalization + exact reverse-distance table',
    capability: 'supported',
    dimensions: '2×2×2',
  };

  private worker?: Worker;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  supports(state: PuzzleState): boolean {
    return state.dimensions.x === 2
      && state.dimensions.y === 2
      && state.dimensions.z === 2;
  }

  async solve(state: PuzzleState): Promise<SolverResult> {
    if (!this.supports(state)) {
      throw new TwoByTwoSolverError(
        `The exact corner solver supports 2×2×2 only, not ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`,
      );
    }
    const totalStart = performance.now();
    const normalized = normalizeReferenceCorner(state);
    const response = await this.request(normalized.corners);
    const moves = [
      ...normalized.prefix,
      ...response.moves.map(solverMoveToPuzzleMove),
    ];
    const verificationStart = performance.now();
    const verification = verifySolution(state, moves);
    const verificationMs = performance.now() - verificationStart;
    if (!verification.valid) {
      throw new TwoByTwoSolverError(
        `The 2×2 search result was rejected by the independent verifier: ${verification.failure}`,
      );
    }

    return {
      moves,
      verification,
      statistics: {
        preparationMs: response.preparationMs,
        searchMs: response.searchMs,
        verificationMs,
        totalMs: performance.now() - totalStart,
        solutionLength: moves.length,
        effort: `exact table · ${response.tableStates.toLocaleString()} states · depth ${response.maxTableDepth}`,
      },
    };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new TwoByTwoSolverError('The 2×2 solver worker was disposed.'));
    }
    this.pending.clear();
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') {
      throw new TwoByTwoSolverError('Web Workers are unavailable in this environment.');
    }
    this.worker = new Worker(new URL('./twoByTwo.worker.ts', import.meta.url), { type: 'module' });
    this.worker.addEventListener('message', (event: MessageEvent<TwoByTwoSolveResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(response.id);
      if (response.ok) pending.resolve(response);
      else pending.reject(new TwoByTwoSolverError(response.error));
    });
    this.worker.addEventListener('error', (event) => {
      const error = new TwoByTwoSolverError(event.message || 'The 2×2 solver worker failed.');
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

  private request(corners: TwoByTwoSolveRequest['corners']): Promise<TwoByTwoSolveSuccess> {
    const worker = this.getWorker();
    const id = this.nextRequestId;
    this.nextRequestId += 1;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new TwoByTwoSolverError('The 2×2 solver exceeded its 60 second safety timeout.'));
      }, 60_000);
      this.pending.set(id, { resolve, reject, timeout });
      const request: TwoByTwoSolveRequest = { id, corners };
      worker.postMessage(request);
    });
  }
}
