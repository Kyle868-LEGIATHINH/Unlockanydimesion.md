import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import { FACE_COLORS } from '../src/puzzle/core/types';
import type { Face } from '../src/puzzle/core/types';
import { applyMoves, inverseMoves } from '../src/puzzle/moves/moveEngine';
import { parseAlgorithm } from '../src/puzzle/moves/notation';
import {
  PUZZLE_LIGHTING,
  createPuzzleLights,
} from '../src/puzzle/renderer/three/puzzleLighting';
import { applyUniformVertexColor } from '../src/puzzle/renderer/three/vertexColors';

const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

function stickerCounts(size: number, algorithm = ''): Record<Face, number> {
  const solved = createSolvedPuzzle({ x: size, y: size, z: size });
  const state = algorithm
    ? applyMoves(solved, parseAlgorithm(algorithm, solved.dimensions))
    : solved;
  const counts = Object.fromEntries(FACES.map((face) => [face, 0])) as Record<Face, number>;
  state.cubies.forEach((cubie) => cubie.stickers.forEach((sticker) => {
    counts[sticker.color] += 1;
  }));
  return counts;
}

describe('3D sticker rendering colors', () => {
  it('maps all six logical faces to distinct, non-black Three.js colors', () => {
    const rendered = FACES.map((face) => new THREE.Color(FACE_COLORS[face]));
    expect(FACE_COLORS.D.toLowerCase()).toBe('#facc15');
    expect(new Set(rendered.map((color) => color.getHexString()))).toHaveLength(6);
    rendered.forEach((color) => {
      expect(color.r + color.g + color.b).toBeGreaterThan(0.1);
    });
    const yellow = new THREE.Color(FACE_COLORS.D);
    expect(yellow.r).toBeGreaterThan(yellow.b * 20);
    expect(yellow.g).toBeGreaterThan(yellow.b * 20);
  });

  it('writes each sticker palette color into the rendered geometry attribute', () => {
    FACES.forEach((face) => {
      const geometry = new THREE.PlaneGeometry(0.72, 0.72);
      applyUniformVertexColor(geometry, FACE_COLORS[face]);
      const attribute = geometry.getAttribute('color') as THREE.BufferAttribute;
      const expected = new THREE.Color(FACE_COLORS[face]);
      expect(attribute.count).toBe(geometry.getAttribute('position').count);
      for (let index = 0; index < attribute.count; index += 1) {
        expect(attribute.getX(index)).toBeCloseTo(expected.r, 6);
        expect(attribute.getY(index)).toBeCloseTo(expected.g, 6);
        expect(attribute.getZ(index)).toBeCloseTo(expected.b, 6);
      }
      geometry.dispose();
    });
  });

  it.each([2, 3, 4])('creates and retains exactly %d² stickers of every color', (size) => {
    expect(stickerCounts(size)).toEqual(Object.fromEntries(
      FACES.map((face) => [face, size ** 2]),
    ));

    const solved = createSolvedPuzzle({ x: size, y: size, z: size });
    const moves = parseAlgorithm(size === 4 ? "Rw U Fw' D2 L B'" : "R U F' D2 L B'", solved.dimensions);
    const scrambled = applyMoves(solved, moves);
    const restored = applyMoves(scrambled, inverseMoves(moves));
    const solvedStickers = new Map(solved.cubies.map((cubie) => [cubie.id, cubie.stickers]));
    const count = (state: typeof solved, face: Face) => state.cubies
      .flatMap((cubie) => cubie.stickers)
      .filter((sticker) => sticker.color === face).length;
    scrambled.cubies.forEach((cubie) => {
      expect(cubie.stickers).toEqual(solvedStickers.get(cubie.id));
    });
    FACES.forEach((face) => {
      expect(count(scrambled, face)).toBe(size ** 2);
      expect(count(restored, face)).toBe(size ** 2);
      expect(FACE_COLORS[face]).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });

  it('uses neutral non-black ground illumination for the downward yellow face', () => {
    const lights = createPuzzleLights();
    const expected = new THREE.Color(PUZZLE_LIGHTING.hemisphereGround);
    expect(lights.hemisphere.groundColor).toEqual(expected);
    expect(expected.r).toBeGreaterThan(0.25);
    expect(expected.g).toBeGreaterThan(0.25);
    expect(expected.b).toBeGreaterThan(0.25);
    expect(Math.max(expected.r, expected.g, expected.b)
      - Math.min(expected.r, expected.g, expected.b)).toBeLessThan(0.15);
  });
});
