import { describe, expect, it } from 'vitest';
import { cubieAt, createSolvedPuzzle, worldFaceOfSticker } from '../src/puzzle/core/state';
import type { Face, PuzzleState, Vector3Int } from '../src/puzzle/core/types';
import { applyMove } from '../src/puzzle/moves/moveEngine';
import {
  FIVE_BY_FIVE_FIXED_CENTER_SLOTS,
  FIVE_BY_FIVE_MIDGE_SLOTS,
  applyFiveByFiveTransform,
  extractFiveByFiveCoordinates,
  fiveByFiveTransform,
} from '../src/puzzle/solver/five-by-five/fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_ACTIONS,
  fiveByFiveAction,
} from '../src/puzzle/solver/five-by-five/fiveByFiveMoves';

const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const SOLVED = createSolvedPuzzle({ x: 5, y: 5, z: 5 });
const SETUP = ['Rw', "U'", '3Fw2', 'X[1]', "Y[2]'", 'B2', '3Uw', "X[3]'"] as const;

function boundaryFaces(position: Vector3Int): Face[] {
  const faces: Face[] = [];
  if (position.y === 4) faces.push('U');
  if (position.x === 4) faces.push('R');
  if (position.z === 4) faces.push('F');
  if (position.y === 0) faces.push('D');
  if (position.x === 0) faces.push('L');
  if (position.z === 0) faces.push('B');
  return faces;
}

function primaryEdgeFace(faces: readonly Face[]): Face {
  const upDown = faces.find((face) => face === 'U' || face === 'D');
  if (upDown) return upDown;
  const frontBack = faces.find((face) => face === 'F' || face === 'B');
  if (frontBack) return frontBack;
  throw new Error(`Edge faces ${faces.join('/')} have no primary face.`);
}

function referenceStickerWorldFace(state: PuzzleState, position: Vector3Int): Face {
  const cubie = cubieAt(state, position);
  if (!cubie || cubie.stickers.length !== 2) {
    throw new Error(`Expected a midge at ${position.x}:${position.y}:${position.z}.`);
  }
  const reference = cubie.stickers.find(
    (sticker) => sticker.color === 'U' || sticker.color === 'D',
  ) ?? cubie.stickers.find(
    (sticker) => sticker.color === 'F' || sticker.color === 'B',
  );
  if (!reference) throw new Error(`Midge ${cubie.id} has no reference sticker.`);
  const worldFace = worldFaceOfSticker(cubie, reference.localFace);
  if (!worldFace) throw new Error(`Midge ${cubie.id} reference sticker is not axis-aligned.`);
  return worldFace;
}

function rawFrameByWorldFace(state: PuzzleState): ReadonlyMap<Face, Face> {
  const frameByWorld = new Map<Face, Face>();
  for (const position of FIVE_BY_FIVE_FIXED_CENTER_SLOTS) {
    const cubie = cubieAt(state, position);
    const sticker = cubie?.stickers[0];
    if (!cubie || cubie.stickers.length !== 1 || !sticker) {
      throw new Error(`Expected a fixed center at ${position.x}:${position.y}:${position.z}.`);
    }
    const worldFace = worldFaceOfSticker(cubie, sticker.localFace);
    if (!worldFace) throw new Error(`Fixed center ${cubie.id} is not axis-aligned.`);
    frameByWorld.set(worldFace, sticker.color);
  }
  if (frameByWorld.size !== FACES.length) throw new Error('Fixed centers do not define a frame.');
  return frameByWorld;
}

/** Raw-cubie oracle: it does not use the production coordinate's orientation extraction. */
function rawFrameAwareMidgeOrientation(state: PuzzleState): number[] {
  const frameByWorld = rawFrameByWorldFace(state);
  return FIVE_BY_FIVE_MIDGE_SLOTS.map((position) => {
    const slotFaces = boundaryFaces(position).map((face) => frameByWorld.get(face));
    if (slotFaces.some((face) => !face)) throw new Error('Midge slot escaped the center frame.');
    const frameFaces = slotFaces as Face[];
    const reference = frameByWorld.get(referenceStickerWorldFace(state, position));
    if (!reference || !frameFaces.includes(reference)) {
      throw new Error('Midge reference sticker does not occupy one of its slot faces.');
    }
    return reference === primaryEdgeFace(frameFaces) ? 0 : 1;
  });
}

/** Deliberately wrong for transported odd-cube frames. */
function naiveFixedWorldMidgeOrientation(state: PuzzleState): number[] {
  return FIVE_BY_FIVE_MIDGE_SLOTS.map((position) => (
    referenceStickerWorldFace(state, position) === primaryEdgeFace(boundaryFaces(position))
      ? 0
      : 1
  ));
}

function applyNames(names: readonly string[]): PuzzleState {
  return names.reduce(
    (state, name) => applyMove(state, fiveByFiveAction(name).move),
    SOLVED,
  );
}

function inverseName(name: string): string {
  if (name.endsWith('2')) return name;
  return name.endsWith("'") ? name.slice(0, -1) : `${name}'`;
}

function deterministicRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1_664_525) + 1_013_904_223) >>> 0;
    return value / 0x1_0000_0000;
  };
}

describe('5×5 frame-aware midge orientation', () => {
  it('extracts twelve solved zero bits with even orientation parity', () => {
    const coordinates = extractFiveByFiveCoordinates(SOLVED);
    expect(coordinates.midgeOrientation).toEqual(Array(12).fill(0));
    expect(coordinates.midgeOrientation).toEqual(rawFrameAwareMidgeOrientation(SOLVED));
  });

  it('matches raw cubie geometry for every single supported action', () => {
    const state = applyNames(SETUP);
    const coordinates = extractFiveByFiveCoordinates(state);
    for (const action of FIVE_BY_FIVE_ACTIONS) {
      const moved = applyMove(state, action.move);
      const transformed = applyFiveByFiveTransform(
        coordinates,
        fiveByFiveTransform(action.name),
      );
      const oracle = rawFrameAwareMidgeOrientation(moved);
      expect(extractFiveByFiveCoordinates(moved).midgeOrientation, action.name).toEqual(oracle);
      expect(transformed.midgeOrientation, action.name).toEqual(oracle);
      expect(transformed.midgeOrientation.every((value) => value === 0 || value === 1)).toBe(true);
      expect(transformed.midgeOrientation.reduce((sum, value) => sum + value, 0) % 2).toBe(0);
    }
  });

  it('restores the complete joint coordinate after every action and its inverse', () => {
    const initial = extractFiveByFiveCoordinates(applyNames(SETUP));
    for (const action of FIVE_BY_FIVE_ACTIONS) {
      const moved = applyFiveByFiveTransform(initial, fiveByFiveTransform(action.name));
      const restored = applyFiveByFiveTransform(
        moved,
        fiveByFiveTransform(inverseName(action.name)),
      );
      expect(restored, action.name).toEqual(initial);
    }
  });

  it('composes a deterministic random sequence against the raw Move Engine oracle', () => {
    const random = deterministicRandom(0x5eed_5eed);
    let puzzle = SOLVED;
    let coordinates = extractFiveByFiveCoordinates(puzzle);
    for (let index = 0; index < 360; index += 1) {
      const action = FIVE_BY_FIVE_ACTIONS[Math.floor(random() * FIVE_BY_FIVE_ACTIONS.length)];
      puzzle = applyMove(puzzle, action.move);
      coordinates = applyFiveByFiveTransform(coordinates, fiveByFiveTransform(action.name));
      expect(coordinates.midgeOrientation, `step ${index + 1}: ${action.name}`)
        .toEqual(rawFrameAwareMidgeOrientation(puzzle));
      expect(coordinates.midgeOrientation.reduce((sum, value) => sum + value, 0) % 2).toBe(0);
    }
    expect(coordinates).toEqual(extractFiveByFiveCoordinates(puzzle));
  });

  it('uses the transported frame for middle slices instead of fixed world axes', () => {
    const expectedFrameAwareFlips: Readonly<Record<'X[2]' | 'Y[2]' | 'Z[2]', number>> = {
      'X[2]': 0,
      'Y[2]': 0,
      'Z[2]': 8,
    };
    for (const name of ['X[2]', 'Y[2]', 'Z[2]'] as const) {
      const moved = applyMove(SOLVED, fiveByFiveAction(name).move);
      const frameAware = rawFrameAwareMidgeOrientation(moved);
      const naive = naiveFixedWorldMidgeOrientation(moved);
      expect(frameAware.reduce((sum, value) => sum + value, 0), name)
        .toBe(expectedFrameAwareFlips[name]);
      expect(naive, name).not.toEqual(frameAware);
      expect(naive.filter((value) => value === 1).length, name).toBeGreaterThan(0);
    }

    const wholeCubeRotations = [
      ['L', 'X[1]', 'X[2]', 'X[3]', "R'"],
      ['D', 'Y[1]', 'Y[2]', 'Y[3]', "U'"],
      ['B', 'Z[1]', 'Z[2]', 'Z[3]', "F'"],
    ] as const;
    for (const moves of wholeCubeRotations) {
      const puzzle = applyNames(moves);
      const coordinates = moves.reduce(
        (state, name) => applyFiveByFiveTransform(state, fiveByFiveTransform(name)),
        extractFiveByFiveCoordinates(SOLVED),
      );
      expect(rawFrameAwareMidgeOrientation(puzzle), moves.join(' ')).toEqual(Array(12).fill(0));
      expect(coordinates.midgeOrientation, moves.join(' ')).toEqual(Array(12).fill(0));
    }
  });

  it('agrees with the conventional solved-frame outer-turn convention', () => {
    for (const action of FIVE_BY_FIVE_ACTIONS.filter((candidate) => candidate.kind === 'outer')) {
      const moved = applyMove(SOLVED, action.move);
      const orientations = rawFrameAwareMidgeOrientation(moved);
      const expectedFlips = (action.face === 'F' || action.face === 'B') && action.power !== 2
        ? 4
        : 0;
      expect(
        orientations.reduce((sum, value) => sum + value, 0),
        action.name,
      ).toBe(expectedFlips);
    }
  });
});
