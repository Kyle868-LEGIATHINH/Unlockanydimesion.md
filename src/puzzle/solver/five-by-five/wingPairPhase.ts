import { createSolvedPuzzle } from '../../core/state';
import type { Face, Vector3Int } from '../../core/types';
import { areAllFiveByFiveCenterCoordinatesSolved } from './FiveByFiveCenterSolver';
import type {
  FiveByFiveCoordinates,
  FiveByFiveCoordinateTransform,
} from './fiveByFiveCoordinates';
import {
  FIVE_BY_FIVE_MIDGE_SLOTS,
  FIVE_BY_FIVE_TRANSFORMS,
  FIVE_BY_FIVE_WING_SLOTS,
  applyFiveByFiveTransform,
  extractFiveByFiveCoordinates,
  fiveByFiveTransform,
} from './fiveByFiveCoordinates';
import { FIVE_BY_FIVE_ACTIONS } from './fiveByFiveMoves';

const EDGE_COUNT = 12;
const PIECES_PER_EDGE = 3;
const MAX_LAST_TWO_SETUP_DEPTH = 7;
const MAX_PAIRING_ESCAPE_DEPTH = 4;
const PAIRING_ESCAPE_BEAM_WIDTH = 4_096;

interface EdgeMacro {
  readonly moves: readonly string[];
  readonly wings: readonly number[];
  readonly midges: readonly number[];
}

interface WingPairTables {
  readonly pairingMacros: readonly EdgeMacro[];
  readonly lastTwoMacros: readonly EdgeMacro[];
  readonly outerTransforms: readonly FiveByFiveCoordinateTransform[];
  readonly preparationMs: number;
}

export interface FiveByFiveWingPairSolution {
  readonly moves: readonly string[];
  readonly searchMs: number;
  readonly preparationMs: number;
  readonly visitedStates: number;
  readonly maxSearchDepth: number;
  readonly initialPairedEdgeCount: number;
  readonly pairingMacroCount: number;
  readonly lastTwoSetupDepth: number;
}

interface EdgeOrbitState {
  readonly wings: readonly number[];
  readonly midges: readonly number[];
}

let tables: WingPairTables | undefined;

const SOLVED_COORDINATES = extractFiveByFiveCoordinates(
  createSolvedPuzzle({ x: 5, y: 5, z: 5 }),
);

function boundaryFaces(position: Vector3Int): readonly Face[] {
  const faces: Face[] = [];
  if (position.y === 4) faces.push('U');
  if (position.x === 4) faces.push('R');
  if (position.z === 4) faces.push('F');
  if (position.y === 0) faces.push('D');
  if (position.x === 0) faces.push('L');
  if (position.z === 0) faces.push('B');
  return faces;
}

function edgeKey(position: Vector3Int): string {
  return [...boundaryFaces(position)].sort().join('');
}

const EDGE_KEYS: string[] = [];
const EDGE_INDEX_BY_KEY = new Map<string, number>();
for (const position of FIVE_BY_FIVE_WING_SLOTS) {
  const key = edgeKey(position);
  if (EDGE_INDEX_BY_KEY.has(key)) continue;
  EDGE_INDEX_BY_KEY.set(key, EDGE_KEYS.length);
  EDGE_KEYS.push(key);
}

if (EDGE_KEYS.length !== EDGE_COUNT) {
  throw new Error(`5×5 edge slots define ${EDGE_KEYS.length} edges instead of ${EDGE_COUNT}.`);
}

const EDGE_INDEX_BY_WING_SLOT = FIVE_BY_FIVE_WING_SLOTS.map((position) => (
  EDGE_INDEX_BY_KEY.get(edgeKey(position))!
));
const EDGE_INDEX_BY_MIDGE_SLOT = FIVE_BY_FIVE_MIDGE_SLOTS.map((position) => (
  EDGE_INDEX_BY_KEY.get(edgeKey(position))!
));
const EDGE_INDEX_BY_WING_IDENTITY = [...EDGE_INDEX_BY_WING_SLOT];
const EDGE_INDEX_BY_MIDGE_IDENTITY = [...EDGE_INDEX_BY_MIDGE_SLOT];

const WING_SLOTS_BY_EDGE = EDGE_KEYS.map((_key, edgeIndex) => {
  const slots = EDGE_INDEX_BY_WING_SLOT
    .map((edge, slot) => ({ edge, slot }))
    .filter((entry) => entry.edge === edgeIndex)
    .map((entry) => entry.slot);
  if (slots.length !== 2) throw new Error(`5×5 edge ${edgeIndex} has ${slots.length} wing slots.`);
  return slots as [number, number];
});

const MIDGE_SLOT_BY_EDGE = EDGE_KEYS.map((_key, edgeIndex) => {
  const slots = EDGE_INDEX_BY_MIDGE_SLOT
    .map((edge, slot) => ({ edge, slot }))
    .filter((entry) => entry.edge === edgeIndex)
    .map((entry) => entry.slot);
  if (slots.length !== 1) throw new Error(`5×5 edge ${edgeIndex} has ${slots.length} midge slots.`);
  return slots[0];
});

function assertPermutation(values: readonly number[], size: number, label: string): void {
  if (values.length !== size
    || new Set(values).size !== size
    || values.some((value) => !Number.isInteger(value) || value < 0 || value >= size)) {
    throw new Error(`${label} must contain every index from 0 through ${size - 1}.`);
  }
}

export function pairedReducedEdgeCount(state: EdgeOrbitState): number {
  assertPermutation(state.wings, 24, 'Wing permutation');
  assertPermutation(state.midges, 12, 'Midge permutation');
  let paired = 0;
  for (let edge = 0; edge < EDGE_COUNT; edge += 1) {
    const [firstWingSlot, secondWingSlot] = WING_SLOTS_BY_EDGE[edge];
    const midgeSlot = MIDGE_SLOT_BY_EDGE[edge];
    const identity = EDGE_INDEX_BY_MIDGE_IDENTITY[state.midges[midgeSlot]];
    if (EDGE_INDEX_BY_WING_IDENTITY[state.wings[firstWingSlot]] === identity
      && EDGE_INDEX_BY_WING_IDENTITY[state.wings[secondWingSlot]] === identity) {
      paired += 1;
    }
  }
  return paired;
}

export function areReducedEdgesPaired(coordinates: FiveByFiveCoordinates): boolean {
  return pairedReducedEdgeCount(coordinates) === EDGE_COUNT;
}

function inverseName(name: string): string {
  if (name.endsWith('2')) return name;
  return name.endsWith("'") ? name.slice(0, -1) : `${name}'`;
}

function inverseNames(names: readonly string[]): string[] {
  return [...names].reverse().map(inverseName);
}

function applyNames(
  coordinates: FiveByFiveCoordinates,
  names: readonly string[],
): FiveByFiveCoordinates {
  return names.reduce(
    (current, name) => applyFiveByFiveTransform(current, fiveByFiveTransform(name)),
    coordinates,
  );
}

function buildPairingMacros(): EdgeMacro[] {
  const wide = FIVE_BY_FIVE_TRANSFORMS.filter((transform) => transform.action.kind === 'wide');
  const outer = FIVE_BY_FIVE_TRANSFORMS.filter((transform) => transform.action.kind === 'outer');
  const unique = new Map<string, EdgeMacro>();

  for (const bookend of wide) {
    for (const first of outer) {
      for (const second of outer) {
        if (second.action.face === first.action.face) continue;
        for (const third of outer) {
          if (third.action.face === second.action.face) continue;
          const moves = [
            bookend.name,
            first.name,
            second.name,
            third.name,
            inverseName(bookend.name),
          ];
          const transformed = applyNames(SOLVED_COORDINATES, moves);
          if (!areAllFiveByFiveCenterCoordinatesSolved(transformed)) continue;
          if (pairedReducedEdgeCount(transformed) !== 9) continue;
          const key = `${transformed.wings.join(',')}|${transformed.midges.join(',')}`;
          unique.set(key, {
            moves,
            wings: transformed.wings,
            midges: transformed.midges,
          });
        }
      }
    }
  }

  const result = [...unique.values()];
  if (result.length === 0) {
    throw new Error('No center-preserving 5×5 edge-pair macros were generated.');
  }
  return result;
}

const LAST_TWO_GENERATORS: readonly (readonly string[])[] = [
  ["Uw'", 'R', 'U', "R'", 'F', "R'", "F'", 'R', 'Uw'],
  ['Uw', 'R', 'U', "R'", 'F', "R'", "F'", 'R', "Uw'"],
  ['Dw', 'R', "F'", 'U', "R'", 'F', "Dw'"],
  ["Dw'", 'R', "F'", 'U', "R'", 'F', 'Dw'],
  // Pairs the pure midge-transposition class while restoring all 54 centers.
  [
    'Lw', 'D', "L'", "D'", "Lw'",
    "3Lw'", "D'", "L'", 'D', '3Lw',
    '3Lw', 'D', "L'", "D'", "3Lw'",
  ],
];

function buildLastTwoMacros(pairingMacros: readonly EdgeMacro[]): EdgeMacro[] {
  const unique = new Map<string, EdgeMacro>();
  const sequences = [
    ...LAST_TWO_GENERATORS,
    ...LAST_TWO_GENERATORS.map(inverseNames),
  ];
  for (const moves of sequences) {
    const transformed = applyNames(SOLVED_COORDINATES, moves);
    if (!areAllFiveByFiveCenterCoordinatesSolved(transformed)) continue;
    if (pairedReducedEdgeCount(transformed) !== 10) continue;
    const key = `${transformed.wings.join(',')}|${transformed.midges.join(',')}`;
    unique.set(key, {
      moves,
      wings: transformed.wings,
      midges: transformed.midges,
    });
  }
  const solvedEdges: EdgeOrbitState = {
    wings: SOLVED_COORDINATES.wings,
    midges: SOLVED_COORDINATES.midges,
  };
  for (const first of pairingMacros) {
    const middle = applyOrbitTransform(solvedEdges, first);
    for (const second of pairingMacros) {
      const transformed = applyOrbitTransform(middle, second);
      if (pairedReducedEdgeCount(transformed) !== 10) continue;
      const key = `${transformed.wings.join(',')}|${transformed.midges.join(',')}`;
      unique.set(key, {
        moves: [...first.moves, ...second.moves],
        wings: transformed.wings,
        midges: transformed.midges,
      });
    }
  }
  const result = [...unique.values()];
  if (result.length === 0) throw new Error('No valid 5×5 last-two edge generators were produced.');
  return result;
}

export function prepareFiveByFiveWingPairPhase(): WingPairTables {
  if (tables) return tables;
  const startedAt = performance.now();
  const pairingMacros = buildPairingMacros();
  tables = {
    pairingMacros,
    lastTwoMacros: buildLastTwoMacros(pairingMacros),
    outerTransforms: FIVE_BY_FIVE_TRANSFORMS.filter(
      (transform) => transform.action.kind === 'outer',
    ),
    preparationMs: performance.now() - startedAt,
  };
  return tables;
}

function applyOrbitTransform(
  state: EdgeOrbitState,
  transform: Pick<EdgeMacro, 'wings' | 'midges'>,
): EdgeOrbitState {
  return {
    wings: transform.wings.map((source) => state.wings[source]),
    midges: transform.midges.map((source) => state.midges[source]),
  };
}

interface Improvement extends EdgeOrbitState {
  readonly macroIndices: readonly number[];
  readonly pairedCount: number;
  readonly visitedStates: number;
}

function findImprovement(
  state: EdgeOrbitState,
  activeTables: WingPairTables,
): Improvement | undefined {
  const initialPaired = pairedReducedEdgeCount(state);
  let best: Improvement | undefined;
  let visitedStates = 0;

  for (let index = 0; index < activeTables.pairingMacros.length; index += 1) {
    const next = applyOrbitTransform(state, activeTables.pairingMacros[index]);
    const pairedCount = pairedReducedEdgeCount(next);
    visitedStates += 1;
    if (!best || pairedCount > best.pairedCount) {
      best = { ...next, macroIndices: [index], pairedCount, visitedStates };
    }
  }
  if (best && best.pairedCount > initialPaired) return { ...best, visitedStates };

  for (let first = 0; first < activeTables.pairingMacros.length; first += 1) {
    const middle = applyOrbitTransform(state, activeTables.pairingMacros[first]);
    for (let second = 0; second < activeTables.pairingMacros.length; second += 1) {
      const next = applyOrbitTransform(middle, activeTables.pairingMacros[second]);
      const pairedCount = pairedReducedEdgeCount(next);
      visitedStates += 1;
      if (!best || pairedCount > best.pairedCount) {
        best = {
          ...next,
          macroIndices: [first, second],
          pairedCount,
          visitedStates,
        };
      }
    }
  }
  return best && best.pairedCount > initialPaired ? { ...best, visitedStates } : undefined;
}

interface EdgeLabels {
  readonly wings: readonly number[];
  readonly midges: readonly number[];
}

function edgeLabels(state: EdgeOrbitState): EdgeLabels {
  return {
    wings: state.wings.map((piece) => EDGE_INDEX_BY_WING_IDENTITY[piece]),
    midges: state.midges.map((piece) => EDGE_INDEX_BY_MIDGE_IDENTITY[piece]),
  };
}

function pairedLabelCount(labels: EdgeLabels): number {
  let paired = 0;
  for (let edge = 0; edge < EDGE_COUNT; edge += 1) {
    const [first, second] = WING_SLOTS_BY_EDGE[edge];
    const midge = MIDGE_SLOT_BY_EDGE[edge];
    if (labels.wings[first] === labels.midges[midge]
      && labels.wings[second] === labels.midges[midge]) paired += 1;
  }
  return paired;
}

function canonicalLabelKey(labels: EdgeLabels): string {
  const canonicalByLabel = new Map<number, number>();
  let nextLabel = 0;
  const encode = (label: number) => {
    let canonical = canonicalByLabel.get(label);
    if (canonical === undefined) {
      canonical = nextLabel;
      nextLabel += 1;
      canonicalByLabel.set(label, canonical);
    }
    return String.fromCharCode(65 + canonical);
  };
  return `${labels.wings.map(encode).join('')}|${labels.midges.map(encode).join('')}`;
}

function applyLabelTransform(
  labels: EdgeLabels,
  transform: Pick<EdgeMacro, 'wings' | 'midges'>,
): EdgeLabels {
  return {
    wings: transform.wings.map((source) => labels.wings[source]),
    midges: transform.midges.map((source) => labels.midges[source]),
  };
}

interface PairingEscapeNode {
  readonly labels: EdgeLabels;
  readonly macroIndices: readonly number[];
  readonly pairedCount: number;
  readonly key: string;
}

function findPairingEscape(
  state: EdgeOrbitState,
  activeTables: WingPairTables,
): Improvement | undefined {
  const initialLabels = edgeLabels(state);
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
        const nextLabels = applyLabelTransform(node.labels, activeTables.pairingMacros[macroIndex]);
        visitedStates += 1;
        const pairedCount = pairedLabelCount(nextLabels);
        const macroIndices = [...node.macroIndices, macroIndex];
        if (pairedCount > initialPaired) {
          const nextState = macroIndices.reduce(
            (current, index) => applyOrbitTransform(
              current,
              activeTables.pairingMacros[index],
            ),
            state,
          );
          return { ...nextState, macroIndices, pairedCount, visitedStates };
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
  readonly moves: readonly string[];
  readonly visitedStates: number;
  readonly setupDepth: number;
}

function solveLastTwo(
  state: EdgeOrbitState,
  activeTables: WingPairTables,
): LastTwoSearchResult {
  interface SearchNode {
    readonly labels: EdgeLabels;
    readonly moves: readonly string[];
  }
  const initialLabels = edgeLabels(state);
  const queue: SearchNode[] = [{ labels: initialLabels, moves: [] }];
  const seen = new Set<string>([canonicalLabelKey(initialLabels)]);
  let generatorChecks = 0;
  const finishMacros = [...activeTables.lastTwoMacros, ...activeTables.pairingMacros];

  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head];
    for (const macro of finishMacros) {
      generatorChecks += 1;
      const next = applyLabelTransform(node.labels, macro);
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
      const next = applyLabelTransform(node.labels, transform);
      const key = canonicalLabelKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ labels: next, moves: [...node.moves, transform.name] });
    }
  }
  throw new Error(
    `5×5 last-two edge search exhausted ${seen.size} canonical setups through depth ${MAX_LAST_TWO_SETUP_DEPTH}; pairing macros ${activeTables.pairingMacros.length}, finish macros ${finishMacros.length}, state ${canonicalLabelKey(initialLabels)}.`,
  );
}

export function solveFiveByFiveWingPairs(
  coordinates: FiveByFiveCoordinates,
): FiveByFiveWingPairSolution {
  if (!areAllFiveByFiveCenterCoordinatesSolved(coordinates)) {
    throw new Error('5×5 edge pairing requires all 54 solved centers first.');
  }
  const preparedBefore = Boolean(tables);
  const activeTables = prepareFiveByFiveWingPairPhase();
  const initialPairedEdgeCount = pairedReducedEdgeCount(coordinates);
  const startedAt = performance.now();
  const moves: string[] = [];
  let state: EdgeOrbitState = {
    wings: [...coordinates.wings],
    midges: [...coordinates.midges],
  };
  let visitedStates = 0;
  let maxSearchDepth = 0;
  let pairingMacroCount = 0;
  let lastTwoSetupDepth = 0;

  while (pairedReducedEdgeCount(state) < 10) {
    const improvement = findImprovement(state, activeTables)
      ?? findPairingEscape(state, activeTables);
    if (!improvement) {
      throw new Error(
        `5×5 edge pairing stalled at ${pairedReducedEdgeCount(state)}/${EDGE_COUNT} reduced edges.`,
      );
    }
    state = { wings: improvement.wings, midges: improvement.midges };
    visitedStates += improvement.visitedStates;
    maxSearchDepth = Math.max(maxSearchDepth, improvement.macroIndices.length);
    for (const macroIndex of improvement.macroIndices) {
      moves.push(...activeTables.pairingMacros[macroIndex].moves);
      pairingMacroCount += 1;
    }
  }

  if (pairedReducedEdgeCount(state) === 10) {
    const lastTwo = solveLastTwo(state, activeTables);
    moves.push(...lastTwo.moves);
    state = applyOrbitTransform(state, applyNames(SOLVED_COORDINATES, lastTwo.moves));
    visitedStates += lastTwo.visitedStates;
    lastTwoSetupDepth = lastTwo.setupDepth;
    maxSearchDepth = Math.max(maxSearchDepth, lastTwo.setupDepth + 1);
  }

  if (pairedReducedEdgeCount(state) !== EDGE_COUNT) {
    throw new Error(
      `5×5 edge pairing ended with ${pairedReducedEdgeCount(state)}/${EDGE_COUNT} reduced edges.`,
    );
  }
  const finalCoordinates = applyNames(coordinates, moves);
  if (!areAllFiveByFiveCenterCoordinatesSolved(finalCoordinates)) {
    throw new Error('5×5 edge pairing did not restore all solved centers.');
  }
  if (!areReducedEdgesPaired(finalCoordinates)) {
    throw new Error('5×5 edge-pair move reconstruction did not produce 12 reduced edges.');
  }
  return {
    moves,
    searchMs: performance.now() - startedAt,
    preparationMs: preparedBefore ? 0 : activeTables.preparationMs,
    visitedStates,
    maxSearchDepth,
    initialPairedEdgeCount,
    pairingMacroCount,
    lastTwoSetupDepth,
  };
}

if (PIECES_PER_EDGE * EDGE_COUNT !== 36) {
  throw new Error('5×5 reduced-edge cardinality is inconsistent.');
}
