import {
  applyFourByFourTransform,
  fourByFourTransform,
} from './fourByFourCoordinates';
import type { FourByFourCoordinates } from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import { classifyReducedParity } from './reducedParity';
import type { ReducedParitySignature } from './reducedParity';

/**
 * Pure OLL-parity toggle. Inner-slice notation is expanded into commuting wide/outer turns so the
 * result stays inside the existing typed 36-action 4×4 catalog.
 */
export const OLL_PARITY_TOGGLE: readonly FourByFourMoveName[] = [
  'Rw2', 'R2', 'B2',
  'Lw', "L'", 'F2',
  "Rw'", 'R', 'F2', 'U2',
  "Rw'", 'R', 'U2',
  'Rw', "R'", 'U2',
  "Lw'", 'L', 'U2', 'B2',
  'Rw2', 'R2',
];

/** Pure PLL-parity toggle expressed with typed outer and wide turns. */
export const PLL_PARITY_TOGGLE: readonly FourByFourMoveName[] = [
  'Rw2', 'R2', 'U2',
  'Rw2', 'R2', 'Uw2',
  'Rw2', 'R2', 'Uw2',
];

export interface ParityCorrectionSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly initialParity: ReducedParitySignature;
  readonly finalParity: ReducedParitySignature;
  readonly ollCorrectionApplied: boolean;
  readonly pllCorrectionApplied: boolean;
  readonly searchMs: number;
}

function applyNames(
  coordinates: FourByFourCoordinates,
  names: readonly FourByFourMoveName[],
): FourByFourCoordinates {
  return names.reduce(
    (current, name) => applyFourByFourTransform(current, fourByFourTransform(name)),
    coordinates,
  );
}

export function correctReducedParity(
  coordinates: FourByFourCoordinates,
): ParityCorrectionSolution {
  const initialParity = classifyReducedParity(coordinates);
  const startedAt = performance.now();
  const moves: FourByFourMoveName[] = [];
  let current = coordinates;
  let ollCorrectionApplied = false;
  let pllCorrectionApplied = false;

  if (initialParity.ollParity) {
    current = applyNames(current, OLL_PARITY_TOGGLE);
    moves.push(...OLL_PARITY_TOGGLE);
    ollCorrectionApplied = true;
    const afterOll = classifyReducedParity(current);
    if (afterOll.ollParity) {
      throw new Error('OLL parity toggle did not clear dedge-orientation parity.');
    }
  }

  const afterOll = classifyReducedParity(current);
  if (afterOll.pllParity) {
    current = applyNames(current, PLL_PARITY_TOGGLE);
    moves.push(...PLL_PARITY_TOGGLE);
    pllCorrectionApplied = true;
  }

  const finalParity = classifyReducedParity(current);
  if (!finalParity.parityFree) {
    throw new Error(
      `Parity correction ended with unresolved ${finalParity.kind} parity.`,
    );
  }

  return {
    moves,
    initialParity,
    finalParity,
    ollCorrectionApplied,
    pllCorrectionApplied,
    searchMs: performance.now() - startedAt,
  };
}
