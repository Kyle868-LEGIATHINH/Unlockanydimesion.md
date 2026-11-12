import type { Move as SolverMove } from '@turnwise/cube-solver';
import type { Face, PuzzleMove, PuzzleState } from '../../core/types';
import { faceMove } from '../../moves/notation';
import { verifySolution } from '../../validation/verifySolution';
import type { PuzzleSolver, SolverDescriptor, SolverResult } from '../interfaces/Solver';
import type {
  ThreeByThreeSolveRequest,
  ThreeByThreeSolveResponse,
  ThreeByThreeSolveSuccess,
} from '../three-by-three/solverProtocol';
import { analyzeFourByFour, toReducedFaceletString } from './fourByFourState';
import { extractFourByFourCoordinates } from './fourByFourCoordinates';
import { classifyReducedParity } from './reducedParity';

interface PendingRequest {
  readonly resolve: (response: ThreeByThreeSolveSuccess) => void;
  readonly reject: (error: Error) => void;
  readonly timeout: ReturnType<typeof setTimeout>;
}

export class ReducedFourByFourSolverError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReducedFourByFourSolverError';
  }
}

function solverMoveToFourByFourMove(move: SolverMove): PuzzleMove {
  const face = move[0] as Face;
  const suffix = move.endsWith('_PRIME') ? "'" : move.endsWith('2') ? '2' : '';
  return faceMove(face, suffix, { x: 4, y: 4, z: 4 });
}

/**
 * Finishes a 4×4 only after centers and wings are already reduced and no parity
 * makes the projected 3×3 state illegal. It is deliberately not a full 4×4 solver.
 */
export class ReducedFourByFourSolver implements PuzzleSolver {
  readonly descriptor: SolverDescriptor = {
    id: 'reduced-state-finisher-4x4',
    name: '4×4 Reduced-State Finisher',
    method: 'Verified reduction projection + 3×3 two-phase finish',
    capability: 'supported',
    dimensions: '4×4×4 reduced states only',
  };

  private worker?: Worker;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();

  supports(state: PuzzleState): boolean {
    const supportedDimensions = state.dimensions.x === 4
      && state.dimensions.y === 4
      && state.dimensions.z === 4;
    if (!supportedDimensions || !analyzeFourByFour(state).reductionReady) return false;
    return classifyReducedParity(extractFourByFourCoordinates(state)).parityFree;
  }

  async solve(state: PuzzleState): Promise<SolverResult> {
    const analysis = analyzeFourByFour(state);
    if (!analysis.valid) {
      throw new ReducedFourByFourSolverError(`Invalid 4×4 state: ${analysis.issues[0]}`);
    }
    if (!analysis.reductionReady) {
      throw new ReducedFourByFourSolverError(
        `The reduced-state finisher requires solved centers and 12 paired dedges. Current state has ${analysis.pairedEdgeCount}/12 paired edges and ${analysis.centersSolved ? 'solved' : 'unsolved'} centers.`,
      );
    }

    const parity = classifyReducedParity(extractFourByFourCoordinates(state));
    if (!parity.parityFree) {
      const required = parity.kind === 'oll-and-pll'
        ? 'OLL and PLL parity corrections'
        : `${parity.kind.toUpperCase()} parity correction`;
      throw new ReducedFourByFourSolverError(
        `The reduced 4×4 state requires ${required} before the 3×3 finisher can run.`,
      );
    }

    const totalStart = performance.now();
    const facelets = toReducedFaceletString(state);
    let response: ThreeByThreeSolveSuccess;
    try {
      response = await this.request(facelets);
    } catch (error) {
      throw new ReducedFourByFourSolverError(
        `The reduction-ready projection is not a legal 3×3 state. A 4×4 parity stage may be required: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    const moves = response.moves.map(solverMoveToFourByFourMove);
    const verificationStart = performance.now();
    const verification = verifySolution(state, moves);
    const verificationMs = performance.now() - verificationStart;
    if (!verification.valid) {
      throw new ReducedFourByFourSolverError(
        `The reduced 4×4 result was rejected by the independent verifier: ${verification.failure}`,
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
        effort: 'reduction-ready finisher · full 3×3 effort',
      },
    };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new ReducedFourByFourSolverError('The reduced 4×4 worker was disposed.'));
    }
    this.pending.clear();
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') {
      throw new ReducedFourByFourSolverError('Web Workers are unavailable in this environment.');
    }
    this.worker = new Worker(
      new URL('../three-by-three/threeByThree.worker.ts', import.meta.url),
      { type: 'module' },
    );
    this.worker.addEventListener('message', (event: MessageEvent<ThreeByThreeSolveResponse>) => {
      const response = event.data;
      const pending = this.pending.get(response.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(response.id);
      if (response.ok) pending.resolve(response);
      else pending.reject(new ReducedFourByFourSolverError(response.error));
    });
    this.worker.addEventListener('error', (event) => {
      const error = new ReducedFourByFourSolverError(event.message || 'The reduced 4×4 worker failed.');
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
        reject(new ReducedFourByFourSolverError('The reduced 4×4 finisher exceeded its 60 second safety timeout.'));
      }, 60_000);
      this.pending.set(id, { resolve, reject, timeout });
      const request: ThreeByThreeSolveRequest = { id, facelets, effort: 'full' };
      worker.postMessage(request);
    });
  }
}
