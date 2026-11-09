import type { Axis, PuzzleDimensions, PuzzleMove, QuarterTurns } from '../core/types';
import { supportsQuarterTurn } from '../moves/moveEngine';

export interface ScrambleOptions {
  readonly length?: number;
  readonly random?: () => number;
  /** Defaults to outer layers for 2×2/3×3 cubes and all layers otherwise. */
  readonly layerMode?: 'outer' | 'all';
}

function secureRandom(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] / 0x1_0000_0000;
  }
  return Math.random();
}

function choose<T>(values: readonly T[], random: () => number): T {
  return values[Math.floor(random() * values.length)];
}

function layerSelections(
  dimensions: PuzzleDimensions,
  axis: Axis,
  mode: 'outer' | 'all',
): readonly (readonly number[])[] {
  const length = dimensions[axis];
  const selections: number[][] = [...new Set([0, length - 1])].map((layer) => [layer]);
  if (mode === 'all') {
    for (let layer = 1; layer < length - 1; layer += 1) selections.push([layer]);

    const isCube = dimensions.x === dimensions.y && dimensions.y === dimensions.z;
    if (isCube && length >= 4) {
      const maximumWidth = Math.floor(length / 2);
      for (let width = 2; width <= maximumWidth; width += 1) {
        selections.push(Array.from({ length: width }, (_, index) => index));
        selections.push(Array.from(
          { length: width },
          (_, index) => length - width + index,
        ));
      }
    }
  }
  return selections;
}

export function generateScramble(
  dimensions: PuzzleDimensions,
  options: ScrambleOptions = {},
): PuzzleMove[] {
  const length = options.length ?? 25;
  if (!Number.isInteger(length) || length < 0 || length > 10_000) {
    throw new RangeError(`Scramble length must be an integer from 0 to 10000; received ${length}.`);
  }

  const random = options.random ?? secureRandom;
  const defaultOuterOnly = dimensions.x === dimensions.y
    && dimensions.y === dimensions.z
    && dimensions.x <= 3;
  const layerMode = options.layerMode ?? (defaultOuterOnly ? 'outer' : 'all');
  const axes: Axis[] = ['x', 'y', 'z'];
  const result: PuzzleMove[] = [];
  let previousAxis: Axis | undefined;

  for (let index = 0; index < length; index += 1) {
    const availableAxes = axes.filter((axis) => axis !== previousAxis);
    const axis = choose(availableAxes, random);
    const layers = choose(layerSelections(dimensions, axis, layerMode), random);
    const turns: QuarterTurns[] = supportsQuarterTurn(dimensions, axis)
      ? [-1, 1, 2]
      : [2];
    result.push({ axis, layers, quarterTurns: choose(turns, random) });
    previousAxis = axis;
  }

  return result;
}
