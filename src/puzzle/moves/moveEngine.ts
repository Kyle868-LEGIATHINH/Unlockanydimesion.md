import {
  multiplyOrientations,
  normalizeQuarterTurns,
  rotationOrientation,
} from '../core/orientation';
import { hasSquareCrossSection } from '../core/puzzleProfile';
import type {
  Axis,
  PuzzleDimensions,
  PuzzleMove,
  PuzzleState,
  QuarterTurns,
  Vector3Int,
} from '../core/types';
import { assertValidPuzzleState } from '../validation/validatePuzzle';

export class IllegalMoveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IllegalMoveError';
  }
}

export function axisLength(dimensions: PuzzleDimensions, axis: Axis): number {
  return dimensions[axis];
}

export function supportsQuarterTurn(
  dimensions: PuzzleDimensions,
  axis: Axis,
): boolean {
  return hasSquareCrossSection(dimensions, axis);
}

export function canonicalMove(move: PuzzleMove): PuzzleMove {
  const normalizedTurns = normalizeQuarterTurns(move.quarterTurns);
  if (normalizedTurns === 0) throw new IllegalMoveError('A move must rotate at least one quarter turn.');
  const layers = [...new Set(move.layers)].sort((left, right) => left - right);
  if (layers.length === 0) throw new IllegalMoveError('A move must select at least one layer.');
  return { axis: move.axis, layers, quarterTurns: normalizedTurns };
}

export function validateMove(state: PuzzleState, input: PuzzleMove): PuzzleMove {
  const move = canonicalMove(input);
  const length = axisLength(state.dimensions, move.axis);
  for (const layer of move.layers) {
    if (!Number.isInteger(layer) || layer < 0 || layer >= length) {
      throw new IllegalMoveError(
        `Layer ${layer} is outside ${move.axis.toUpperCase()} range 0…${length - 1}.`,
      );
    }
  }
  if (Math.abs(move.quarterTurns) === 1 && !supportsQuarterTurn(state.dimensions, move.axis)) {
    throw new IllegalMoveError(
      `${move.axis.toUpperCase()} quarter-turns require an equal perpendicular cross-section; `
      + `${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z} only permits a half-turn on this axis.`,
    );
  }
  return move;
}

function rotatePositionPositive(
  position: Vector3Int,
  dimensions: PuzzleDimensions,
  axis: Axis,
): Vector3Int {
  if (axis === 'x') {
    return { x: position.x, y: dimensions.y - 1 - position.z, z: position.y };
  }
  if (axis === 'y') {
    return { x: position.z, y: position.y, z: dimensions.z - 1 - position.x };
  }
  return { x: dimensions.x - 1 - position.y, y: position.x, z: position.z };
}

export function rotatePosition(
  position: Vector3Int,
  dimensions: PuzzleDimensions,
  axis: Axis,
  turns: QuarterTurns,
): Vector3Int {
  if (Math.abs(turns) === 2) {
    if (axis === 'x') {
      return {
        x: position.x,
        y: dimensions.y - 1 - position.y,
        z: dimensions.z - 1 - position.z,
      };
    }
    if (axis === 'y') {
      return {
        x: dimensions.x - 1 - position.x,
        y: position.y,
        z: dimensions.z - 1 - position.z,
      };
    }
    return {
      x: dimensions.x - 1 - position.x,
      y: dimensions.y - 1 - position.y,
      z: position.z,
    };
  }
  const repetitions = turns === -1 ? 3 : Math.abs(turns);
  let result = { ...position };
  for (let index = 0; index < repetitions; index += 1) {
    result = rotatePositionPositive(result, dimensions, axis);
  }
  return result;
}

export function applyMove(state: PuzzleState, input: PuzzleMove): PuzzleState {
  const move = validateMove(state, input);
  const selectedLayers = new Set(move.layers);
  const rotation = rotationOrientation(move.axis, move.quarterTurns);

  const result: PuzzleState = {
    dimensions: state.dimensions,
    revision: state.revision + 1,
    cubies: state.cubies.map((cubie) => {
      if (!selectedLayers.has(cubie.position[move.axis])) return cubie;
      return {
        ...cubie,
        position: rotatePosition(
          cubie.position,
          state.dimensions,
          move.axis,
          move.quarterTurns,
        ),
        orientation: multiplyOrientations(rotation, cubie.orientation),
      };
    }),
  };

  assertValidPuzzleState(result);
  return result;
}

export function applyMoves(state: PuzzleState, moves: readonly PuzzleMove[]): PuzzleState {
  return moves.reduce((current, move) => applyMove(current, move), state);
}

export function inverseMove(move: PuzzleMove): PuzzleMove {
  const inverseTurns: QuarterTurns = Math.abs(move.quarterTurns) === 2
    ? 2
    : (move.quarterTurns * -1) as QuarterTurns;
  return { ...move, layers: [...move.layers], quarterTurns: inverseTurns };
}

export function inverseMoves(moves: readonly PuzzleMove[]): PuzzleMove[] {
  return [...moves].reverse().map(inverseMove);
}
