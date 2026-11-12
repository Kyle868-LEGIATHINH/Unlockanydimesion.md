import type { FourByFourCoordinates } from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import type { ReducedParitySignature } from './reducedParity';

export interface CenterPairRequest {
  readonly id: number;
  readonly type: 'solve-ud-center-pair';
  readonly coordinates: FourByFourCoordinates;
}

export interface CenterSeparationRequest {
  readonly id: number;
  readonly type: 'separate-ud-centers';
  readonly coordinates: FourByFourCoordinates;
}

export interface SideCenterPairRequest {
  readonly id: number;
  readonly type: 'group-fb-centers';
  readonly coordinates: FourByFourCoordinates;
}

export interface RemainingCentersRequest {
  readonly id: number;
  readonly type: 'solve-remaining-centers';
  readonly coordinates: FourByFourCoordinates;
}

export interface WingPairRequest {
  readonly id: number;
  readonly type: 'pair-wings';
  readonly coordinates: FourByFourCoordinates;
}

export interface ParityCorrectionRequest {
  readonly id: number;
  readonly type: 'correct-parity';
  readonly coordinates: FourByFourCoordinates;
}

export type ReductionRequest = CenterPairRequest
  | CenterSeparationRequest
  | SideCenterPairRequest
  | RemainingCentersRequest
  | WingPairRequest
  | ParityCorrectionRequest;

export interface ReductionSuccess {
  readonly id: number;
  readonly ok: true;
  readonly moves: readonly FourByFourMoveName[];
  readonly preparationMs: number;
  readonly searchMs: number;
  readonly visitedStates: number;
  readonly maxDepth: number;
  readonly initialDistance?: number;
  readonly initialPairedEdgeCount?: number;
  readonly pairingMacroCount?: number;
  readonly lastTwoSetupDepth?: number;
  readonly initialParity?: ReducedParitySignature;
  readonly parity?: ReducedParitySignature;
  readonly ollCorrectionApplied?: boolean;
  readonly pllCorrectionApplied?: boolean;
}

export interface ReductionFailure {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
}

export type ReductionResponse = ReductionSuccess | ReductionFailure;
