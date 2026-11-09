import type { Face, PuzzleDimensions, PuzzleMove, QuarterTurns } from '../core/types';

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

  constructor(token: string, tokenIndex: number, detail?: string) {
    super(`Unsupported move “${token}” at token ${tokenIndex + 1}${detail ? `: ${detail}` : '.'}`);
    this.name = 'NotationError';
    this.token = token;
    this.tokenIndex = tokenIndex;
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
  const tokens = algorithm.trim() ? algorithm.trim().split(/\s+/) : [];
  return tokens.map((token, tokenIndex) => {
    const faceMatch = /^([URFDLB])(2|')?$/.exec(token);
    if (faceMatch) {
      return faceMove(
        faceMatch[1] as Face,
        (faceMatch[2] ?? '') as '' | "'" | '2',
        dimensions,
      );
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
    throw new NotationError(token, tokenIndex, 'use face notation or X[0,1] generic notation');
  });
}

function sameLayers(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((layer, index) => layer === right[index]);
}

export function formatMove(move: PuzzleMove, dimensions: PuzzleDimensions): string {
  for (const [face, definition] of Object.entries(FACE_MOVES) as [Face, FaceMoveDefinition][]) {
    const layer = definition.boundary === 'min' ? 0 : dimensions[definition.axis] - 1;
    if (move.axis !== definition.axis || !sameLayers(move.layers, [layer])) continue;
    if (Math.abs(move.quarterTurns) === 2) return `${face}2`;
    return move.quarterTurns === definition.clockwise ? face : `${face}'`;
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
