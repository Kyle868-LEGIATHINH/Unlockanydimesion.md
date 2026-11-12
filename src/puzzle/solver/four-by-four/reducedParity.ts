import type { Face, Vector3Int } from '../../core/types';
import {
  FOUR_BY_FOUR_WING_SLOTS,
  fourByFourTransform,
} from './fourByFourCoordinates';
import type { FourByFourCoordinates } from './fourByFourCoordinates';
import { FOUR_BY_FOUR_ACTIONS } from './fourByFourMoves';
import { areAllCentersSolved } from './remainingCentersPhase';

export const REDUCED_DEDGE_NAMES = [
  'UR', 'UF', 'UL', 'UB',
  'DR', 'DF', 'DL', 'DB',
  'FR', 'FL', 'BL', 'BR',
] as const;

export type ReducedDedgeName = (typeof REDUCED_DEDGE_NAMES)[number];
export type ReducedParityKind = 'parity-free' | 'oll' | 'pll' | 'oll-and-pll';

export interface ReducedParitySignature {
  readonly kind: ReducedParityKind;
  readonly parityFree: boolean;
  readonly ollParity: boolean;
  readonly pllParity: boolean;
  /** Dedge identity at each position in UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR order. */
  readonly dedgePermutation: readonly number[];
  /** Kociemba-compatible flip bit at each dedge position in the same order. */
  readonly dedgeOrientation: readonly number[];
  readonly flippedDedgeCount: number;
  readonly dedgePermutationOdd: boolean;
  readonly cornerPermutationOdd: boolean;
}

const FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE_RANK = new Map(FACE_ORDER.map((face, index) => [face, index]));
const DEDGE_COUNT = REDUCED_DEDGE_NAMES.length;
const WING_COUNT = FOUR_BY_FOUR_WING_SLOTS.length;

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

function edgeKey(faces: readonly Face[]): string {
  return [...faces]
    .sort((left, right) => FACE_RANK.get(left)! - FACE_RANK.get(right)!)
    .join('');
}

const DEDGE_INDEX_BY_KEY = new Map(
  REDUCED_DEDGE_NAMES.map((name, index) => [edgeKey(name.split('') as Face[]), index]),
);

const DEDGE_INDEX_BY_WING_SLOT = FOUR_BY_FOUR_WING_SLOTS.map((position) => {
  const index = DEDGE_INDEX_BY_KEY.get(edgeKey(boundaryFaces(position)));
  if (index === undefined) {
    throw new Error(
      `4×4 wing slot ${position.x}:${position.y}:${position.z} has no reduced dedge position.`,
    );
  }
  return index;
});

const WING_SLOTS_BY_DEDGE = REDUCED_DEDGE_NAMES.map((_name, dedgeIndex) => {
  const slots = DEDGE_INDEX_BY_WING_SLOT
    .map((edge, slot) => ({ edge, slot }))
    .filter((entry) => entry.edge === dedgeIndex)
    .map((entry) => entry.slot);
  if (slots.length !== 2) {
    throw new Error(
      `Reduced dedge ${REDUCED_DEDGE_NAMES[dedgeIndex]} has ${slots.length} wing slots instead of 2.`,
    );
  }
  return slots as [number, number];
});

// Solved wing identities use the same ordering as solved wing slots.
const DEDGE_INDEX_BY_WING_IDENTITY = [...DEDGE_INDEX_BY_WING_SLOT];

interface OuterDedgeEffect {
  readonly destinationWingSlotBySource: readonly number[];
  readonly sourceDedgeByDestination: readonly number[];
  readonly orientationDeltaByDestination: readonly number[];
}

function invertPermutation(sourceByDestination: readonly number[]): number[] {
  const destinationBySource = new Array<number>(sourceByDestination.length).fill(-1);
  sourceByDestination.forEach((source, destination) => {
    if (!Number.isInteger(source)
      || source < 0
      || source >= sourceByDestination.length
      || destinationBySource[source] !== -1) {
      throw new Error('4×4 wing transform is not a permutation.');
    }
    destinationBySource[source] = destination;
  });
  return destinationBySource;
}

const OUTER_DEDGE_EFFECTS: readonly OuterDedgeEffect[] = FOUR_BY_FOUR_ACTIONS
  .filter((action) => !action.wide)
  .map((action) => {
    const transform = fourByFourTransform(action.name);
    const sourceDedgeByDestination = WING_SLOTS_BY_DEDGE.map(([first, second]) => {
      const firstSource = DEDGE_INDEX_BY_WING_SLOT[transform.wings[first]];
      const secondSource = DEDGE_INDEX_BY_WING_SLOT[transform.wings[second]];
      if (firstSource !== secondSource) {
        throw new Error(`Outer move ${action.name} splits a reduced dedge.`);
      }
      return firstSource;
    });
    const orientationDeltaByDestination = REDUCED_DEDGE_NAMES.map((name) => (
      (action.face === 'F' || action.face === 'B')
        && action.power !== 2
        && name.includes(action.face)
        ? 1
        : 0
    ));
    return {
      destinationWingSlotBySource: invertPermutation(transform.wings),
      sourceDedgeByDestination,
      orientationDeltaByDestination,
    };
  });

/**
 * A physical 4×4 wing has only one reachable outward orientation in each geometric wing slot.
 * This table derives the corresponding reduced-edge flip bit using outer-turn cubie effects.
 */
function buildWingOrientationTable(): readonly (readonly number[])[] {
  return Array.from({ length: WING_COUNT }, (_unused, wingIdentity) => {
    const orientationBySlot = new Array<number>(WING_COUNT).fill(-1);
    const queue: Array<{ slot: number; orientation: number }> = [
      { slot: wingIdentity, orientation: 0 },
    ];
    orientationBySlot[wingIdentity] = 0;

    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      for (const effect of OUTER_DEDGE_EFFECTS) {
        const destinationSlot = effect.destinationWingSlotBySource[current.slot];
        const destinationDedge = DEDGE_INDEX_BY_WING_SLOT[destinationSlot];
        const sourceDedge = DEDGE_INDEX_BY_WING_SLOT[current.slot];
        if (effect.sourceDedgeByDestination[destinationDedge] !== sourceDedge) {
          throw new Error('Outer dedge effect disagrees with its wing permutation.');
        }
        const orientation = current.orientation
          ^ effect.orientationDeltaByDestination[destinationDedge];
        const previous = orientationBySlot[destinationSlot];
        if (previous === orientation) continue;
        if (previous !== -1) {
          throw new Error(
            `Wing ${wingIdentity} has conflicting orientations in slot ${destinationSlot}.`,
          );
        }
        orientationBySlot[destinationSlot] = orientation;
        queue.push({ slot: destinationSlot, orientation });
      }
    }

    if (orientationBySlot.some((orientation) => orientation < 0)) {
      throw new Error(`Wing ${wingIdentity} does not reach all 24 geometric wing slots.`);
    }
    return orientationBySlot;
  });
}

const WING_ORIENTATION = buildWingOrientationTable();

function assertPermutation(
  values: readonly number[],
  size: number,
  label: string,
): void {
  if (values.length !== size
    || new Set(values).size !== size
    || values.some((value) => !Number.isInteger(value) || value < 0 || value >= size)) {
    throw new Error(`${label} must contain every index from 0 through ${size - 1} exactly once.`);
  }
}

function isOddPermutation(permutation: readonly number[]): boolean {
  const seen = permutation.map(() => false);
  let odd = false;
  for (let start = 0; start < permutation.length; start += 1) {
    let length = 0;
    for (let index = start; !seen[index]; index = permutation[index]) {
      seen[index] = true;
      length += 1;
    }
    if (length > 0 && length % 2 === 0) odd = !odd;
  }
  return odd;
}

function parityKind(ollParity: boolean, pllParity: boolean): ReducedParityKind {
  if (ollParity && pllParity) return 'oll-and-pll';
  if (ollParity) return 'oll';
  if (pllParity) return 'pll';
  return 'parity-free';
}

export function classifyReducedParity(
  coordinates: FourByFourCoordinates,
): ReducedParitySignature {
  if (!areAllCentersSolved(coordinates)) {
    throw new Error('Reduced parity classification requires all six solved centers.');
  }
  assertPermutation(coordinates.wings, WING_COUNT, 'Wing permutation');
  assertPermutation(coordinates.corners.permutation, 8, 'Corner permutation');

  const dedgePermutation: number[] = [];
  const dedgeOrientation: number[] = [];
  for (const [firstSlot, secondSlot] of WING_SLOTS_BY_DEDGE) {
    const firstWing = coordinates.wings[firstSlot];
    const secondWing = coordinates.wings[secondSlot];
    const firstDedge = DEDGE_INDEX_BY_WING_IDENTITY[firstWing];
    const secondDedge = DEDGE_INDEX_BY_WING_IDENTITY[secondWing];
    if (firstDedge !== secondDedge) {
      throw new Error('Reduced parity classification requires all 12 paired dedges.');
    }
    const firstOrientation = WING_ORIENTATION[firstWing][firstSlot];
    const secondOrientation = WING_ORIENTATION[secondWing][secondSlot];
    if (firstOrientation !== secondOrientation) {
      throw new Error('Paired wing identities disagree on their reduced dedge orientation.');
    }
    dedgePermutation.push(firstDedge);
    dedgeOrientation.push(firstOrientation);
  }
  assertPermutation(dedgePermutation, DEDGE_COUNT, 'Dedge permutation');

  const flippedDedgeCount = dedgeOrientation.reduce(
    (total, orientation) => total + orientation,
    0,
  );
  const ollParity = flippedDedgeCount % 2 !== 0;
  const dedgePermutationOdd = isOddPermutation(dedgePermutation);
  const cornerPermutationOdd = isOddPermutation(coordinates.corners.permutation);
  const pllParity = dedgePermutationOdd !== cornerPermutationOdd;
  const kind = parityKind(ollParity, pllParity);
  return {
    kind,
    parityFree: kind === 'parity-free',
    ollParity,
    pllParity,
    dedgePermutation,
    dedgeOrientation,
    flippedDedgeCount,
    dedgePermutationOdd,
    cornerPermutationOdd,
  };
}
