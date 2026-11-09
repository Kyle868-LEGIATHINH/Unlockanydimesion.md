import { describe, expect, it } from 'vitest';
import { createPuzzleProfile } from '../src/puzzle/core/puzzleProfile';

describe('universal puzzle profiles', () => {
  it('selects verified solver strategies only for implemented dimensions', () => {
    expect(createPuzzleProfile({ x: 2, y: 2, z: 2 }).solver.availability).toBe('verified');
    expect(createPuzzleProfile({ x: 3, y: 3, z: 3 }).solver.availability).toBe('verified');
    expect(createPuzzleProfile({ x: 4, y: 4, z: 4 }).solver.availability).toBe('in-progress');
    expect(createPuzzleProfile({ x: 5, y: 5, z: 5 }).solver.availability).toBe('not-implemented');
    expect(createPuzzleProfile({ x: 2, y: 3, z: 4 }).solver.availability).toBe('not-implemented');
  });

  it('derives legal cuboid turns independently for each axis', () => {
    const profile = createPuzzleProfile({ x: 2, y: 3, z: 2 });
    expect(profile.family).toBe('cuboid');
    expect(profile.axes.x.allowedTurns).toEqual([2]);
    expect(profile.axes.y.allowedTurns).toEqual([-1, 1, 2]);
    expect(profile.axes.z.allowedTurns).toEqual([2]);
  });

  it('allows quarter-turns on every axis of uniform cubes', () => {
    for (const size of [2, 3, 4, 5, 6, 7, 19]) {
      const profile = createPuzzleProfile({ x: size, y: size, z: size });
      expect(profile.family).toBe('cube');
      expect(Object.values(profile.axes).every((axis) => axis.quarterTurnAllowed)).toBe(true);
    }
  });

  it('labels degenerate dimensions without pretending they have a solver', () => {
    const profile = createPuzzleProfile({ x: 9, y: 1, z: 10 });
    expect(profile.family).toBe('degenerate-cuboid');
    expect(profile.degenerate).toBe(true);
    expect(profile.solver.availability).toBe('not-implemented');
    expect(profile.axes.x.allowedTurns).toEqual([2]);
    expect(profile.axes.y.allowedTurns).toEqual([2]);
    expect(profile.axes.z.allowedTurns).toEqual([2]);
  });
});
