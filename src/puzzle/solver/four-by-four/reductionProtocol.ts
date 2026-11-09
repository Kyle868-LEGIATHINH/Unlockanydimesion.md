import type { FourByFourCoordinates } from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';

export interface CenterPairRequest {
  readonly id: number;
  readonly type: 'solve-ud-center-pair';
  readonly coordinates: FourByFourCoordinates;
}

export interface CenterPairSuccess {
  readonly id: number;
  readonly ok: true;
  readonly moves: readonly FourByFourMoveName[];
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly visitedStates: number;
  readonly maxTableDepth: number;
  readonly initialDistance: number;
}

export interface CenterPairFailure {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type CenterPairResponse = CenterPairSuccess | CenterPairFailure;
