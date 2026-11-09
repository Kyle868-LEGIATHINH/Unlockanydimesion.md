import type { Move as SolverMove } from '@turnwise/cube-solver';
import type { CornerState } from './cornerState';

export interface TwoByTwoSolveRequest {
  readonly id: number;
  readonly corners: CornerState;
}

export interface TwoByTwoSolveSuccess {
  readonly id: number;
  readonly ok: true;
  readonly moves: readonly SolverMove[];
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly tableStates: number;
  readonly maxTableDepth: number;
}

export interface TwoByTwoSolveFailure {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type TwoByTwoSolveResponse = TwoByTwoSolveSuccess | TwoByTwoSolveFailure;
