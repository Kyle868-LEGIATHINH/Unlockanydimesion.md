import type { Effort, Move as SolverMove } from '@turnwise/cube-solver';
import type { Face, PuzzleMove, PuzzleState } from '../../core/types';
import { faceMove } from '../../moves/notation';
import { verifySolution } from '../../validation/verifySolution';
import type { PuzzleSolver, SolverDescriptor, SolverResult } from '../interfaces/Solver';
import { normalizeThreeByThreeOrientation } from './normalizeOrientation';
import type {
  ThreeByThreeSolveRequest,
  ThreeByThreeSolveResponse,
  ThreeByThreeSolveSuccess,
} from './solverProtocol';

interface PendingRequest {
  readonly resolve: (response: ThreeByThreeSolveSuccess) => void;
  readonly reject: (error: Error) => void;
  readonly timeout: ReturnType<typeof setTimeout>;
}

export class SolverExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SolverExecutionError';
  }
}

export class UnverifiedSolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnverifiedSolutionError';
  }
}

export function solverMoveToPuzzleMove(move: SolverMove): PuzzleMove {
  const face = move[0] as Face;
  const suffix = move.endsWith('_PRIME') ? "'" : move.endsWith('2') ? '2' : '';
  return faceMove(face, suffix, { x: 3, y: 3, z: 3 });
}

export class ThreeByThreeSolver implements PuzzleSolver {
  readonly descriptor: SolverDescriptor = {
    id: 'kociemba-two-phase-3x3',
    name: '3×3 Two-Phase Solver',
    method: 'Kociemba two-phase search',
    capability: 'supported',
    dimensions: '3×3×3',
  };

  private readonly effort: Effort;
  private worker?: Worker;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  constructor(effort: Effort = 'full') {
    this.effort = effort;
  }

  supports(state: PuzzleState): boolean {
    return state.dimensions.x === 3
      && state.dimensions.y === 3
      && state.dimensions.z === 3;
  }

  async solve(state: PuzzleState): Promise<SolverResult> {
    if (!this.supports(state)) {
      throw new SolverExecutionError(
        `The verified two-phase solver supports 3×3×3 only, not ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`,
      );
    }

    const totalStart = performance.now();
    const normalized = normalizeThreeByThreeOrientation(state);
    const response = await this.request(normalized.facelets);
    const moves = [
      ...normalized.prefix,
      ...response.moves.map(solverMoveToPuzzleMove),
    ];
    const verificationStart = performance.now();
    const verification = verifySolution(state, moves);
    const verificationMs = performance.now() - verificationStart;
    if (!verification.valid) {
      throw new UnverifiedSolutionError(
        `The solver response was rejected by the independent verifier: ${verification.failure}`,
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
        effort: this.effort,
      },
    };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new SolverExecutionError('The solver worker was disposed.'));
    }
    this.pending.clear();
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') {
      throw new SolverExecutionError('Web Workers are unavailable in this environment.');
    }
    this.worker = new Worker(new URL('./threeByThree.worker.ts', import.meta.url), { type: 'module' });
    this.worker.addEventListener('message', (event: MessageEvent<ThreeByThreeSolveResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(response.id);
      if (response.ok) pending.resolve(response);
      else pending.reject(new SolverExecutionError(response.error));
    });
    this.worker.addEventListener('error', (event) => {
      const error = new SolverExecutionError(event.message || 'The solver worker failed.');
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

  private request(facelets: string): Promise<ThreeByThreeSolveSuccess> {
    const worker = this.getWorker();
    const id = this.nextRequestId;
    this.nextRequestId += 1;

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new SolverExecutionError('The solver exceeded its 60 second safety timeout.'));
      }, 60_000);
      this.pending.set(id, { resolve, reject, timeout });
      const request: ThreeByThreeSolveRequest = {
        id,
        facelets,
        effort: this.effort,
      };
      worker.postMessage(request);
    });
  }
}
