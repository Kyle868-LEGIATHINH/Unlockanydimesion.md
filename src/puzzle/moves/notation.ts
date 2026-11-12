import type {
  Axis,
  Face,
  PuzzleDimensions,
  PuzzleMove,
  PuzzleState,
  QuarterTurns,
} from '../core/types';
import { validateMove } from './moveEngine';

interface FaceMoveDefinition {
  readonly axis: 'x' | 'y' | 'z';
  readonly boundary: 'min' | 'max';
  readonly clockwise: 1 | -1;
}

const FACE_MOVES: Readonly<Record<Face, FaceMoveDefinition>> = {
  U: { axis: 'y', boundary: 'max', clockwise: -1 },
  R: { axis: 'x', boundary: 'max', clockwise: -1 },
  F: { axis: 'z', boundary: 'max', clockwise: -1 },
  D: { axis: 'y', boundary: 'min', clockwise: 1 },
  L: { axis: 'x', boundary: 'min', clockwise: 1 },
  B: { axis: 'z', boundary: 'min', clockwise: 1 },
};

export class NotationError extends Error {
  readonly token: string;
  readonly tokenIndex: number;
  readonly characterIndex: number;

  constructor(token: string, tokenIndex: number, characterIndex: number, detail?: string) {
    super(
      `Unsupported move “${token}” at token ${tokenIndex + 1}, character ${characterIndex + 1}${detail ? `: ${detail}` : '.'}`,
    );
    this.name = 'NotationError';
    this.token = token;
    this.tokenIndex = tokenIndex;
    this.characterIndex = characterIndex;
  }
}

function suffixTurns(clockwise: 1 | -1, suffix: string): QuarterTurns {
  if (suffix === '2') return 2;
  return (suffix === "'" ? -clockwise : clockwise) as QuarterTurns;
}

export function faceMove(
  face: Face,
  suffix: '' | "'" | '2',
  dimensions: PuzzleDimensions,
): PuzzleMove {
  const definition = FACE_MOVES[face];
  return {
    axis: definition.axis,
    layers: [definition.boundary === 'min' ? 0 : dimensions[definition.axis] - 1],
    quarterTurns: suffixTurns(definition.clockwise, suffix),
  };
}

export function parseAlgorithm(
  algorithm: string,
  dimensions: PuzzleDimensions,
): PuzzleMove[] {
  const tokens = [...algorithm.matchAll(/\S+/g)].map((match) => ({
    token: match[0],
    characterIndex: match.index,
  }));
  return tokens.map(({ token, characterIndex }, tokenIndex) => {
    const faceMatch = /^([URFDLB])(2|')?$/.exec(token);
    if (faceMatch) {
      return faceMove(
        faceMatch[1] as Face,
        (faceMatch[2] ?? '') as '' | "'" | '2',
        dimensions,
      );
    }

    const wideMatch = /^(\d+)?([URFDLB])w(2|')?$/.exec(token);
    if (wideMatch) {
      const face = wideMatch[2] as Face;
      const definition = FACE_MOVES[face];
      const width = wideMatch[1] ? Number(wideMatch[1]) : 2;
      const axisLength = dimensions[definition.axis];
      if (!Number.isInteger(width) || width < 2 || width > axisLength) {
        throw new NotationError(
          token,
          tokenIndex,
          characterIndex,
          `wide-turn width must be 2…${axisLength} on ${definition.axis.toUpperCase()}`,
        );
      }
      const layers = definition.boundary === 'min'
        ? Array.from({ length: width }, (_, index) => index)
        : Array.from({ length: width }, (_, index) => axisLength - width + index);
      return {
        axis: definition.axis,
        layers,
        quarterTurns: suffixTurns(definition.clockwise, wideMatch[3] ?? ''),
      };
    }

    const rotationMatch = /^([xyz])(2|')?$/.exec(token);
    if (rotationMatch) {
      const axis = rotationMatch[1] as Axis;
      return {
        axis,
        layers: Array.from({ length: dimensions[axis] }, (_, index) => index),
        quarterTurns: suffixTurns(-1, rotationMatch[2] ?? ''),
      };
    }

    const sliceMatch = /^([MES])(2|')?$/.exec(token);
    if (sliceMatch) {
      const definitions: Record<'M' | 'E' | 'S', { axis: Axis; clockwise: -1 | 1 }> = {
        M: { axis: 'x', clockwise: 1 },
        E: { axis: 'y', clockwise: 1 },
        S: { axis: 'z', clockwise: -1 },
      };
      const definition = definitions[sliceMatch[1] as 'M' | 'E' | 'S'];
      const length = dimensions[definition.axis];
      if (length < 3 || length % 2 === 0) {
        throw new NotationError(
          token,
          tokenIndex,
          characterIndex,
          `${sliceMatch[1]} requires one unambiguous middle layer on an odd dimension`,
        );
      }
      return {
        axis: definition.axis,
        layers: [Math.floor(length / 2)],
        quarterTurns: suffixTurns(definition.clockwise, sliceMatch[2] ?? ''),
      };
    }

    const genericMatch = /^([XYZ])\[(\d+(?:,\d+)*)\](2|')?$/.exec(token);
    if (genericMatch) {
      const suffix = genericMatch[3] ?? '';
      return {
        axis: genericMatch[1].toLowerCase() as 'x' | 'y' | 'z',
        layers: genericMatch[2].split(',').map(Number),
        quarterTurns: suffix === '2' ? 2 : suffix === "'" ? -1 : 1,
      };
    }
    throw new NotationError(
      token,
      tokenIndex,
      characterIndex,
      'use face, wide, rotation, middle-slice, or X[0,1] explicit-layer notation',
    );
  });
}

function sameLayers(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((layer, index) => layer === right[index]);
}

export function formatMove(move: PuzzleMove, dimensions: PuzzleDimensions): string {
  const allLayers = Array.from(
    { length: dimensions[move.axis] },
    (_, index) => index,
  );
  if (sameLayers(move.layers, allLayers)) {
    const suffix = Math.abs(move.quarterTurns) === 2
      ? '2'
      : move.quarterTurns === -1
        ? ''
        : "'";
    return `${move.axis}${suffix}`;
  }

  for (const [face, definition] of Object.entries(FACE_MOVES) as [Face, FaceMoveDefinition][]) {
    const layer = definition.boundary === 'min' ? 0 : dimensions[definition.axis] - 1;
    if (move.axis !== definition.axis || !sameLayers(move.layers, [layer])) continue;
    if (Math.abs(move.quarterTurns) === 2) return `${face}2`;
    return move.quarterTurns === definition.clockwise ? face : `${face}'`;
  }

  for (const [face, definition] of Object.entries(FACE_MOVES) as [Face, FaceMoveDefinition][]) {
    if (move.axis !== definition.axis || move.layers.length < 2) continue;
    const length = dimensions[move.axis];
    const expected = definition.boundary === 'min'
      ? Array.from({ length: move.layers.length }, (_, index) => index)
      : Array.from(
        { length: move.layers.length },
        (_, index) => length - move.layers.length + index,
      );
    if (!sameLayers(move.layers, expected)) continue;
    const suffix = Math.abs(move.quarterTurns) === 2
      ? '2'
      : move.quarterTurns === definition.clockwise
        ? ''
        : "'";
    const width = move.layers.length === 2 ? '' : String(move.layers.length);
    return `${width}${face}w${suffix}`;
  }

  const suffix = Math.abs(move.quarterTurns) === 2 ? '2' : move.quarterTurns === -1 ? "'" : '';
  return `${move.axis.toUpperCase()}[${move.layers.join(',')}]${suffix}`;
}

export function formatAlgorithm(
  moves: readonly PuzzleMove[],
  dimensions: PuzzleDimensions,
): string {
  return moves.map((move) => formatMove(move, dimensions)).join(' ');
}

export interface ValidatedAlgorithm {
  readonly moves: readonly PuzzleMove[];
  readonly normalized: string;
}

/** Parse and validate the entire sequence without mutating puzzle state. */
export function parseAndValidateAlgorithm(
  algorithm: string,
  state: PuzzleState,
): ValidatedAlgorithm {
  const parsed = parseAlgorithm(algorithm, state.dimensions);
  const moves = parsed.map((move) => validateMove(state, move));
  return {
    moves,
    normalized: formatAlgorithm(moves, state.dimensions),
  };
}
