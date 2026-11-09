import type { Axis, Face, Orientation, QuarterTurns, Vector3Int } from './types';

export const IDENTITY_ORIENTATION: Orientation = [
  1, 0, 0,
  0, 1, 0,
  0, 0, 1,
];

export const FACE_VECTORS: Readonly<Record<Face, Vector3Int>> = {
  U: { x: 0, y: 1, z: 0 },
  R: { x: 1, y: 0, z: 0 },
  F: { x: 0, y: 0, z: 1 },
  D: { x: 0, y: -1, z: 0 },
  L: { x: -1, y: 0, z: 0 },
  B: { x: 0, y: 0, z: -1 },
};

const VECTOR_FACES = new Map<string, Face>(
  Object.entries(FACE_VECTORS).map(([face, vector]) => [vectorKey(vector), face as Face]),
);

export function vectorKey(vector: Vector3Int): string {
  return `${vector.x},${vector.y},${vector.z}`;
}

export function multiplyOrientations(left: Orientation, right: Orientation): Orientation {
  const result = new Array<number>(9).fill(0);
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      for (let inner = 0; inner < 3; inner += 1) {
        result[row * 3 + column] += left[row * 3 + inner] * right[inner * 3 + column];
      }
    }
  }
  return result as unknown as Orientation;
}

export function transformVector(
  orientation: Orientation,
  vector: Vector3Int,
): Vector3Int {
  return {
    x: orientation[0] * vector.x + orientation[1] * vector.y + orientation[2] * vector.z,
    y: orientation[3] * vector.x + orientation[4] * vector.y + orientation[5] * vector.z,
    z: orientation[6] * vector.x + orientation[7] * vector.y + orientation[8] * vector.z,
  };
}

export function faceFromVector(vector: Vector3Int): Face | undefined {
  return VECTOR_FACES.get(vectorKey(vector));
}

export function normalizeQuarterTurns(turns: number): QuarterTurns | 0 {
  const normalized = ((turns % 4) + 4) % 4;
  if (normalized === 0) return 0;
  if (normalized === 1) return 1;
  if (normalized === 2) return 2;
  return -1;
}

export function rotationOrientation(axis: Axis, turns: QuarterTurns): Orientation {
  const single: Record<Axis, Orientation> = {
    x: [
      1, 0, 0,
      0, 0, -1,
      0, 1, 0,
    ],
    y: [
      0, 0, 1,
      0, 1, 0,
      -1, 0, 0,
    ],
    z: [
      0, -1, 0,
      1, 0, 0,
      0, 0, 1,
    ],
  };

  const repetitions = turns === -1 ? 3 : Math.abs(turns);
  let result = IDENTITY_ORIENTATION;
  for (let index = 0; index < repetitions; index += 1) {
    result = multiplyOrientations(single[axis], result);
  }
  return result;
}

export function orientationDeterminant(matrix: Orientation): number {
  return (
    matrix[0] * (matrix[4] * matrix[8] - matrix[5] * matrix[7])
    - matrix[1] * (matrix[3] * matrix[8] - matrix[5] * matrix[6])
    + matrix[2] * (matrix[3] * matrix[7] - matrix[4] * matrix[6])
  );
}

export function isDiscreteOrientation(matrix: Orientation): boolean {
  if (matrix.some((value) => value !== -1 && value !== 0 && value !== 1)) return false;
  if (orientationDeterminant(matrix) !== 1) return false;

  for (let index = 0; index < 3; index += 1) {
    const rowMagnitude = matrix[index * 3] ** 2
      + matrix[index * 3 + 1] ** 2
      + matrix[index * 3 + 2] ** 2;
    const columnMagnitude = matrix[index] ** 2
      + matrix[index + 3] ** 2
      + matrix[index + 6] ** 2;
    if (rowMagnitude !== 1 || columnMagnitude !== 1) return false;
  }
  return true;
}

export function orientationKey(orientation: Orientation): string {
  return orientation.join(',');
}
