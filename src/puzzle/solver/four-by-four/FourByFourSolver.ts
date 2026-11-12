import { clonePuzzleState } from '../../core/state';
import type { PuzzleMove, PuzzleState } from '../../core/types';
import { verifySolution } from '../../validation/verifySolution';
import type { PuzzleSolver, SolverDescriptor, SolverResult } from '../interfaces/Solver';
import { FourByFourReductionService } from './FourByFourReductionService';
import type { ReductionStageResult } from './FourByFourReductionService';
import { ReducedFourByFourSolver } from './ReducedFourByFourSolver';
import { analyzeFourByFour } from './fourByFourState';

export class FourByFourSolverError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FourByFourSolverError';
  }
}

export class FourByFourSolver implements PuzzleSolver {
  readonly descriptor: SolverDescriptor = {
    id: 'verified-reduction-4x4',
    name: '4×4 Verified Reduction Solver',
    method: 'Centers + wing pairing + parity correction + verified 3×3 finish',
    capability: 'supported',
    dimensions: '4×4×4',
  };

  private readonly reduction = new FourByFourReductionService();
  private readonly finisher = new ReducedFourByFourSolver();

  supports(state: PuzzleState): boolean {
    return state.dimensions.x === 4
      && state.dimensions.y === 4
      && state.dimensions.z === 4;
  }

  async solve(state: PuzzleState): Promise<SolverResult> {
    if (!this.supports(state)) {
      throw new FourByFourSolverError(
        `The verified reduction solver supports 4×4×4 only, not ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`,
      );
    }
    const initial = clonePuzzleState(state);
    const analysis = analyzeFourByFour(initial);
    if (!analysis.valid) {
      throw new FourByFourSolverError(`Invalid 4×4 state: ${analysis.issues[0]}`);
    }

    const totalStart = performance.now();
    const stages: ReductionStageResult[] = [];
    const moves: PuzzleMove[] = [];
    let current = initial;

    const acceptStage = (result: ReductionStageResult): void => {
      stages.push(result);
      moves.push(...result.moves);
      current = result.finalState;
    };

    try {
      acceptStage(await this.reduction.solveUdCenterPair(current));
      acceptStage(await this.reduction.separateUdCenters(current));
      acceptStage(await this.reduction.groupFbCenters(current));
      acceptStage(await this.reduction.solveRemainingCenters(current));
      acceptStage(await this.reduction.pairWings(current));
      acceptStage(await this.reduction.correctParity(current));
    } catch (error) {
      throw new FourByFourSolverError(
        `4×4 reduction failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    let finish: SolverResult;
    try {
      finish = await this.finisher.solve(current);
    } catch (error) {
      throw new FourByFourSolverError(
        `4×4 reduced-state finish failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    moves.push(...finish.moves);

    const verificationStart = performance.now();
    const verification = verifySolution(initial, moves);
    const finalVerificationMs = performance.now() - verificationStart;
    if (!verification.valid) {
      throw new FourByFourSolverError(
        `The composed 4×4 solution was rejected by original-state replay: ${verification.failure}`,
      );
    }

    return {
      moves,
      verification,
      statistics: {
        preparationMs: stages.reduce(
          (total, stage) => total + stage.statistics.preparationMs,
          finish.statistics.preparationMs,
        ),
        searchMs: stages.reduce(
          (total, stage) => total + stage.statistics.searchMs,
          finish.statistics.searchMs,
        ),
        verificationMs: stages.reduce(
          (total, stage) => total + stage.statistics.verificationMs,
          finish.statistics.verificationMs + finalVerificationMs,
        ),
        totalMs: performance.now() - totalStart,
        solutionLength: moves.length,
        effort: 'verified 4×4 reduction · full 3×3 effort',
      },
    };
  }

  dispose(): void {
    this.reduction.dispose();
    this.finisher.dispose();
  }
}
