import { describe, expect, it } from 'vitest';
import { mapLayerGesture } from '../src/puzzle/interactions/layerGesture';

const cube = { x: 3, y: 3, z: 3 };
const position = { x: 2, y: 2, z: 2 };

describe('layer gesture mapping', () => {
  it.each([
    ['front drag right', { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, 'y', 1],
    ['front drag left', { x: 0, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }, 'y', -1],
    ['front drag up', { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, 'x', -1],
    ['right drag up', { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 'z', 1],
    ['up drag right', { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 'z', -1],
    ['back drag down', { x: 0, y: 0, z: -1 }, { x: 0, y: -1, z: 0 }, 'x', -1],
  ] as const)('maps %s to a signed axis turn', (_name, normal, drag, axis, turns) => {
    const result = mapLayerGesture({
      cubiePosition: position,
      faceNormal: normal,
      worldDrag: drag,
      dimensions: cube,
    });
    expect(result.kind).toBe('move');
    if (result.kind === 'move') {
      expect(result.move).toEqual({ axis, layers: [position[axis]], quarterTurns: turns });
    }
  });

  it('removes camera-ray movement normal to the selected face', () => {
    const result = mapLayerGesture({
      cubiePosition: position,
      faceNormal: { x: 0, y: 0, z: 1 },
      worldDrag: { x: 0.8, y: 0, z: 42 },
      dimensions: cube,
    });
    expect(result.kind).toBe('move');
    if (result.kind === 'move') expect(result.move.axis).toBe('y');
  });

  it('cancels clicks and ambiguous diagonal drags', () => {
    expect(mapLayerGesture({
      cubiePosition: position,
      faceNormal: { x: 0, y: 0, z: 1 },
      worldDrag: { x: 0.02, y: 0, z: 0 },
      dimensions: cube,
    })).toEqual({ kind: 'cancel', reason: 'below-threshold' });

    expect(mapLayerGesture({
      cubiePosition: position,
      faceNormal: { x: 0, y: 0, z: 1 },
      worldDrag: { x: 1, y: 1, z: 0 },
      dimensions: cube,
    })).toEqual({ kind: 'cancel', reason: 'ambiguous' });
  });

  it('blocks shape-changing cuboid quarter-turns', () => {
    const result = mapLayerGesture({
      cubiePosition: { x: 1, y: 2, z: 3 },
      faceNormal: { x: 0, y: 0, z: 1 },
      worldDrag: { x: 0, y: 1, z: 0 },
      dimensions: { x: 2, y: 3, z: 4 },
    });
    expect(result.kind).toBe('blocked');
    if (result.kind === 'blocked') expect(result.axis).toBe('x');
  });

  it('rejects malformed normals and out-of-range cubies', () => {
    expect(mapLayerGesture({
      cubiePosition: position,
      faceNormal: { x: 1, y: 1, z: 0 },
      worldDrag: { x: 0, y: 1, z: 0 },
      dimensions: cube,
    })).toEqual({ kind: 'cancel', reason: 'invalid-normal' });

    expect(mapLayerGesture({
      cubiePosition: { x: 3, y: 0, z: 0 },
      faceNormal: { x: 1, y: 0, z: 0 },
      worldDrag: { x: 0, y: 1, z: 0 },
      dimensions: cube,
    })).toEqual({ kind: 'cancel', reason: 'invalid-position' });
  });
});
