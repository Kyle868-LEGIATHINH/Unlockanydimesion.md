import type {
  Axis,
  Face,
  PuzzleMove,
  QuarterTurns,
} from '../../core/types';
import { faceMove } from '../../moves/notation';

export type FiveByFiveMoveKind = 'outer' | 'inner' | 'wide';

export interface FiveByFiveAction {
  readonly name: string;
  readonly move: PuzzleMove;
  readonly kind: FiveByFiveMoveKind;
  readonly power: 1 | 2 | 3;
  readonly face?: Face;
  readonly width?: 2 | 3;
  readonly layer?: 1 | 2 | 3;
}

const DIMENSIONS = { x: 5, y: 5, z: 5 } as const;
const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const AXES: readonly Axis[] = ['x', 'y', 'z'];

const WIDE_DEFINITIONS: Readonly<Record<Face, {
  readonly axis: Axis;
  readonly boundary: 'min' | 'max';
  readonly clockwise: -1 | 1;
}>> = {
  U: { axis: 'y', boundary: 'max', clockwise: -1 },
  R: { axis: 'x', boundary: 'max', clockwise: -1 },
  F: { axis: 'z', boundary: 'max', clockwise: -1 },
  D: { axis: 'y', boundary: 'min', clockwise: 1 },
  L: { axis: 'x', boundary: 'min', clockwise: 1 },
  B: { axis: 'z', boundary: 'min', clockwise: 1 },
};

function suffix(power: 1 | 2 | 3): '' | '2' | "'" {
  if (power === 2) return '2';
  return power === 3 ? "'" : '';
}

function turnsForPower(clockwise: -1 | 1, power: 1 | 2 | 3): QuarterTurns {
  if (power === 2) return 2;
  return power === 1 ? clockwise : (clockwise * -1) as QuarterTurns;
}

const outerActions = FACES.flatMap((face): FiveByFiveAction[] => (
  ([1, 2, 3] as const).map((power) => ({
    name: `${face}${suffix(power)}`,
    move: faceMove(face, suffix(power), DIMENSIONS),
    kind: 'outer',
    face,
    power,
  }))
));

const innerActions = AXES.flatMap((axis): FiveByFiveAction[] => (
  ([1, 2, 3] as const).flatMap((layer) => (
    ([1, 2, 3] as const).map((power) => ({
      name: `${axis.toUpperCase()}[${layer}]${suffix(power)}`,
      move: {
        axis,
        layers: [layer],
        quarterTurns: turnsForPower(1, power),
      },
      kind: 'inner',
      layer,
      power,
    }))
  ))
));

const wideActions = FACES.flatMap((face): FiveByFiveAction[] => (
  ([2, 3] as const).flatMap((width) => (
    ([1, 2, 3] as const).map((power) => {
      const definition = WIDE_DEFINITIONS[face];
      const layers = definition.boundary === 'min'
        ? Array.from({ length: width }, (_unused, index) => index)
        : Array.from({ length: width }, (_unused, index) => 5 - width + index);
      return {
        name: `${width === 2 ? '' : width}${face}w${suffix(power)}`,
        move: {
          axis: definition.axis,
          layers,
          quarterTurns: turnsForPower(definition.clockwise, power),
        },
        kind: 'wide',
        face,
        width,
        power,
      };
    })
  ))
));

/** Search-relevant outer, individual inner, and 2-/3-layer wide turns. */
export const FIVE_BY_FIVE_ACTIONS: readonly FiveByFiveAction[] = [
  ...outerActions,
  ...innerActions,
  ...wideActions,
];

const ACTION_BY_NAME = new Map(FIVE_BY_FIVE_ACTIONS.map((action) => [action.name, action]));

export function fiveByFiveAction(name: string): FiveByFiveAction {
  const action = ACTION_BY_NAME.get(name);
  if (!action) throw new Error(`Unknown 5×5 action ${name}.`);
  return action;
}
