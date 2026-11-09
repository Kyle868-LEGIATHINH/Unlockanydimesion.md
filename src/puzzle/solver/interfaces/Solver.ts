import type { PuzzleMove, PuzzleState } from '../../core/types';
import type { SolutionVerification } from '../../validation/verifySolution';

export type SolverCapability = 'supported' | 'unsupported' | 'planned';

export interface SolverDescriptor {
  readonly id: string;
  readonly name: string;
  readonly method: string;
  readonly capability: SolverCapability;
  readonly dimensions: string;
}

export interface SolverStatistics {
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly verificationMs: number;
  readonly totalMs: number;
  readonly solutionLength: number;
  readonly effort: string;
}

export interface SolverResult {
  readonly moves: readonly PuzzleMove[];
  readonly verification: SolutionVerification;
  readonly statistics: SolverStatistics;
}

export interface PuzzleSolver {
  readonly descriptor: SolverDescriptor;
  supports(state: PuzzleState): boolean;
  solve(state: PuzzleState): Promise<SolverResult>;
  dispose(): void;
}
