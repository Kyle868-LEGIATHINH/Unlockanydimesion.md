import { createSolvedPuzzle } from '../../core/state';
import type { Face } from '../../core/types';
import type { FourByFourCoordinates, FourByFourCoordinateTransform } from './fourByFourCoordinates';
import {
  FOUR_BY_FOUR_TRANSFORMS,
  FOUR_BY_FOUR_WING_SLOTS,
  applyFourByFourTransform,
  extractFourByFourCoordinates,
  fourByFourTransform,
} from './fourByFourCoordinates';
import type { FourByFourMoveName } from './fourByFourMoves';
import { areAllCentersSolved } from './remainingCentersPhase';
import { classifyReducedParity } from './reducedParity';
import type { ReducedParitySignature } from './reducedParity';

const WING_COUNT = 24;
const EDGE_COUNT = 12;
const MAX_LAST_TWO_SETUP_DEPTH = 7;
const MAX_PAIRING_ESCAPE_DEPTH = 4;
const PAIRING_ESCAPE_BEAM_WIDTH = 4_096;

interface WingMacro {
  readonly moves: readonly FourByFourMoveName[];
  /** Source wing slot for each destination slot. */
  readonly wings: readonly number[];
}

interface WingPairTables {
  readonly pairingMacros: readonly WingMacro[];
  readonly lastTwoMacros: readonly WingMacro[];
  readonly outerTransforms: readonly FourByFourCoordinateTransform[];
  readonly preparationMs: number;
}

export interface WingPairSolution {
  readonly moves: readonly FourByFourMoveName[];
  readonly parity: ReducedParitySignature;
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxSearchDepth: number;
  readonly initialPairedEdgeCount: number;
  readonly pairingMacroCount: number;
  readonly lastTwoSetupDepth: number;
}

let tables: WingPairTables | undefined;

const SOLVED_COORDINATES = extractFourByFourCoordinates(
  createSolvedPuzzle({ x: 4, y: 4, z: 4 }),
);

function boundaryFaces(position: (typeof FOUR_BY_FOUR_WING_SLOTS)[number]): readonly Face[] {
  const faces: Face[] = [];
  if (position.y === 3) faces.push('U');
  if (position.x === 3) faces.push('R');
  if (position.z === 3) faces.push('F');
  if (position.y === 0) faces.push('D');
  if (position.x === 0) faces.push('L');
  if (position.z === 0) faces.push('B');
  return faces;
}

const EDGE_KEY_BY_SLOT = FOUR_BY_FOUR_WING_SLOTS.map((position) => (
  [...boundaryFaces(position)].sort().join('')
));

const EDGE_INDEX_BY_KEY = new Map<string, number>();
const EDGE_INDEX_BY_PIECE = EDGE_KEY_BY_SLOT.map((key) => {
  let edgeIndex = EDGE_INDEX_BY_KEY.get(key);
  if (edgeIndex === undefined) {
    edgeIndex = EDGE_INDEX_BY_KEY.size;
    EDGE_INDEX_BY_KEY.set(key, edgeIndex);
  }
  return edgeIndex;
});

const SLOT_PAIRS = [...EDGE_INDEX_BY_KEY.keys()].map((key) => {
  const slots = EDGE_KEY_BY_SLOT
    .map((slotKey, slot) => ({ slotKey, slot }))
    .filter((entry) => entry.slotKey === key)
    .map((entry) => entry.slot);
  if (slots.length !== 2) throw new Error(`Wing edge ${key} has ${slots.length} slots instead of 2.`);
  return slots as [number, number];
});

if (EDGE_INDEX_BY_KEY.size !== EDGE_COUNT) {
  throw new Error(`4×4 wing slots define ${EDGE_INDEX_BY_KEY.size} edges instead of ${EDGE_COUNT}.`);
}

function assertWingPermutation(wings: readonly number[]): void {
  if (wings.length !== WING_COUNT) {
    throw new Error(`Wing permutation contains ${wings.length} entries instead of ${WING_COUNT}.`);
  }
  const pieces = new Set(wings);
  if (pieces.size !== WING_COUNT
    || wings.some((piece) => !Number.isInteger(piece) || piece < 0 || piece >= WING_COUNT)) {
    throw new Error('Wing permutation must contain each piece index from 0 through 23 exactly once.');
  }
}

export function pairedWingCount(wings: readonly number[]): number {
  assertWingPermutation(wings);
  let paired = 0;
  for (const [first, second] of SLOT_PAIRS) {
    if (EDGE_INDEX_BY_PIECE[wings[first]] === EDGE_INDEX_BY_PIECE[wings[second]]) paired += 1;
  }
  return paired;
}

export function areWingsPaired(coordinates: FourByFourCoordinates): boolean {
  return pairedWingCount(coordinates.wings) === EDGE_COUNT;
}

function inverseName(name: FourByFourMoveName): FourByFourMoveName {
  if (name.endsWith('2')) return name;
  return (name.endsWith("'") ? name.slice(0, -1) : `${name}'`) as FourByFourMoveName;
}

function inverseNames(names: readonly FourByFourMoveName[]): FourByFourMoveName[] {
  return [...names].reverse().map(inverseName);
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

function centersMatchSolved(coordinates: FourByFourCoordinates): boolean {
  return coordinates.centers.every(
    (color, slot) => color === SOLVED_COORDINATES.centers[slot],
  );
}

function buildPairingMacros(): WingMacro[] {
  const wide = FOUR_BY_FOUR_TRANSFORMS.filter((transform) => transform.name.includes('w'));
  const outer = FOUR_BY_FOUR_TRANSFORMS.filter((transform) => !transform.name.includes('w'));
  const unique = new Map<string, WingMacro>();

  for (const bookend of wide) {
    for (const first of outer) {
      for (const second of outer) {
        if (second.name[0] === first.name[0]) continue;
        for (const third of outer) {
          if (third.name[0] === second.name[0]) continue;
          const moves = [
            bookend.name,
            first.name,
            second.name,
            third.name,
            inverseName(bookend.name),
          ];
          const transformed = applyNames(SOLVED_COORDINATES, moves);
          if (!centersMatchSolved(transformed)) continue;
          if (pairedWingCount(transformed.wings) !== 9) continue;
          unique.set(transformed.wings.join(','), { moves, wings: transformed.wings });
        }
      }
    }
  }

  const result = [...unique.values()];
  if (result.length === 0) throw new Error('No center-preserving wing-pair macros were generated.');
  return result;
}

const LAST_TWO_GENERATORS: readonly (readonly FourByFourMoveName[])[] = [
  ["Uw'", 'R', 'U', "R'", 'F', "R'", "F'", 'R', 'Uw'],
  ['Uw', 'R', 'U', "R'", 'F', "R'", "F'", 'R', "Uw'"],
  ['Dw', 'R', "F'", 'U', "R'", 'F', "Dw'"],
  ["Dw'", 'R', "F'", 'U', "R'", 'F', 'Dw'],
];

function buildLastTwoMacros(): WingMacro[] {
  const unique = new Map<string, WingMacro>();
  const sequences = [
    ...LAST_TWO_GENERATORS,
    ...LAST_TWO_GENERATORS.map(inverseNames),
  ];
  for (const moves of sequences) {
    const transformed = applyNames(SOLVED_COORDINATES, moves);
    if (!centersMatchSolved(transformed)) {
      throw new Error(`Last-two generator ${moves.join(' ')} does not restore solved centers.`);
    }
    if (pairedWingCount(transformed.wings) !== 10) continue;
    unique.set(transformed.wings.join(','), { moves, wings: transformed.wings });
  }
  const result = [...unique.values()];
  if (result.length === 0) throw new Error('No valid last-two wing generators were produced.');
  return result;
}

export function prepareWingPairPhase(): WingPairTables {
  if (tables) return tables;
  const startedAt = performance.now();
  const pairingMacros = buildPairingMacros();
  const lastTwoMacros = buildLastTwoMacros();
  tables = {
    pairingMacros,
    lastTwoMacros,
    outerTransforms: FOUR_BY_FOUR_TRANSFORMS.filter(
      (transform) => !transform.name.includes('w'),
    ),
    preparationMs: performance.now() - startedAt,
  };
  return tables;
}

function applyWingTransform(
  wings: readonly number[],
  sourceForDestination: readonly number[],
): number[] {
  return sourceForDestination.map((source) => wings[source]);
}

interface Improvement {
  readonly wings: readonly number[];
  readonly macroIndices: readonly number[];
  readonly pairedCount: number;
  readonly visitedStates: number;
}

function findImprovement(
  wings: readonly number[],
  activeTables: WingPairTables,
): Improvement | undefined {
  const initialPaired = pairedWingCount(wings);
  let best: Improvement | undefined;
  let visitedStates = 0;

  for (let index = 0; index < activeTables.pairingMacros.length; index += 1) {
    const next = applyWingTransform(wings, activeTables.pairingMacros[index].wings);
    const pairedCount = pairedWingCount(next);
    visitedStates += 1;
    if (!best || pairedCount > best.pairedCount) {
      best = { wings: next, macroIndices: [index], pairedCount, visitedStates };
    }
  }
  if (best && best.pairedCount > initialPaired) {
    return { ...best, visitedStates };
  }

  for (let first = 0; first < activeTables.pairingMacros.length; first += 1) {
    const middle = applyWingTransform(wings, activeTables.pairingMacros[first].wings);
    for (let second = 0; second < activeTables.pairingMacros.length; second += 1) {
      const next = applyWingTransform(middle, activeTables.pairingMacros[second].wings);
      const pairedCount = pairedWingCount(next);
      visitedStates += 1;
      if (!best || pairedCount > best.pairedCount) {
        best = {
          wings: next,
          macroIndices: [first, second],
          pairedCount,
          visitedStates,
        };
      }
    }
  }
  return best && best.pairedCount > initialPaired
    ? { ...best, visitedStates }
    : undefined;
}

function pairLabels(wings: readonly number[]): number[] {
  return wings.map((piece) => EDGE_INDEX_BY_PIECE[piece]);
}

function pairedLabelCount(labels: readonly number[]): number {
  let paired = 0;
  for (const [first, second] of SLOT_PAIRS) {
    if (labels[first] === labels[second]) paired += 1;
  }
  return paired;
}

function canonicalLabelKey(labels: readonly number[]): string {
  const canonicalByLabel = new Map<number, number>();
  let nextLabel = 0;
  return labels.map((label) => {
    let canonical = canonicalByLabel.get(label);
    if (canonical === undefined) {
      canonical = nextLabel;
      nextLabel += 1;
      canonicalByLabel.set(label, canonical);
    }
    return String.fromCharCode(65 + canonical);
  }).join('');
}

interface PairingEscapeNode {
  readonly labels: readonly number[];
  readonly macroIndices: readonly number[];
  readonly pairedCount: number;
  readonly key: string;
}

function findPairingEscape(
  wings: readonly number[],
  activeTables: WingPairTables,
): Improvement | undefined {
  const initialLabels = pairLabels(wings);
  const initialPaired = pairedLabelCount(initialLabels);
  const initialKey = canonicalLabelKey(initialLabels);
  let frontier: PairingEscapeNode[] = [{
    labels: initialLabels,
    macroIndices: [],
    pairedCount: initialPaired,
    key: initialKey,
  }];
  const seen = new Set<string>([initialKey]);
  let visitedStates = 0;

  for (let depth = 1; depth <= MAX_PAIRING_ESCAPE_DEPTH; depth += 1) {
    const candidates = new Map<string, PairingEscapeNode>();
    for (const node of frontier) {
      for (let macroIndex = 0; macroIndex < activeTables.pairingMacros.length; macroIndex += 1) {
        const nextLabels = applyWingTransform(
          node.labels,
          activeTables.pairingMacros[macroIndex].wings,
        );
        visitedStates += 1;
        const pairedCount = pairedLabelCount(nextLabels);
        const macroIndices = [...node.macroIndices, macroIndex];
        if (pairedCount > initialPaired) {
          const nextWings = macroIndices.reduce(
            (current, index) => applyWingTransform(
              current,
              activeTables.pairingMacros[index].wings,
            ),
            [...wings] as readonly number[],
          );
          return {
            wings: nextWings,
            macroIndices,
            pairedCount,
            visitedStates,
          };
        }
        const key = canonicalLabelKey(nextLabels);
        if (seen.has(key) || candidates.has(key)) continue;
        candidates.set(key, { labels: nextLabels, macroIndices, pairedCount, key });
      }
    }
    for (const key of candidates.keys()) seen.add(key);
    frontier = [...candidates.values()]
      .sort((left, right) => right.pairedCount - left.pairedCount
        || left.key.localeCompare(right.key))
      .slice(0, PAIRING_ESCAPE_BEAM_WIDTH);
    if (frontier.length === 0) break;
  }
  return undefined;
}

interface LastTwoSearchResult {
  readonly moves: readonly FourByFourMoveName[];
  readonly visitedStates: number;
  readonly setupDepth: number;
}

function solveLastTwo(
  wings: readonly number[],
  activeTables: WingPairTables,
): LastTwoSearchResult {
  const initialLabels = pairLabels(wings);
  interface SearchNode {
    readonly labels: readonly number[];
    readonly moves: readonly FourByFourMoveName[];
  }
  const queue: SearchNode[] = [{ labels: initialLabels, moves: [] }];
  const seen = new Set<string>([canonicalLabelKey(initialLabels)]);
  let generatorChecks = 0;

  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head];
    for (const macro of activeTables.lastTwoMacros) {
      generatorChecks += 1;
      const next = applyWingTransform(node.labels, macro.wings);
      if (pairedLabelCount(next) === EDGE_COUNT) {
        return {
          moves: [...node.moves, ...macro.moves],
          visitedStates: seen.size + generatorChecks,
          setupDepth: node.moves.length,
        };
      }
    }
    if (node.moves.length >= MAX_LAST_TWO_SETUP_DEPTH) continue;
    for (const transform of activeTables.outerTransforms) {
      const next = applyWingTransform(node.labels, transform.wings);
      const key = canonicalLabelKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ labels: next, moves: [...node.moves, transform.name] });
    }
  }

  throw new Error(
    `Last-two wing search exhausted ${seen.size} canonical setup states through depth ${MAX_LAST_TWO_SETUP_DEPTH}.`,
  );
}

export function solveWingPairs(coordinates: FourByFourCoordinates): WingPairSolution {
  assertWingPermutation(coordinates.wings);
  if (!areAllCentersSolved(coordinates)) {
    throw new Error('Wing pairing requires all six solved centers first.');
  }

  const preparedBefore = Boolean(tables);
  const activeTables = prepareWingPairPhase();
  const initialPairedEdgeCount = pairedWingCount(coordinates.wings);
  const startedAt = performance.now();
  const moves: FourByFourMoveName[] = [];
  let wings = [...coordinates.wings];
  let visitedStates = 0;
  let maxSearchDepth = 0;
  let pairingMacroCount = 0;
  let lastTwoSetupDepth = 0;

  while (pairedWingCount(wings) < 10) {
    const improvement = findImprovement(wings, activeTables)
      ?? findPairingEscape(wings, activeTables);
    if (!improvement) {
      throw new Error(
        `Wing pairing stalled at ${pairedWingCount(wings)}/${EDGE_COUNT} paired dedges after bounded escape search.`,
      );
    }
    wings = [...improvement.wings];
    visitedStates += improvement.visitedStates;
    maxSearchDepth = Math.max(maxSearchDepth, improvement.macroIndices.length);
    for (const macroIndex of improvement.macroIndices) {
      moves.push(...activeTables.pairingMacros[macroIndex].moves);
      pairingMacroCount += 1;
    }
  }

  const pairedBeforeLastTwo = pairedWingCount(wings);
  if (pairedBeforeLastTwo === 10) {
    const lastTwo = solveLastTwo(wings, activeTables);
    moves.push(...lastTwo.moves);
    wings = applyWingTransform(wings, applyNames(SOLVED_COORDINATES, lastTwo.moves).wings);
    visitedStates += lastTwo.visitedStates;
    lastTwoSetupDepth = lastTwo.setupDepth;
    maxSearchDepth = Math.max(maxSearchDepth, lastTwo.setupDepth + 1);
  }

  if (pairedWingCount(wings) !== EDGE_COUNT) {
    throw new Error(`Wing pairing ended with ${pairedWingCount(wings)}/${EDGE_COUNT} paired dedges.`);
  }

  const finalCoordinates = applyNames(coordinates, moves);
  if (!areAllCentersSolved(finalCoordinates)) {
    throw new Error('Wing pairing did not restore all solved center faces.');
  }
  if (!areWingsPaired(finalCoordinates)) {
    throw new Error('Wing pairing move reconstruction did not produce 12 paired dedges.');
  }

  return {
    moves,
    parity: classifyReducedParity(finalCoordinates),
    searchMs: performance.now() - startedAt,
    preparationMs: preparedBefore ? 0 : activeTables.preparationMs,
    visitedStates,
    maxSearchDepth,
    initialPairedEdgeCount,
    pairingMacroCount,
    lastTwoSetupDepth,
  };
}
