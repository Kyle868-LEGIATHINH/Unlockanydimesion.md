import {
  cubeFromFaces,
  formatAlgorithm as formatSolverAlgorithm,
  parseFaceletString,
  prepare,
  solve,
} from '@turnwise/cube-solver';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle } from '../src/puzzle/core/state';
import type { PuzzleMove, PuzzleState } from '../src/puzzle/core/types';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { parseAlgorithm } from '../src/puzzle/moves/notation';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { solveUdCenterPair } from '../src/puzzle/solver/four-by-four/centerPairPhase';
import { solveUdCenterSeparation } from '../src/puzzle/solver/four-by-four/centerSeparationPhase';
import { extractFourByFourCoordinates } from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import { fourByFourAction } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import type { FourByFourMoveName } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import { toReducedFaceletString } from '../src/puzzle/solver/four-by-four/fourByFourState';
import { correctReducedParity } from '../src/puzzle/solver/four-by-four/parityCorrectionPhase';
import type { ReducedParityKind } from '../src/puzzle/solver/four-by-four/reducedParity';
import { classifyReducedParity } from '../src/puzzle/solver/four-by-four/reducedParity';
import { solveRemainingCenters } from '../src/puzzle/solver/four-by-four/remainingCentersPhase';
import { solveFbCenterPair } from '../src/puzzle/solver/four-by-four/sideCenterPairPhase';
import { solveWingPairs } from '../src/puzzle/solver/four-by-four/wingPairPhase';
import { verifySolution } from '../src/puzzle/validation/verifySolution';

const dimensions = { x: 4, y: 4, z: 4 } as const;

interface NodeProcessSubset {
  readonly env: Readonly<Record<string, string | undefined>>;
  memoryUsage(): { readonly heapUsed: number };
}

const nodeProcess = (globalThis as typeof globalThis & { process?: NodeProcessSubset }).process;

function positiveInteger(name: string, fallback: number): number {
  const value = Number(nodeProcess?.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

const caseCount = positiveInteger('NEXUS_4X4_SOAK_CASES', 8);
const scrambleLength = positiveInteger('NEXUS_4X4_SOAK_LENGTH', 30);
const reportSoak = nodeProcess?.env.NEXUS_4X4_SOAK_REPORT === '1';
const regressionSeeds = [33, 38, 50, 55] as const;
const soakSeeds = reportSoak
  ? Array.from({ length: caseCount }, (_unused, index) => index + 1)
  : [...Array.from({ length: caseCount }, (_unused, index) => index + 1), ...regressionSeeds];

function random(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 2246822519) + 3266489917) >>> 0;
    return value / 0x1_0000_0000;
  };
}

function applyNames(
  state: PuzzleState,
  names: readonly FourByFourMoveName[],
  moves: PuzzleMove[],
): PuzzleState {
  for (const name of names) {
    const move = fourByFourAction(name).move;
    moves.push(move);
    state = applyMove(state, move);
  }
  return state;
}

interface StageTimings {
  readonly udCenterPairMs: number;
  readonly udSeparationMs: number;
  readonly fbCenterPairMs: number;
  readonly remainingCentersMs: number;
  readonly wingPairMs: number;
  readonly parityCorrectionMs: number;
  readonly threeByThreeFinishMs: number;
  readonly finalVerificationMs: number;
}

interface SoakCaseResult {
  readonly seed: number;
  readonly solutionLength: number;
  readonly parityKind: ReducedParityKind;
  readonly totalMs: number;
  readonly stages: StageTimings;
}

function elapsed(startedAt: number): number {
  return performance.now() - startedAt;
}

function mean(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function percentile(values: readonly number[], fraction: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1);
  return sorted[index];
}

describe('verified full 4×4 solver pipeline', () => {
  it(`solves ${soakSeeds.length} deterministic inner/wide scrambles and replays every original state`, () => {
    const heapBefore = nodeProcess?.memoryUsage().heapUsed;
    const preparationStart = performance.now();
    prepare();
    const threeByThreePreparationMs = elapsed(preparationStart);
    const solved = createSolvedPuzzle(dimensions);
    const results: SoakCaseResult[] = [];
    const failures: Array<{ readonly seed: number; readonly error: string }> = [];

    for (const seed of soakSeeds) {
      try {
        const totalStart = performance.now();
        const caseScrambleLength = !reportSoak
          && regressionSeeds.some((regressionSeed) => regressionSeed === seed)
          ? 40
          : scrambleLength;
        const scramble = generateScramble(dimensions, {
          length: caseScrambleLength,
          random: random(seed),
        });
        const scrambled = applyMoves(solved, scramble);
        const moves: PuzzleMove[] = [];
        let current = scrambled;
        let startedAt = performance.now();

        current = applyNames(
          current,
          solveUdCenterPair(extractFourByFourCoordinates(current)).moves,
          moves,
        );
        const udCenterPairMs = elapsed(startedAt);
        startedAt = performance.now();
        current = applyNames(
          current,
          solveUdCenterSeparation(extractFourByFourCoordinates(current)).moves,
          moves,
        );
        const udSeparationMs = elapsed(startedAt);
        startedAt = performance.now();
        current = applyNames(
          current,
          solveFbCenterPair(extractFourByFourCoordinates(current)).moves,
          moves,
        );
        const fbCenterPairMs = elapsed(startedAt);
        startedAt = performance.now();
        current = applyNames(
          current,
          solveRemainingCenters(extractFourByFourCoordinates(current)).moves,
          moves,
        );
        const remainingCentersMs = elapsed(startedAt);
        startedAt = performance.now();
        current = applyNames(
          current,
          solveWingPairs(extractFourByFourCoordinates(current)).moves,
          moves,
        );
        const wingPairMs = elapsed(startedAt);
        const parityKind = classifyReducedParity(
          extractFourByFourCoordinates(current),
        ).kind;
        startedAt = performance.now();
        const parityCorrection = correctReducedParity(extractFourByFourCoordinates(current));
        current = applyNames(current, parityCorrection.moves, moves);
        const parityCorrectionMs = elapsed(startedAt);
        expect(classifyReducedParity(extractFourByFourCoordinates(current)).parityFree, `Seed ${seed}`)
          .toBe(true);

        startedAt = performance.now();
        const reducedCube = cubeFromFaces(parseFaceletString(toReducedFaceletString(current)));
        const finish = parseAlgorithm(
          formatSolverAlgorithm(solve(reducedCube, { effort: 'fast' })),
          dimensions,
        );
        moves.push(...finish);
        const threeByThreeFinishMs = elapsed(startedAt);
        startedAt = performance.now();
        const verification = verifySolution(scrambled, moves);
        const finalVerificationMs = elapsed(startedAt);
        if (!verification.valid) {
          throw new Error(verification.failure ?? 'Original-state replay failed.');
        }

        results.push({
          seed,
          solutionLength: moves.length,
          parityKind,
          totalMs: elapsed(totalStart),
          stages: {
            udCenterPairMs,
            udSeparationMs,
            fbCenterPairMs,
            remainingCentersMs,
            wingPairMs,
            parityCorrectionMs,
            threeByThreeFinishMs,
            finalVerificationMs,
          },
        });
      } catch (error) {
        failures.push({
          seed,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const heapAfter = nodeProcess?.memoryUsage().heapUsed;
    const totals = results.map((result) => result.totalMs);
    const lengths = results.map((result) => result.solutionLength);
    const parityDistribution = Object.fromEntries(
      ['parity-free', 'oll', 'pll', 'oll-and-pll'].map((kind) => [
        kind,
        results.filter((result) => result.parityKind === kind).length,
      ]),
    );
    const stageMeans = Object.fromEntries(
      (Object.keys(results[0]?.stages ?? {}) as Array<keyof StageTimings>).map((stage) => [
        stage,
        mean(results.map((result) => result.stages[stage])),
      ]),
    );
    const report = {
      requestedCases: soakSeeds.length,
      passedCases: results.length,
      failedCases: failures.length,
      scrambleLength,
      threeByThreePreparationMs,
      solutionLength: results.length === 0 ? undefined : {
        min: Math.min(...lengths),
        mean: mean(lengths),
        max: Math.max(...lengths),
      },
      totalMs: results.length === 0 ? undefined : {
        min: Math.min(...totals),
        mean: mean(totals),
        p50: percentile(totals, 0.5),
        p95: percentile(totals, 0.95),
        max: Math.max(...totals),
      },
      meanStageMs: stageMeans,
      parityDistribution,
      observedHeapDeltaBytes: heapBefore === undefined || heapAfter === undefined
        ? undefined
        : heapAfter - heapBefore,
      failures,
    };

    if (reportSoak) console.log(`NEXUS_4X4_SOAK\n${JSON.stringify(report, null, 2)}`);
    expect(failures).toEqual([]);
    expect(results).toHaveLength(soakSeeds.length);
  }, 300_000);
});
