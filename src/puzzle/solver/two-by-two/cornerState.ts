import { IDENTITY_ORIENTATION } from '../../core/orientation';
import {
  createSolvedPuzzle,
  cubieAt,
  puzzleStateKey,
  stickerColorOnWorldFace,
} from '../../core/state';
import type {
  Face,
  PuzzleMove,
  PuzzleState,
  Vector3Int,
} from '../../core/types';
import { applyMove, applyMoves } from '../../moves/moveEngine';

export interface CornerState {
  /** Piece index occupying each position in Kociemba corner order. */
  readonly permutation: readonly number[];
  /** Twist at each position: 0, 1, or 2 in Kociemba convention. */
  readonly orientation: readonly number[];
}

interface CornerDefinition {
  readonly name: string;
  readonly coordinate: Vector3Int;
  readonly faces: readonly [Face, Face, Face];
  readonly colors: readonly [Face, Face, Face];
}

/** URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB. */
export const CORNERS: readonly CornerDefinition[] = [
  { name: 'URF', coordinate: { x: 1, y: 1, z: 1 }, faces: ['U', 'R', 'F'], colors: ['U', 'R', 'F'] },
  { name: 'UFL', coordinate: { x: 0, y: 1, z: 1 }, faces: ['U', 'F', 'L'], colors: ['U', 'F', 'L'] },
  { name: 'ULB', coordinate: { x: 0, y: 1, z: 0 }, faces: ['U', 'L', 'B'], colors: ['U', 'L', 'B'] },
  { name: 'UBR', coordinate: { x: 1, y: 1, z: 0 }, faces: ['U', 'B', 'R'], colors: ['U', 'B', 'R'] },
  { name: 'DFR', coordinate: { x: 1, y: 0, z: 1 }, faces: ['D', 'F', 'R'], colors: ['D', 'F', 'R'] },
  { name: 'DLF', coordinate: { x: 0, y: 0, z: 1 }, faces: ['D', 'L', 'F'], colors: ['D', 'L', 'F'] },
  { name: 'DBL', coordinate: { x: 0, y: 0, z: 0 }, faces: ['D', 'B', 'L'], colors: ['D', 'B', 'L'] },
  { name: 'DRB', coordinate: { x: 1, y: 0, z: 0 }, faces: ['D', 'R', 'B'], colors: ['D', 'R', 'B'] },
];

const REFERENCE_CORNER = 6;

export class InvalidTwoByTwoStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTwoByTwoStateError';
  }
}

export function extractCornerState(state: PuzzleState): CornerState {
  if (state.dimensions.x !== state.dimensions.y
    || state.dimensions.y !== state.dimensions.z
    || state.dimensions.x < 2) {
    throw new InvalidTwoByTwoStateError(
      `Expected a uniform cube of size 2 or greater; received ${state.dimensions.x}×${state.dimensions.y}×${state.dimensions.z}.`,
    );
  }

  const maximum = state.dimensions.x - 1;
  const permutation = new Array<number>(8).fill(-1);
  const orientation = new Array<number>(8).fill(-1);
  CORNERS.forEach((position, positionIndex) => {
    const coordinate = {
      x: position.coordinate.x * maximum,
      y: position.coordinate.y * maximum,
      z: position.coordinate.z * maximum,
    };
    const cubie = cubieAt(state, coordinate);
    if (!cubie) {
      throw new InvalidTwoByTwoStateError(`Corner position ${position.name} is empty.`);
    }
    const observed = position.faces.map((face) => stickerColorOnWorldFace(cubie, face));
    if (observed.some((color) => color === undefined)) {
      throw new InvalidTwoByTwoStateError(
        `Corner at ${position.name} does not expose one sticker on each expected face.`,
      );
    }

    const twist = observed.findIndex((color) => color === 'U' || color === 'D');
    if (twist < 0) {
      throw new InvalidTwoByTwoStateError(`Corner at ${position.name} has no U/D sticker.`);
    }
    const second = observed[(twist + 1) % 3];
    const third = observed[(twist + 2) % 3];
    const pieceIndex = CORNERS.findIndex(
      (piece) => piece.colors[1] === second && piece.colors[2] === third,
    );
    if (pieceIndex < 0) {
      throw new InvalidTwoByTwoStateError(
        `Corner at ${position.name} has an impossible sticker order ${observed.join('')}.`,
      );
    }
    permutation[positionIndex] = pieceIndex;
    orientation[positionIndex] = twist % 3;
  });

  if (new Set(permutation).size !== 8) {
    throw new InvalidTwoByTwoStateError('A corner piece appears more than once.');
  }
  const twistSum = orientation.reduce((total, twist) => total + twist, 0);
  if (twistSum % 3 !== 0) {
    throw new InvalidTwoByTwoStateError(
      `Corner twist sum is ${twistSum % 3}; a reachable 2×2 state requires zero modulo 3.`,
    );
  }
  return { permutation, orientation };
}

export function composeCornerState(state: CornerState, move: CornerState): CornerState {
  const permutation = new Array<number>(8);
  const orientation = new Array<number>(8);
  for (let position = 0; position < 8; position += 1) {
    const source = move.permutation[position];
    permutation[position] = state.permutation[source];
    orientation[position] = (state.orientation[source] + move.orientation[position]) % 3;
  }
  return { permutation, orientation };
}

function wholeRotation(axis: 'x' | 'y' | 'z', quarterTurns: -1 | 1): PuzzleMove {
  return { axis, layers: [0, 1], quarterTurns };
}

function createCubeOrientations(): readonly (readonly PuzzleMove[])[] {
  const solved = createSolvedPuzzle({ x: 2, y: 2, z: 2 });
  const generators = [
    wholeRotation('x', 1),
    wholeRotation('x', -1),
    wholeRotation('y', 1),
    wholeRotation('y', -1),
    wholeRotation('z', 1),
    wholeRotation('z', -1),
  ];
  const queue: Array<{ state: PuzzleState; moves: readonly PuzzleMove[] }> = [
    { state: solved, moves: [] },
  ];
  const seen = new Set([puzzleStateKey(solved)]);
  const result: Array<readonly PuzzleMove[]> = [];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    result.push(current.moves);
    for (const move of generators) {
      const nextState = applyMove(current.state, move);
      const key = puzzleStateKey(nextState);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: nextState, moves: [...current.moves, move] });
    }
  }
  if (result.length !== 24) {
    throw new Error(`Cube orientation generation produced ${result.length} states instead of 24.`);
  }
  return result;
}

export const CUBE_ORIENTATION_MOVES = createCubeOrientations();

export interface NormalizedTwoByTwoState {
  readonly state: PuzzleState;
  readonly prefix: readonly PuzzleMove[];
  readonly corners: CornerState;
}

export function normalizeReferenceCorner(state: PuzzleState): NormalizedTwoByTwoState {
  extractCornerState(state);
  for (const prefix of CUBE_ORIENTATION_MOVES) {
    const candidate = prefix.length === 0 ? state : applyMoves(state, prefix);
    const corners = extractCornerState(candidate);
    if (corners.permutation[REFERENCE_CORNER] === REFERENCE_CORNER
      && corners.orientation[REFERENCE_CORNER] === 0) {
      return { state: candidate, prefix, corners };
    }
  }
  throw new InvalidTwoByTwoStateError(
    'No whole-cube orientation can normalize the DBL reference corner; the state is unreachable.',
  );
}

export function isReferenceCornerNormalized(corners: CornerState): boolean {
  return corners.permutation[REFERENCE_CORNER] === REFERENCE_CORNER
    && corners.orientation[REFERENCE_CORNER] === 0;
}

export function isIdentityCornerOrientation(state: PuzzleState): boolean {
  const reference = state.cubies.find((cubie) => cubie.id === 'c:0:0:0');
  return Boolean(reference
    && reference.position.x === 0
    && reference.position.y === 0
    && reference.position.z === 0
    && reference.orientation.every((value, index) => value === IDENTITY_ORIENTATION[index]));
}
