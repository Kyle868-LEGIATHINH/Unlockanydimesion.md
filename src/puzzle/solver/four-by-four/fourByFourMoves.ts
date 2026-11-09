import type { Axis, Face, PuzzleMove, QuarterTurns } from '../../core/types';
import { faceMove } from '../../moves/notation';

export type FourByFourMoveName =
  | 'U' | 'U2' | "U'" | 'R' | 'R2' | "R'" | 'F' | 'F2' | "F'"
  | 'D' | 'D2' | "D'" | 'L' | 'L2' | "L'" | 'B' | 'B2' | "B'"
  | 'Uw' | 'Uw2' | "Uw'" | 'Rw' | 'Rw2' | "Rw'" | 'Fw' | 'Fw2' | "Fw'"
  | 'Dw' | 'Dw2' | "Dw'" | 'Lw' | 'Lw2' | "Lw'" | 'Bw' | 'Bw2' | "Bw'";

export interface FourByFourAction {
  readonly name: FourByFourMoveName;
  readonly move: PuzzleMove;
  readonly face: Face;
  readonly wide: boolean;
  readonly power: 1 | 2 | 3;
}

const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];

const WIDE_DEFINITIONS: Readonly<Record<Face, {
  axis: Axis;
  layers: readonly [number, number];
  clockwise: -1 | 1;
}>> = {
  U: { axis: 'y', layers: [2, 3], clockwise: -1 },
  R: { axis: 'x', layers: [2, 3], clockwise: -1 },
  F: { axis: 'z', layers: [2, 3], clockwise: -1 },
  D: { axis: 'y', layers: [0, 1], clockwise: 1 },
  L: { axis: 'x', layers: [0, 1], clockwise: 1 },
  B: { axis: 'z', layers: [0, 1], clockwise: 1 },
};

function turnsForPower(clockwise: -1 | 1, power: 1 | 2 | 3): QuarterTurns {
  if (power === 2) return 2;
  return power === 1 ? clockwise : (clockwise * -1) as QuarterTurns;
}

function suffix(power: 1 | 2 | 3): '' | '2' | "'" {
  if (power === 2) return '2';
  return power === 3 ? "'" : '';
}

export const FOUR_BY_FOUR_ACTIONS: readonly FourByFourAction[] = [
  ...FACES.flatMap((face): FourByFourAction[] => ([1, 2, 3] as const).map((power) => ({
    name: `${face}${suffix(power)}` as FourByFourMoveName,
    move: faceMove(face, suffix(power), { x: 4, y: 4, z: 4 }),
    face,
    wide: false,
    power,
  }))),
  ...FACES.flatMap((face): FourByFourAction[] => ([1, 2, 3] as const).map((power) => {
    const definition = WIDE_DEFINITIONS[face];
    return {
      name: `${face}w${suffix(power)}` as FourByFourMoveName,
      move: {
        axis: definition.axis,
        layers: definition.layers,
        quarterTurns: turnsForPower(definition.clockwise, power),
      },
      face,
      wide: true,
      power,
    };
  })),
];

const ACTION_BY_NAME = new Map(FOUR_BY_FOUR_ACTIONS.map((action) => [action.name, action]));

export function fourByFourAction(name: FourByFourMoveName): FourByFourAction {
  const action = ACTION_BY_NAME.get(name);
  if (!action) throw new Error(`Unknown 4×4 action ${name}.`);
  return action;
}
