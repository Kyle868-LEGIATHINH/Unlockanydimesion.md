import type { Cubie, PuzzleState, Vector3Int } from './types';

export type CubePieceKind = 'corner' | 'edge' | 'center' | 'unsupported';

export interface CubePieceObservation {
  readonly cubieId: string;
  readonly kind: CubePieceKind;
  readonly solvedCoordinate?: Vector3Int;
  readonly edgeOrbit?: number;
  readonly centerOrbit?: readonly [number, number];
}

export interface UniformCubePieceAnalysis {
  readonly valid: boolean;
  readonly size: number;
  readonly issues: readonly string[];
  readonly pieces: readonly CubePieceObservation[];
  readonly counts: Readonly<Record<'corner' | 'edge' | 'center' | 'unsupported', number>>;
  readonly edgeOrbitCounts: ReadonlyMap<number, number>;
  readonly centerOrbitCounts: ReadonlyMap<string, number>;
}

export function pieceKindForCubie(cubie: Cubie): CubePieceKind {
  if (cubie.stickers.length === 3) return 'corner';
  if (cubie.stickers.length === 2) return 'edge';
  if (cubie.stickers.length === 1) return 'center';
  return 'unsupported';
}

export function solvedCoordinateFromCubieId(id: string): Vector3Int | undefined {
  const match = /^c:(\d+):(\d+):(\d+)$/.exec(id);
  if (!match) return undefined;
  return { x: Number(match[1]), y: Number(match[2]), z: Number(match[3]) };
}

function interiorValues(coordinate: Vector3Int, size: number): number[] {
  return [coordinate.x, coordinate.y, coordinate.z]
    .filter((value) => value !== 0 && value !== size - 1);
}

function orbitOffset(value: number, size: number): number {
  return Math.min(value - 1, size - 2 - value);
}

export function analyzeUniformCubePieces(state: PuzzleState): UniformCubePieceAnalysis {
  const { dimensions } = state;
  if (dimensions.x !== dimensions.y || dimensions.y !== dimensions.z || dimensions.x < 2) {
    return {
      valid: false,
      size: dimensions.x,
      issues: [`Expected a uniform cube of size 2 or greater; received ${dimensions.x}×${dimensions.y}×${dimensions.z}.`],
      pieces: [],
      counts: { corner: 0, edge: 0, center: 0, unsupported: 0 },
      edgeOrbitCounts: new Map(),
      centerOrbitCounts: new Map(),
    };
  }

  const size = dimensions.x;
  const issues: string[] = [];
  const counts = { corner: 0, edge: 0, center: 0, unsupported: 0 };
  const edgeOrbitCounts = new Map<number, number>();
  const centerOrbitCounts = new Map<string, number>();
  const pieces = state.cubies.map((cubie): CubePieceObservation => {
    const kind = pieceKindForCubie(cubie);
    counts[kind] += 1;
    const solvedCoordinate = solvedCoordinateFromCubieId(cubie.id);
    if (!solvedCoordinate) {
      issues.push(`Cubie ${cubie.id} has no parseable solved coordinate.`);
      return { cubieId: cubie.id, kind };
    }
    const interior = interiorValues(solvedCoordinate, size);
    if (kind === 'edge') {
      if (interior.length !== 1) {
        issues.push(`Edge ${cubie.id} has ${interior.length} interior coordinates instead of 1.`);
        return { cubieId: cubie.id, kind, solvedCoordinate };
      }
      const edgeOrbit = orbitOffset(interior[0], size);
      edgeOrbitCounts.set(edgeOrbit, (edgeOrbitCounts.get(edgeOrbit) ?? 0) + 1);
      return { cubieId: cubie.id, kind, solvedCoordinate, edgeOrbit };
    }
    if (kind === 'center') {
      if (interior.length !== 2) {
        issues.push(`Center ${cubie.id} has ${interior.length} interior coordinates instead of 2.`);
        return { cubieId: cubie.id, kind, solvedCoordinate };
      }
      const centerOrbit = interior
        .map((value) => orbitOffset(value, size))
        .sort((left, right) => left - right) as [number, number];
      const key = centerOrbit.join(':');
      centerOrbitCounts.set(key, (centerOrbitCounts.get(key) ?? 0) + 1);
      return { cubieId: cubie.id, kind, solvedCoordinate, centerOrbit };
    }
    return { cubieId: cubie.id, kind, solvedCoordinate };
  });

  const expected = {
    corner: 8,
    edge: 12 * Math.max(0, size - 2),
    center: 6 * Math.max(0, size - 2) ** 2,
  };
  for (const kind of ['corner', 'edge', 'center'] as const) {
    if (counts[kind] !== expected[kind]) {
      issues.push(`Expected ${expected[kind]} ${kind} pieces; found ${counts[kind]}.`);
    }
  }
  if (counts.unsupported !== 0) {
    issues.push(`Found ${counts.unsupported} unsupported visible pieces.`);
  }
  return {
    valid: issues.length === 0,
    size,
    issues,
    pieces,
    counts,
    edgeOrbitCounts,
    centerOrbitCounts,
  };
}
