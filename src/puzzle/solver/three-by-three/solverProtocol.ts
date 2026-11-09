import type { Effort, Move } from '@turnwise/cube-solver';

export interface ThreeByThreeSolveRequest {
  readonly id: number;
  readonly facelets: string;
  readonly effort: Effort;
}

export interface ThreeByThreeSolveSuccess {
  readonly id: number;
  readonly ok: true;
  readonly moves: readonly Move[];
  readonly preparationMs: number;
  readonly searchMs: number;
}

export interface ThreeByThreeSolveFailure {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type ThreeByThreeSolveResponse = ThreeByThreeSolveSuccess | ThreeByThreeSolveFailure;
