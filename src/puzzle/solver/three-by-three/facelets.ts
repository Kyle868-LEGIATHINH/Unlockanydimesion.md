import { cubieAt, stickerColorOnWorldFace } from '../../core/state';
import type { Face, PuzzleState, Vector3Int } from '../../core/types';

const FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

function coordinateForFacelet(face: Face, row: number, column: number): Vector3Int {
  const max = 2;
  if (face === 'U') return { x: column, y: max, z: row };
  if (face === 'R') return { x: max, y: max - row, z: max - column };
  if (face === 'F') return { x: column, y: max - row, z: max };
  if (face === 'D') return { x: column, y: 0, z: max - row };
  if (face === 'L') return { x: 0, y: max - row, z: column };
  return { x: max - column, y: max - row, z: 0 };
}

export function toFaceletString(state: PuzzleState): string {
  if (state.dimensions.x !== 3 || state.dimensions.y !== 3 || state.dimensions.z !== 3) {
    throw new Error('Facelet serialization is currently implemented only for 3×3×3 puzzles.');
  }

  let result = '';
  for (const face of FACE_ORDER) {
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        const position = coordinateForFacelet(face, row, column);
        const cubie = cubieAt(state, position);
        const color = cubie ? stickerColorOnWorldFace(cubie, face) : undefined;
        if (!color) {
          throw new Error(
            `No outward sticker found on ${face}[${row},${column}] at ${position.x},${position.y},${position.z}.`,
          );
        }
        result += color;
      }
    }
  }
  return result;
}
