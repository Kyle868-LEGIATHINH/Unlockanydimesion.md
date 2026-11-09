import type {
  Axis,
  PuzzleDimensions,
  PuzzleMove,
  Vector3Int,
} from '../core/types';
import { supportsQuarterTurn } from '../moves/moveEngine';

export interface Vector3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface LayerGestureInput {
  readonly cubiePosition: Vector3Int;
  /** Snapped outward world normal of the sticker where the drag started. */
  readonly faceNormal: Vector3Int;
  /** World-space pointer displacement on the original sticker plane. */
  readonly worldDrag: Vector3Like;
  readonly dimensions: PuzzleDimensions;
  readonly minimumDistance?: number;
  readonly dominanceRatio?: number;
}

export type LayerGestureResult =
  | {
    readonly kind: 'move';
    readonly move: PuzzleMove;
    readonly confidence: number;
  }
  | {
    readonly kind: 'cancel';
    readonly reason: 'below-threshold' | 'ambiguous' | 'invalid-normal' | 'invalid-position';
  }
  | {
    readonly kind: 'blocked';
    readonly axis: Axis;
    readonly reason: string;
  };

const AXES: readonly Axis[] = ['x', 'y', 'z'];

function dot(left: Vector3Like, right: Vector3Like): number {
  return left.x * right.x + left.y * right.y + left.z * right.z;
}

function magnitude(vector: Vector3Like): number {
  return Math.hypot(vector.x, vector.y, vector.z);
}

function cross(left: Vector3Like, right: Vector3Like): Vector3Like {
  return {
    x: left.y * right.z - left.z * right.y,
    y: left.z * right.x - left.x * right.z,
    z: left.x * right.y - left.y * right.x,
  };
}

function isAxisNormal(normal: Vector3Int): boolean {
  const components = [normal.x, normal.y, normal.z];
  return components.filter((value) => Math.abs(value) === 1).length === 1
    && components.filter((value) => value === 0).length === 2;
}

function positionInBounds(position: Vector3Int, dimensions: PuzzleDimensions): boolean {
  return AXES.every((axis) => Number.isInteger(position[axis])
    && position[axis] >= 0
    && position[axis] < dimensions[axis]);
}

/**
 * Resolve a sticker-plane drag into a discrete layer turn.
 *
 * For outward normal n and tangent movement d, the positive rotation axis is
 * n × d because d = a × n for an infinitesimal positive turn about axis a.
 */
export function mapLayerGesture(input: LayerGestureInput): LayerGestureResult {
  const minimumDistance = input.minimumDistance ?? 0.16;
  const dominanceRatio = input.dominanceRatio ?? 1.15;
  if (!isAxisNormal(input.faceNormal)) return { kind: 'cancel', reason: 'invalid-normal' };
  if (!positionInBounds(input.cubiePosition, input.dimensions)) {
    return { kind: 'cancel', reason: 'invalid-position' };
  }

  const normalProjection = dot(input.worldDrag, input.faceNormal);
  const tangent = {
    x: input.worldDrag.x - normalProjection * input.faceNormal.x,
    y: input.worldDrag.y - normalProjection * input.faceNormal.y,
    z: input.worldDrag.z - normalProjection * input.faceNormal.z,
  };
  const distance = magnitude(tangent);
  if (!Number.isFinite(distance) || distance < minimumDistance) {
    return { kind: 'cancel', reason: 'below-threshold' };
  }

  const rotation = cross(input.faceNormal, tangent);
  const ranked = AXES
    .map((axis) => ({ axis, value: rotation[axis], absolute: Math.abs(rotation[axis]) }))
    .sort((left, right) => right.absolute - left.absolute);
  const [primary, secondary] = ranked;
  if (primary.absolute <= Number.EPSILON
    || primary.absolute < secondary.absolute * dominanceRatio) {
    return { kind: 'cancel', reason: 'ambiguous' };
  }

  if (!supportsQuarterTurn(input.dimensions, primary.axis)) {
    return {
      kind: 'blocked',
      axis: primary.axis,
      reason: `${primary.axis.toUpperCase()} quarter-turns would change this cuboid's rectangular cross-section. Use a 180° control instead.`,
    };
  }

  return {
    kind: 'move',
    move: {
      axis: primary.axis,
      layers: [input.cubiePosition[primary.axis]],
      quarterTurns: primary.value > 0 ? 1 : -1,
    },
    confidence: secondary.absolute === 0
      ? Number.POSITIVE_INFINITY
      : primary.absolute / secondary.absolute,
  };
}
