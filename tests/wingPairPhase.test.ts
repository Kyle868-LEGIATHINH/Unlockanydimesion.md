import {
  cubeFromFaces,
  EdgeFlipError,
  ParityError,
  parseFaceletString,
} from '@turnwise/cube-solver';
import { describe, expect, it } from 'vitest';
import { createSolvedPuzzle, worldFaceOfSticker } from '../src/puzzle/core/state';
import { applyMove, applyMoves } from '../src/puzzle/moves/moveEngine';
import { generateScramble } from '../src/puzzle/scramble/generateScramble';
import { solveUdCenterPair } from '../src/puzzle/solver/four-by-four/centerPairPhase';
import { solveUdCenterSeparation } from '../src/puzzle/solver/four-by-four/centerSeparationPhase';
import { ReducedFourByFourSolver } from '../src/puzzle/solver/four-by-four/ReducedFourByFourSolver';
import { correctReducedParity } from '../src/puzzle/solver/four-by-four/parityCorrectionPhase';
import {
  applyFourByFourTransform,
  extractFourByFourCoordinates,
  fourByFourTransform,
} from '../src/puzzle/solver/four-by-four/fourByFourCoordinates';
import {
  FOUR_BY_FOUR_ACTIONS,
  fourByFourAction,
} from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import type { FourByFourMoveName } from '../src/puzzle/solver/four-by-four/fourByFourMoves';
import {
  analyzeFourByFour,
  toReducedFaceletString,
} from '../src/puzzle/solver/four-by-four/fourByFourState';
import { classifyReducedParity } from '../src/puzzle/solver/four-by-four/reducedParity';
import { solveRemainingCenters } from '../src/puzzle/solver/four-by-four/remainingCentersPhase';
import { solveFbCenterPair } from '../src/puzzle/solver/four-by-four/sideCenterPairPhase';
import {
  pairedWingCount,
  solveWingPairs,
} from '../src/puzzle/solver/four-by-four/wingPairPhase';
import { validatePuzzleState } from '../src/puzzle/validation/validatePuzzle';

const dimensions = { x: 4, y: 4, z: 4 } as const;
const moveNames = new Set(FOUR_BY_FOUR_ACTIONS.map((action) => action.name));

function random(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1597334677) + 3812015801) >>> 0;
    return value / 0x1_0000_0000;
  };
}

function applyNames(state: ReturnType<typeof createSolvedPuzzle>, names: readonly FourByFourMoveName[]) {
  return names.reduce(
    (current, name) => applyMove(current, fourByFourAction(name).move),
    state,
  );
}

function solveCenters(state: ReturnType<typeof createSolvedPuzzle>) {
  state = applyNames(state, solveUdCenterPair(extractFourByFourCoordinates(state)).moves);
  state = applyNames(state, solveUdCenterSeparation(extractFourByFourCoordinates(state)).moves);
  state = applyNames(state, solveFbCenterPair(extractFourByFourCoordinates(state)).moves);
  return applyNames(state, solveRemainingCenters(extractFourByFourCoordinates(state)).moves);
}

describe('4×4 wing-pair phase', () => {
  it('pairs all 12 dedges after the existing center pipeline and replays exactly', async () => {
    const solved = createSolvedPuzzle(dimensions);
    const parityKinds = new Set<string>();
    const finisher = new ReducedFourByFourSolver();
    let guardedParityState = false;
    for (let seed = 1; seed <= 20; seed += 1) {
      const scramble = generateScramble(dimensions, {
        length: 30,
        random: random(seed),
      });
      const centerSolved = solveCenters(applyMoves(solved, scramble));
      expect(analyzeFourByFour(centerSolved).centersSolved, `Center seed ${seed}`).toBe(true);

      const initialCoordinates = extractFourByFourCoordinates(centerSolved);
      const solution = solveWingPairs(initialCoordinates);
      expect(solution.moves.every((name) => moveNames.has(name))).toBe(true);

      const replayed = applyNames(centerSolved, solution.moves);
      const validation = validatePuzzleState(replayed);
      const analysis = analyzeFourByFour(replayed);
      expect(validation.valid, validation.issues.map((issue) => issue.message).join(' ')).toBe(true);
      expect(analysis.valid, analysis.issues.join(' ')).toBe(true);
      expect(analysis.centersSolved, `Wing seed ${seed}`).toBe(true);
      expect(analysis.pairedEdgeCount, `Wing seed ${seed}`).toBe(12);
      expect(analysis.edgesPaired, `Wing seed ${seed}`).toBe(true);

      const parity = classifyReducedParity(extractFourByFourCoordinates(replayed));
      expect(solution.parity, `Parity metadata seed ${seed}`).toEqual(parity);
      expect(finisher.supports(replayed), `Finisher support seed ${seed}`).toBe(parity.parityFree);
      if (!parity.parityFree && !guardedParityState) {
        await expect(finisher.solve(replayed)).rejects.toThrow(/parity correction/i);
        guardedParityState = true;
      }
      parityKinds.add(parity.kind);
      let projectionError: unknown;
      try {
        cubeFromFaces(parseFaceletString(toReducedFaceletString(replayed)));
      } catch (error) {
        projectionError = error;
      }
      if (parity.ollParity) {
        expect(projectionError, `OLL projection seed ${seed}`).toBeInstanceOf(EdgeFlipError);
      } else if (parity.pllParity) {
        expect(projectionError, `PLL projection seed ${seed}`).toBeInstanceOf(ParityError);
      } else {
        expect(projectionError, `Parity-free projection seed ${seed}`).toBeUndefined();
      }

      const correction = correctReducedParity(extractFourByFourCoordinates(replayed));
      expect(correction.initialParity).toEqual(parity);
      expect(correction.ollCorrectionApplied).toBe(parity.ollParity);
      expect(correction.pllCorrectionApplied).toBe(parity.pllParity);
      const corrected = applyNames(replayed, correction.moves);
      const correctedAnalysis = analyzeFourByFour(corrected);
      const correctedParity = classifyReducedParity(extractFourByFourCoordinates(corrected));
      expect(correctedAnalysis.reductionReady, `Corrected reduction seed ${seed}`).toBe(true);
      expect(correctedParity.parityFree, `Corrected parity seed ${seed}`).toBe(true);
      expect(() => cubeFromFaces(parseFaceletString(toReducedFaceletString(corrected))), `Corrected projection seed ${seed}`)
        .not.toThrow();

      const transformed = solution.moves.reduce(
        (coordinates, name) => applyFourByFourTransform(coordinates, fourByFourTransform(name)),
        initialCoordinates,
      );
      expect(transformed).toEqual(extractFourByFourCoordinates(replayed));
    }
    expect(guardedParityState).toBe(true);
    expect(parityKinds).toEqual(new Set(['parity-free', 'oll', 'pll', 'oll-and-pll']));
  }, 120_000);

  it('matches the sticker-level paired-edge predicate over a long legal composition', () => {
    let state = createSolvedPuzzle(dimensions);
    for (let index = 0; index < 240; index += 1) {
      const action = FOUR_BY_FOUR_ACTIONS[(index * 19 + 7) % FOUR_BY_FOUR_ACTIONS.length];
      state = applyMove(state, action.move);
      const analysis = analyzeFourByFour(state);
      const coordinates = extractFourByFourCoordinates(state);
      expect(pairedWingCount(coordinates.wings), `Move ${index + 1}: ${action.name}`)
        .toBe(analysis.pairedEdgeCount);
    }
  });

  it('proves reachable wing sticker orientation is determined by piece identity and slot', () => {
    const solved = createSolvedPuzzle(dimensions);
    const wingIds = solved.cubies
      .filter((cubie) => cubie.stickers.length === 2)
      .map((cubie) => cubie.id);
    expect(wingIds).toHaveLength(24);

    for (const wingId of wingIds) {
      const queue = [solved];
      const seenLocalStates = new Set<string>();
      const orientationBySlot = new Map<string, string>();
      for (let head = 0; head < queue.length; head += 1) {
        const state = queue[head];
        const cubie = state.cubies.find((candidate) => candidate.id === wingId)!;
        const localKey = [
          cubie.position.x,
          cubie.position.y,
          cubie.position.z,
          ...cubie.orientation,
        ].join(':');
        if (seenLocalStates.has(localKey)) continue;
        seenLocalStates.add(localKey);

        const slotKey = `${cubie.position.x}:${cubie.position.y}:${cubie.position.z}`;
        const stickerSignature = cubie.stickers
          .map((sticker) => `${worldFaceOfSticker(cubie, sticker.localFace)}=${sticker.color}`)
          .sort()
          .join('|');
        const previous = orientationBySlot.get(slotKey);
        if (previous !== undefined) expect(stickerSignature, `${wingId} at ${slotKey}`).toBe(previous);
        else orientationBySlot.set(slotKey, stickerSignature);

        for (const action of FOUR_BY_FOUR_ACTIONS) {
          const next = applyMove(state, action.move);
          const nextCubie = next.cubies.find((candidate) => candidate.id === wingId)!;
          const nextKey = [
            nextCubie.position.x,
            nextCubie.position.y,
            nextCubie.position.z,
            ...nextCubie.orientation,
          ].join(':');
          if (!seenLocalStates.has(nextKey)) queue.push(next);
        }
      }
      expect(orientationBySlot.size, wingId).toBe(24);
    }
  }, 30_000);

  it('returns no moves for an already paired solved state', () => {
    const solution = solveWingPairs(extractFourByFourCoordinates(
      createSolvedPuzzle(dimensions),
    ));
    expect(solution.moves).toEqual([]);
  });

  it('rejects a state whose centers are not solved', () => {
    const state = applyMove(
      createSolvedPuzzle(dimensions),
      fourByFourAction('Rw').move,
    );
    expect(() => solveWingPairs(extractFourByFourCoordinates(state)))
      .toThrow(/solved centers/i);
  });
});
