import {
  cubieAt,
  stickerColorOnWorldFace,
  worldFaceOfSticker,
} from '../../core/state';
import { pieceKindForCubie, solvedCoordinateFromCubieId } from '../../core/pieceClassification';
import type {
  Cubie,
  Face,
  PuzzleState,
  Vector3Int,
} from '../../core/types';

export type FourByFourPieceKind = 'corner' | 'wing' | 'center';

export interface CenterObservation {
  readonly cubieId: string;
  readonly color: Face;
  readonly face: Face;
  readonly position: Vector3Int;
}

export interface WingObservation {
  readonly cubieId: string;
  readonly piece: string;
  readonly slot: string;
  readonly colorsByFace: Readonly<Partial<Record<Face, Face>>>;
  readonly position: Vector3Int;
}

export interface CornerObservation {
  readonly cubieId: string;
  readonly piece: string;
  readonly slot: string;
  readonly colorsByFace: Readonly<Partial<Record<Face, Face>>>;
  readonly position: Vector3Int;
}

export interface FourByFourAnalysis {
  readonly valid: boolean;
  readonly issues: readonly string[];
  readonly centers: readonly CenterObservation[];
  readonly wings: readonly WingObservation[];
  readonly corners: readonly CornerObservation[];
  readonly centersSolved: boolean;
  readonly pairedEdgeCount: number;
  readonly edgesPaired: boolean;
  readonly reductionReady: boolean;
}

const FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_RANK = new Map(FACE_ORDER.map((face, index) => [face, index]));

function faceSetKey(faces: readonly Face[]): string {
  return [...faces]
    .sort((left, right) => FACE_RANK.get(left)! - FACE_RANK.get(right)!)
    .join('');
}

function colorMap(cubie: Cubie): Readonly<Partial<Record<Face, Face>>> {
  return Object.fromEntries(cubie.stickers.map((sticker) => {
    const worldFace = worldFaceOfSticker(cubie, sticker.localFace);
    if (!worldFace) throw new Error(`Cubie ${cubie.id} has an invalid sticker orientation.`);
    return [worldFace, sticker.color];
  }));
}

function boundaryFaces(position: Vector3Int): Face[] {
  const faces: Face[] = [];
  if (position.y === 3) faces.push('U');
  if (position.x === 3) faces.push('R');
  if (position.z === 3) faces.push('F');
  if (position.y === 0) faces.push('D');
  if (position.x === 0) faces.push('L');
  if (position.z === 0) faces.push('B');
  return faces;
}

function classifyCubie(cubie: Cubie): FourByFourPieceKind | undefined {
  const kind = pieceKindForCubie(cubie);
  if (kind === 'corner' || kind === 'center') return kind;
  if (kind === 'edge') return 'wing';
  return undefined;
}

function countValues(values: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return counts;
}

export function analyzeFourByFour(state: PuzzleState): FourByFourAnalysis {
  const issues: string[] = [];
  if (state.dimensions.x !== 4 || state.dimensions.y !== 4 || state.dimensions.z !== 4) {
    return {
      valid: false,
      issues: [`Expected 4×4×4; received ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`],
      centers: [],
      wings: [],
      corners: [],
      centersSolved: false,
      pairedEdgeCount: 0,
      edgesPaired: false,
      reductionReady: false,
    };
  }

  const centers: CenterObservation[] = [];
  const wings: WingObservation[] = [];
  const corners: CornerObservation[] = [];
  state.cubies.forEach((cubie) => {
    const kind = classifyCubie(cubie);
    const slotFaces = boundaryFaces(cubie.position);
    const colors = colorMap(cubie);
    const solved = solvedCoordinateFromCubieId(cubie.id);
    if (!kind || !solved) {
      issues.push(`Cubie ${cubie.id} cannot be classified.`);
      return;
    }
    if (kind === 'center') {
      if (slotFaces.length !== 1 || cubie.stickers.length !== 1) {
        issues.push(`Center ${cubie.id} is not in a center slot.`);
        return;
      }
      centers.push({
        cubieId: cubie.id,
        color: cubie.stickers[0].color,
        face: slotFaces[0],
        position: cubie.position,
      });
      return;
    }

    const piece = faceSetKey(cubie.stickers.map((sticker) => sticker.color));
    const slot = faceSetKey(slotFaces);
    if (kind === 'wing') {
      if (slotFaces.length !== 2) issues.push(`Wing ${cubie.id} is not in an edge slot.`);
      wings.push({ cubieId: cubie.id, piece, slot, colorsByFace: colors, position: cubie.position });
    } else {
      if (slotFaces.length !== 3) issues.push(`Corner ${cubie.id} is not in a corner slot.`);
      corners.push({ cubieId: cubie.id, piece, slot, colorsByFace: colors, position: cubie.position });
    }
  });

  if (centers.length !== 24) issues.push(`Expected 24 centers; found ${centers.length}.`);
  if (wings.length !== 24) issues.push(`Expected 24 wings; found ${wings.length}.`);
  if (corners.length !== 8) issues.push(`Expected 8 corners; found ${corners.length}.`);

  const centerColorCounts = countValues(centers.map((center) => center.color));
  FACE_ORDER.forEach((face) => {
    if (centerColorCounts.get(face) !== 4) {
      issues.push(`Center color ${face} occurs ${centerColorCounts.get(face) ?? 0} times instead of 4.`);
    }
  });
  const wingPieceCounts = countValues(wings.map((wing) => wing.piece));
  if (wingPieceCounts.size !== 12 || [...wingPieceCounts.values()].some((count) => count !== 2)) {
    issues.push('Wing identities must contain exactly two pieces for each of 12 color pairs.');
  }
  const cornerPieceCounts = countValues(corners.map((corner) => corner.piece));
  if (cornerPieceCounts.size !== 8 || [...cornerPieceCounts.values()].some((count) => count !== 1)) {
    issues.push('Corner identities must contain each of 8 color triples exactly once.');
  }

  const centersSolved = centers.length === 24
    && centers.every((center) => center.color === center.face);
  const wingsBySlot = new Map<string, WingObservation[]>();
  wings.forEach((wing) => {
    const group = wingsBySlot.get(wing.slot) ?? [];
    group.push(wing);
    wingsBySlot.set(wing.slot, group);
  });
  let pairedEdgeCount = 0;
  for (const group of wingsBySlot.values()) {
    if (group.length !== 2 || group[0].piece !== group[1].piece) continue;
    const faces = Object.keys(group[0].colorsByFace) as Face[];
    if (faces.every((face) => group[0].colorsByFace[face] === group[1].colorsByFace[face])) {
      pairedEdgeCount += 1;
    }
  }
  const edgesPaired = wingsBySlot.size === 12 && pairedEdgeCount === 12;
  return {
    valid: issues.length === 0,
    issues,
    centers,
    wings,
    corners,
    centersSolved,
    pairedEdgeCount,
    edgesPaired,
    reductionReady: issues.length === 0 && centersSolved && edgesPaired,
  };
}

function sourceCoordinate(face: Face, row: number, column: number): Vector3Int {
  const mapIndex = (index: number) => index === 0 ? 0 : index === 2 ? 3 : 1;
  const mappedRow = mapIndex(row);
  const mappedColumn = mapIndex(column);
  if (face === 'U') return { x: mappedColumn, y: 3, z: mappedRow };
  if (face === 'R') return { x: 3, y: 3 - mappedRow, z: 3 - mappedColumn };
  if (face === 'F') return { x: mappedColumn, y: 3 - mappedRow, z: 3 };
  if (face === 'D') return { x: mappedColumn, y: 0, z: 3 - mappedRow };
  if (face === 'L') return { x: 0, y: 3 - mappedRow, z: mappedColumn };
  return { x: 3 - mappedColumn, y: 3 - mappedRow, z: 0 };
}

export function toReducedFaceletString(state: PuzzleState): string {
  const analysis = analyzeFourByFour(state);
  if (!analysis.valid) throw new Error(`Invalid 4×4 state: ${analysis.issues[0]}`);
  if (!analysis.reductionReady) {
    throw new Error(
      `4×4 state is not reduction-ready: centers ${analysis.centersSolved ? 'solved' : 'unsolved'}, edges ${analysis.pairedEdgeCount}/12 paired.`,
    );
  }

  let result = '';
  for (const face of FACE_ORDER) {
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        if (row === 1 && column === 1) {
          result += face;
          continue;
        }
        const position = sourceCoordinate(face, row, column);
        const cubie = cubieAt(state, position);
        const color = cubie ? stickerColorOnWorldFace(cubie, face) : undefined;
        if (!color) {
          throw new Error(
            `Reduced facelet ${face}[${row},${column}] has no outward sticker at ${position.x},${position.y},${position.z}.`,
          );
        }
        result += color;
      }
    }
  }
  return result;
}
