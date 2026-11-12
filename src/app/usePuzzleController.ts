import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  RendererStatus,
  RenderMetrics,
} from '../puzzle/renderer/three/PuzzleViewport';
import {
  clonePuzzleState,
  createSolvedPuzzle,
  isSolved,
  puzzleStateKey,
} from '../puzzle/core/state';
import { createPuzzleProfile } from '../puzzle/core/puzzleProfile';
import type {
  PuzzleDimensions,
  PuzzleMove,
  PuzzleState,
  PuzzleTransition,
} from '../puzzle/core/types';
import { applyMove, applyMoves, inverseMove } from '../puzzle/moves/moveEngine';
import {
  createMoveHistory,
  recordMoves,
  redoHistory,
  undoHistory,
} from '../puzzle/moves/moveHistory';
import {
  formatAlgorithm,
  formatMove,
  parseAlgorithm,
  parseAndValidateAlgorithm,
} from '../puzzle/moves/notation';
import type { ValidatedAlgorithm } from '../puzzle/moves/notation';
import { generateScramble } from '../puzzle/scramble/generateScramble';
import type { SolverResult } from '../puzzle/solver/interfaces/Solver';
import type { PuzzleSolver } from '../puzzle/solver/interfaces/Solver';
import { FourByFourSolver } from '../puzzle/solver/four-by-four/FourByFourSolver';
import { FourByFourReductionService } from '../puzzle/solver/four-by-four/FourByFourReductionService';
import type { ReductionStageResult } from '../puzzle/solver/four-by-four/FourByFourReductionService';
import { TwoByTwoSolver } from '../puzzle/solver/two-by-two/TwoByTwoSolver';
import { ThreeByThreeSolver } from '../puzzle/solver/three-by-three/ThreeByThreeSolver';
import { validatePuzzleState } from '../puzzle/validation/validatePuzzle';
import {
  createSessionRecord,
  loadSessionHistory,
  saveSessionHistory,
} from '../storage/sessionHistory';
import type { SessionRecord } from '../storage/sessionHistory';

export type PlaybackStatus =
  | 'idle'
  | 'solving'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'completed'
  | 'stopped'
  | 'error';

export interface SolutionSession {
  readonly status: PlaybackStatus;
  readonly initialState?: PuzzleState;
  readonly result?: SolverResult;
  readonly currentIndex: number;
  readonly error?: string;
}

export interface MoveLogEntry {
  readonly id: number;
  readonly notation: string;
  readonly source: 'manual' | 'scramble' | 'custom-scramble' | 'algorithm' | 'undo' | 'redo' | 'solution' | 'reduction';
  readonly timestamp: number;
}

export interface ReductionStageStatus {
  readonly status: 'idle' | 'running' | 'applying' | 'completed' | 'error';
  readonly stage?: 'ud-pair' | 'ud-separation' | 'fb-pair' | 'remaining-centers' | 'wing-pair' | 'parity';
  readonly result?: ReductionStageResult;
  readonly error?: string;
}

const DEFAULT_DIMENSIONS: PuzzleDimensions = { x: 3, y: 3, z: 3 };
const DEFAULT_ANIMATION_MS = 320;

function readAnimationDuration(): number {
  if (typeof window === 'undefined') return DEFAULT_ANIMATION_MS;
  try {
    const stored = window.localStorage.getItem('nexus.animation-duration-ms');
    if (stored === null) return DEFAULT_ANIMATION_MS;
    const value = Number(stored);
    return Number.isFinite(value) && value >= 0 && value <= 2000
      ? value
      : DEFAULT_ANIMATION_MS;
  } catch {
    return DEFAULT_ANIMATION_MS;
  }
}

export function usePuzzleController() {
  const [puzzle, setPuzzle] = useState(() => createSolvedPuzzle(DEFAULT_DIMENSIONS));
  const puzzleRef = useRef(puzzle);
  const [transition, setTransition] = useState<PuzzleTransition>();
  const transitionId = useRef(1);
  const [moveHistory, setMoveHistory] = useState(createMoveHistory);
  const [moveLog, setMoveLog] = useState<readonly MoveLogEntry[]>([]);
  const moveLogId = useRef(1);
  const [lastScramble, setLastScramble] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingRef = useRef(false);
  const animationFallback = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const animationWaiter = useRef<(() => void) | undefined>(undefined);
  const [animationDurationMs, setAnimationDurationState] = useState(readAnimationDuration);
  const [renderMetrics, setRenderMetrics] = useState<RenderMetrics>();
  const [rendererStatus, setRendererStatus] = useState<RendererStatus>('initializing');
  const [sceneSynchronized, setSceneSynchronized] = useState(true);
  const [solution, setSolution] = useState<SolutionSession>({
    status: 'idle',
    currentIndex: 0,
  });
  const solutionRef = useRef(solution);
  const [reductionStage, setReductionStage] = useState<ReductionStageStatus>({ status: 'idle' });
  const reductionGeneration = useRef(0);
  const reductionServiceRef = useRef<FourByFourReductionService | undefined>(undefined);
  if (!reductionServiceRef.current) {
    reductionServiceRef.current = new FourByFourReductionService();
  }
  const fourByFourSolverRef = useRef<FourByFourSolver | undefined>(undefined);
  if (!fourByFourSolverRef.current) {
    fourByFourSolverRef.current = new FourByFourSolver();
  }
  const twoByTwoSolverRef = useRef<TwoByTwoSolver | undefined>(undefined);
  if (!twoByTwoSolverRef.current) twoByTwoSolverRef.current = new TwoByTwoSolver();
  const solverRef = useRef<ThreeByThreeSolver | undefined>(undefined);
  if (!solverRef.current) solverRef.current = new ThreeByThreeSolver('full');
  const solveGeneration = useRef(0);
  const [history, setHistory] = useState<readonly SessionRecord[]>(loadSessionHistory);

  useEffect(() => {
    puzzleRef.current = puzzle;
  }, [puzzle]);

  useEffect(() => {
    solutionRef.current = solution;
  }, [solution]);

  useEffect(() => () => {
    reductionServiceRef.current?.dispose();
    fourByFourSolverRef.current?.dispose();
    twoByTwoSolverRef.current?.dispose();
    solverRef.current?.dispose();
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationWaiter.current?.();
    animationWaiter.current = undefined;
  }, []);

  const appendMoveLog = useCallback((
    moves: readonly PuzzleMove[],
    dimensions: PuzzleDimensions,
    source: MoveLogEntry['source'],
  ) => {
    const timestamp = Date.now();
    const entries = moves.map((move) => ({
      id: moveLogId.current++,
      notation: formatMove(move, dimensions),
      source,
      timestamp,
    }));
    setMoveLog((current) => [...current, ...entries].slice(-500));
  }, []);

  const invalidateSolution = useCallback(() => {
    solveGeneration.current += 1;
    setSolution({ status: 'idle', currentIndex: 0 });
  }, []);

  const invalidateReductionStage = useCallback(() => {
    reductionGeneration.current += 1;
    setReductionStage({ status: 'idle' });
  }, []);

  const resolveAnimationWaiter = useCallback(() => {
    const resolve = animationWaiter.current;
    animationWaiter.current = undefined;
    resolve?.();
  }, []);

  const waitForAnimationCompletion = useCallback(() => new Promise<void>((resolve) => {
    animationWaiter.current?.();
    animationWaiter.current = resolve;
  }), []);

  const startAnimationFallback = useCallback(() => {
    animatingRef.current = true;
    setIsAnimating(true);
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = setTimeout(() => {
      animatingRef.current = false;
      setIsAnimating(false);
      animationFallback.current = undefined;
      resolveAnimationWaiter();
    }, animationDurationMs + 180);
  }, [animationDurationMs, resolveAnimationWaiter]);

  const executeAnimatedMove = useCallback((
    move: PuzzleMove,
    source: MoveLogEntry['source'],
    options: {
      preserveSolution?: boolean;
      preserveReduction?: boolean;
      trackUndo?: boolean;
    } = {},
  ): boolean => {
    if (animatingRef.current) return false;
    const before = puzzleRef.current;
    const after = applyMove(before, move);
    const nextTransition: PuzzleTransition = {
      id: transitionId.current++,
      before,
      after,
      move,
    };
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition(nextTransition);
    setSceneSynchronized(false);
    startAnimationFallback();
    appendMoveLog([move], before.dimensions, source);
    if (options.trackUndo !== false) {
      setMoveHistory((current) => recordMoves(current, [move]));
    }
    if (!options.preserveSolution) invalidateSolution();
    if (!options.preserveReduction) invalidateReductionStage();
    return true;
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, startAnimationFallback]);

  const createPuzzle = useCallback((dimensions: PuzzleDimensions) => {
    const next = createSolvedPuzzle(dimensions);
    puzzleRef.current = next;
    setPuzzle(next);
    setTransition(undefined);
    setMoveHistory(createMoveHistory());
    setMoveLog([]);
    setLastScramble('');
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = undefined;
    resolveAnimationWaiter();
    animatingRef.current = false;
    setIsAnimating(false);
    setSceneSynchronized(true);
    invalidateSolution();
    invalidateReductionStage();
  }, [invalidateReductionStage, invalidateSolution, resolveAnimationWaiter]);

  const resetPuzzle = useCallback(() => {
    createPuzzle(puzzleRef.current.dimensions);
  }, [createPuzzle]);

  const executeBulk = useCallback((
    moves: readonly PuzzleMove[],
    source: MoveLogEntry['source'],
  ): boolean => {
    if (animatingRef.current || moves.length === 0) return false;
    const before = puzzleRef.current;
    const after = applyMoves(before, moves);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition(undefined);
    setMoveHistory((current) => recordMoves(current, moves));
    appendMoveLog(moves, before.dimensions, source);
    setSceneSynchronized(true);
    invalidateSolution();
    invalidateReductionStage();
    return true;
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution]);

  const animateReductionResult = useCallback(async (
    result: ReductionStageResult,
    generation: number,
    stage: NonNullable<ReductionStageStatus['stage']>,
  ) => {
    setReductionStage({ status: 'applying', stage, result });
    for (const move of result.moves) {
      if (generation !== reductionGeneration.current) return false;
      const completion = waitForAnimationCompletion();
      const accepted = executeAnimatedMove(move, 'reduction', {
        preserveReduction: true,
      });
      if (!accepted) {
        resolveAnimationWaiter();
        throw new Error('Reduction playback was interrupted because the puzzle became busy.');
      }
      await completion;
    }
    if (puzzleStateKey(puzzleRef.current) !== puzzleStateKey(result.finalState)) {
      throw new Error('Animated reduction playback diverged from the independently verified stage result.');
    }
    setReductionStage({ status: 'completed', stage, result });
    return true;
  }, [executeAnimatedMove, resolveAnimationWaiter, waitForAnimationCompletion]);

  const runFourByFourCenterPair = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    if (initial.dimensions.x !== 4 || initial.dimensions.y !== 4 || initial.dimensions.z !== 4) {
      setReductionStage({ status: 'error', error: 'The center-pair stage supports 4×4×4 only.' });
      return;
    }
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'ud-pair' });
    try {
      const result = await reductionServiceRef.current!.solveUdCenterPair(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'ud-pair');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'ud-pair',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const runFourByFourCenterSeparation = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    if (initial.dimensions.x !== 4 || initial.dimensions.y !== 4 || initial.dimensions.z !== 4) {
      setReductionStage({
        status: 'error',
        stage: 'ud-separation',
        error: 'The center-separation stage supports 4×4×4 only.',
      });
      return;
    }
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'ud-separation' });
    try {
      const result = await reductionServiceRef.current!.separateUdCenters(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'ud-separation');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'ud-separation',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const runFourByFourFbPair = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'fb-pair' });
    try {
      const result = await reductionServiceRef.current!.groupFbCenters(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'fb-pair');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'fb-pair',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const runFourByFourRemainingCenters = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'remaining-centers' });
    try {
      const result = await reductionServiceRef.current!.solveRemainingCenters(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'remaining-centers');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'remaining-centers',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const runFourByFourWingPair = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    if (initial.dimensions.x !== 4 || initial.dimensions.y !== 4 || initial.dimensions.z !== 4) {
      setReductionStage({
        status: 'error',
        stage: 'wing-pair',
        error: 'The wing-pair stage supports 4×4×4 only.',
      });
      return;
    }
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'wing-pair' });
    try {
      const result = await reductionServiceRef.current!.pairWings(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'wing-pair');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'wing-pair',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const runFourByFourParityCorrection = useCallback(async () => {
    if (animatingRef.current
      || reductionStage.status === 'running'
      || reductionStage.status === 'applying') return;
    const initial = clonePuzzleState(puzzleRef.current);
    if (initial.dimensions.x !== 4 || initial.dimensions.y !== 4 || initial.dimensions.z !== 4) {
      setReductionStage({
        status: 'error',
        stage: 'parity',
        error: 'The parity-correction stage supports 4×4×4 only.',
      });
      return;
    }
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running', stage: 'parity' });
    try {
      const result = await reductionServiceRef.current!.correctParity(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      await animateReductionResult(result, generation, 'parity');
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        stage: 'parity',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [animateReductionResult, reductionStage.status]);

  const scramblePuzzle = useCallback((length = 25) => {
    const dimensions = puzzleRef.current.dimensions;
    const moves = generateScramble(dimensions, { length });
    executeBulk(moves, 'scramble');
    const notation = formatAlgorithm(moves, dimensions);
    setLastScramble(notation);
    const record = createSessionRecord({ dimensions, scramble: notation });
    setHistory((current) => {
      const next = [record, ...current].slice(0, 50);
      saveSessionHistory(next);
      return next;
    });
  }, [executeBulk]);

  const executeAlgorithm = useCallback((algorithm: string) => {
    const moves = parseAlgorithm(algorithm, puzzleRef.current.dimensions);
    return executeBulk(moves, 'algorithm');
  }, [executeBulk]);

  const validateCustomScramble = useCallback((algorithm: string): ValidatedAlgorithm => (
    parseAndValidateAlgorithm(algorithm, puzzleRef.current)
  ), []);

  const applyCustomScramble = useCallback((algorithm: string): ValidatedAlgorithm => {
    const validated = parseAndValidateAlgorithm(algorithm, puzzleRef.current);
    if (validated.moves.length === 0) {
      throw new Error('Enter at least one scramble move before applying it.');
    }
    const dimensions = puzzleRef.current.dimensions;
    if (!executeBulk(validated.moves, 'custom-scramble')) {
      throw new Error('The scramble cannot be applied while the puzzle is animating.');
    }
    setLastScramble(validated.normalized);
    const record = createSessionRecord({
      dimensions,
      scramble: validated.normalized,
    });
    setHistory((current) => {
      const next = [record, ...current].slice(0, 50);
      saveSessionHistory(next);
      return next;
    });
    return validated;
  }, [executeBulk]);

  const undo = useCallback(() => {
    if (animatingRef.current) return;
    const step = undoHistory(moveHistory);
    if (!step) return;
    const original = step.move;
    const inverse = inverseMove(original);
    const before = puzzleRef.current;
    const after = applyMove(before, inverse);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition({ id: transitionId.current++, before, after, move: inverse });
    setMoveHistory(step.history);
    appendMoveLog([inverse], before.dimensions, 'undo');
    setSceneSynchronized(false);
    startAnimationFallback();
    invalidateSolution();
    invalidateReductionStage();
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, moveHistory, startAnimationFallback]);

  const redo = useCallback(() => {
    if (animatingRef.current) return;
    const step = redoHistory(moveHistory);
    if (!step) return;
    const move = step.move;
    const before = puzzleRef.current;
    const after = applyMove(before, move);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition({ id: transitionId.current++, before, after, move });
    setMoveHistory(step.history);
    appendMoveLog([move], before.dimensions, 'redo');
    setSceneSynchronized(false);
    startAnimationFallback();
    invalidateSolution();
    invalidateReductionStage();
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, moveHistory, startAnimationFallback]);

  const solveCurrent = useCallback(async () => {
    if (animatingRef.current || solutionRef.current.status === 'solving') return;
    const initialState = clonePuzzleState(puzzleRef.current);
    const candidates: PuzzleSolver[] = [
      twoByTwoSolverRef.current!,
      solverRef.current!,
      fourByFourSolverRef.current!,
    ];
    const solver = candidates.find((candidate) => candidate.supports(initialState));
    if (!solver) {
      setSolution({
        status: 'error',
        currentIndex: 0,
        initialState,
        error: `No verified solver supports ${initialState.dimensions.x}×${initialState.dimensions.y}×${initialState.dimensions.z}.`,
      });
      return;
    }
    const initialKey = puzzleStateKey(initialState);
    const generation = solveGeneration.current + 1;
    solveGeneration.current = generation;
    setSolution({ status: 'solving', currentIndex: 0, initialState });
    try {
      const result = await solver.solve(initialState);
      if (solveGeneration.current !== generation
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      setSolution({ status: 'ready', currentIndex: 0, initialState, result });
      const notation = formatAlgorithm(result.moves, initialState.dimensions);
      const record = createSessionRecord({
        dimensions: initialState.dimensions,
        scramble: lastScramble || undefined,
        solution: notation,
        solutionLength: result.moves.length,
        solveTimeMs: result.statistics.totalMs,
        verified: result.verification.valid,
      });
      setHistory((current) => {
        const next = [record, ...current].slice(0, 50);
        saveSessionHistory(next);
        return next;
      });
    } catch (error) {
      if (solveGeneration.current !== generation) return;
      setSolution({
        status: 'error',
        currentIndex: 0,
        initialState,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [lastScramble]);

  const playSolution = useCallback(() => {
    setSolution((current) => current.result
      ? { ...current, status: current.currentIndex >= current.result.moves.length ? 'completed' : 'playing' }
      : current);
  }, []);

  const pauseSolution = useCallback(() => {
    setSolution((current) => current.status === 'playing'
      ? { ...current, status: 'paused' }
      : current);
  }, []);

  const stopSolution = useCallback(() => {
    setSolution((current) => current.result ? { ...current, status: 'stopped' } : current);
  }, []);

  const nextSolutionMove = useCallback(() => {
    const current = solutionRef.current;
    if (!current.result || current.currentIndex >= current.result.moves.length || animatingRef.current) return;
    const move = current.result.moves[current.currentIndex];
    if (!executeAnimatedMove(move, 'solution', { preserveSolution: true, trackUndo: false })) return;
    setSolution((latest) => {
      const nextIndex = latest.currentIndex + 1;
      return {
        ...latest,
        currentIndex: nextIndex,
        status: nextIndex >= latest.result!.moves.length ? 'completed' : latest.status,
      };
    });
  }, [executeAnimatedMove]);

  const previousSolutionMove = useCallback(() => {
    const current = solutionRef.current;
    if (!current.result || current.currentIndex <= 0 || animatingRef.current) return;
    const move = inverseMove(current.result.moves[current.currentIndex - 1]);
    if (!executeAnimatedMove(move, 'solution', { preserveSolution: true, trackUndo: false })) return;
    setSolution((latest) => ({
      ...latest,
      currentIndex: Math.max(0, latest.currentIndex - 1),
      status: 'paused',
    }));
  }, [executeAnimatedMove]);

  const restartSolution = useCallback(() => {
    const current = solutionRef.current;
    if (!current.initialState || !current.result) return;
    const restored = clonePuzzleState(current.initialState);
    puzzleRef.current = restored;
    setPuzzle(restored);
    setTransition(undefined);
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = undefined;
    resolveAnimationWaiter();
    animatingRef.current = false;
    setIsAnimating(false);
    setSceneSynchronized(true);
    setSolution({ ...current, currentIndex: 0, status: 'ready' });
    invalidateReductionStage();
  }, [invalidateReductionStage, resolveAnimationWaiter]);

  useEffect(() => {
    if (solution.status !== 'playing' || isAnimating || !solution.result) return undefined;
    if (solution.currentIndex >= solution.result.moves.length) {
      setSolution((current) => ({ ...current, status: 'completed' }));
      return undefined;
    }
    const timer = setTimeout(nextSolutionMove, 40);
    return () => clearTimeout(timer);
  }, [isAnimating, nextSolutionMove, solution]);

  const setAnimationDurationMs = useCallback((duration: number) => {
    const next = Math.max(0, Math.min(2000, Math.round(duration)));
    setAnimationDurationState(next);
    try {
      window.localStorage.setItem('nexus.animation-duration-ms', String(next));
    } catch {
      // A denied localStorage write does not affect the active setting.
    }
  }, []);

  const onAnimationComplete = useCallback((synchronized: boolean) => {
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = undefined;
    animatingRef.current = false;
    setIsAnimating(false);
    setSceneSynchronized(synchronized);
    resolveAnimationWaiter();
  }, [resolveAnimationWaiter]);

  const onRendererStatusChange = useCallback((
    status: RendererStatus,
    synchronized: boolean,
  ) => {
    setRendererStatus(status);
    setSceneSynchronized(status === 'ready' && synchronized);
    if (status !== 'ready') setRenderMetrics(undefined);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveSessionHistory([]);
  }, []);

  const validation = useMemo(() => validatePuzzleState(puzzle), [puzzle]);
  const solved = useMemo(() => isSolved(puzzle), [puzzle]);
  const profile = useMemo(() => createPuzzleProfile(puzzle.dimensions), [puzzle.dimensions]);
  const activeSolver = [
    twoByTwoSolverRef.current,
    solverRef.current,
    fourByFourSolverRef.current,
  ]
    .find((candidate) => candidate.supports(puzzle));

  return {
    puzzle,
    profile,
    transition,
    validation,
    solved,
    isAnimating,
    sceneSynchronized,
    undoCount: moveHistory.undo.length,
    redoCount: moveHistory.redo.length,
    moveLog,
    moveCount: moveHistory.undo.length,
    lastScramble,
    animationDurationMs,
    renderMetrics,
    rendererStatus,
    solution,
    reductionStage,
    history,
    solverSupported: Boolean(activeSolver),
    solverDescriptor: activeSolver?.descriptor,
    createPuzzle,
    resetPuzzle,
    scramblePuzzle,
    executeMove: executeAnimatedMove,
    executeAlgorithm,
    validateCustomScramble,
    applyCustomScramble,
    runFourByFourCenterPair,
    runFourByFourCenterSeparation,
    runFourByFourFbPair,
    runFourByFourRemainingCenters,
    runFourByFourWingPair,
    runFourByFourParityCorrection,
    undo,
    redo,
    solveCurrent,
    playSolution,
    pauseSolution,
    stopSolution,
    nextSolutionMove,
    previousSolutionMove,
    restartSolution,
    setAnimationDurationMs,
    setRenderMetrics,
    onRendererStatusChange,
    onAnimationStart: () => {
      animatingRef.current = true;
      setIsAnimating(true);
    },
    onAnimationComplete,
    clearHistory,
  };
}

export type PuzzleController = ReturnType<typeof usePuzzleController>;
