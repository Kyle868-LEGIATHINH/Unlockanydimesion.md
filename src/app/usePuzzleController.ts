import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RenderMetrics } from '../puzzle/renderer/three/PuzzleViewport';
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
import { formatAlgorithm, formatMove, parseAlgorithm } from '../puzzle/moves/notation';
import { generateScramble } from '../puzzle/scramble/generateScramble';
import type { SolverResult } from '../puzzle/solver/interfaces/Solver';
import type { PuzzleSolver } from '../puzzle/solver/interfaces/Solver';
import { ReducedFourByFourSolver } from '../puzzle/solver/four-by-four/ReducedFourByFourSolver';
import { FourByFourReductionService } from '../puzzle/solver/four-by-four/FourByFourReductionService';
import type { CenterPairStageResult } from '../puzzle/solver/four-by-four/FourByFourReductionService';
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
  readonly source: 'manual' | 'scramble' | 'algorithm' | 'undo' | 'redo' | 'solution' | 'reduction';
  readonly timestamp: number;
}

export interface ReductionStageStatus {
  readonly status: 'idle' | 'running' | 'completed' | 'error';
  readonly result?: CenterPairStageResult;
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
  const [undoStack, setUndoStack] = useState<readonly PuzzleMove[]>([]);
  const [redoStack, setRedoStack] = useState<readonly PuzzleMove[]>([]);
  const [moveLog, setMoveLog] = useState<readonly MoveLogEntry[]>([]);
  const moveLogId = useRef(1);
  const [lastScramble, setLastScramble] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingRef = useRef(false);
  const animationFallback = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [animationDurationMs, setAnimationDurationState] = useState(readAnimationDuration);
  const [renderMetrics, setRenderMetrics] = useState<RenderMetrics>();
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
  const reducedFourByFourSolverRef = useRef<ReducedFourByFourSolver | undefined>(undefined);
  if (!reducedFourByFourSolverRef.current) {
    reducedFourByFourSolverRef.current = new ReducedFourByFourSolver();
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
    reducedFourByFourSolverRef.current?.dispose();
    twoByTwoSolverRef.current?.dispose();
    solverRef.current?.dispose();
    if (animationFallback.current) clearTimeout(animationFallback.current);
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

  const startAnimationFallback = useCallback(() => {
    animatingRef.current = true;
    setIsAnimating(true);
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = setTimeout(() => {
      animatingRef.current = false;
      setIsAnimating(false);
      animationFallback.current = undefined;
    }, animationDurationMs + 180);
  }, [animationDurationMs]);

  const executeAnimatedMove = useCallback((
    move: PuzzleMove,
    source: MoveLogEntry['source'],
    options: { preserveSolution?: boolean; trackUndo?: boolean } = {},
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
      setUndoStack((current) => [...current, move]);
      setRedoStack([]);
    }
    if (!options.preserveSolution) invalidateSolution();
    invalidateReductionStage();
    return true;
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, startAnimationFallback]);

  const createPuzzle = useCallback((dimensions: PuzzleDimensions) => {
    const next = createSolvedPuzzle(dimensions);
    puzzleRef.current = next;
    setPuzzle(next);
    setTransition(undefined);
    setUndoStack([]);
    setRedoStack([]);
    setMoveLog([]);
    setLastScramble('');
    if (animationFallback.current) clearTimeout(animationFallback.current);
    animationFallback.current = undefined;
    animatingRef.current = false;
    setIsAnimating(false);
    setSceneSynchronized(true);
    invalidateSolution();
    invalidateReductionStage();
  }, [invalidateReductionStage, invalidateSolution]);

  const resetPuzzle = useCallback(() => {
    createPuzzle(puzzleRef.current.dimensions);
  }, [createPuzzle]);

  const executeBulk = useCallback((
    moves: readonly PuzzleMove[],
    source: MoveLogEntry['source'],
  ) => {
    if (animatingRef.current || moves.length === 0) return;
    const before = puzzleRef.current;
    const after = applyMoves(before, moves);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition(undefined);
    setUndoStack((current) => [...current, ...moves]);
    setRedoStack([]);
    appendMoveLog(moves, before.dimensions, source);
    setSceneSynchronized(true);
    invalidateSolution();
    invalidateReductionStage();
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution]);

  const runFourByFourCenterPair = useCallback(async () => {
    if (animatingRef.current || reductionStage.status === 'running') return;
    const initial = clonePuzzleState(puzzleRef.current);
    if (initial.dimensions.x !== 4 || initial.dimensions.y !== 4 || initial.dimensions.z !== 4) {
      setReductionStage({ status: 'error', error: 'The center-pair stage supports 4×4×4 only.' });
      return;
    }
    const initialKey = puzzleStateKey(initial);
    const generation = reductionGeneration.current + 1;
    reductionGeneration.current = generation;
    setReductionStage({ status: 'running' });
    try {
      const result = await reductionServiceRef.current!.solveUdCenterPair(initial);
      if (generation !== reductionGeneration.current
        || puzzleStateKey(puzzleRef.current) !== initialKey) return;
      executeBulk(result.moves, 'reduction');
      setReductionStage({ status: 'completed', result });
    } catch (error) {
      if (generation !== reductionGeneration.current) return;
      setReductionStage({
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, [executeBulk, reductionStage.status]);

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
    executeBulk(moves, 'algorithm');
  }, [executeBulk]);

  const undo = useCallback(() => {
    if (animatingRef.current || undoStack.length === 0) return;
    const original = undoStack[undoStack.length - 1];
    const inverse = inverseMove(original);
    const before = puzzleRef.current;
    const after = applyMove(before, inverse);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition({ id: transitionId.current++, before, after, move: inverse });
    setUndoStack((current) => current.slice(0, -1));
    setRedoStack((current) => [...current, original]);
    appendMoveLog([inverse], before.dimensions, 'undo');
    setSceneSynchronized(false);
    startAnimationFallback();
    invalidateSolution();
    invalidateReductionStage();
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, startAnimationFallback, undoStack]);

  const redo = useCallback(() => {
    if (animatingRef.current || redoStack.length === 0) return;
    const move = redoStack[redoStack.length - 1];
    const before = puzzleRef.current;
    const after = applyMove(before, move);
    puzzleRef.current = after;
    setPuzzle(after);
    setTransition({ id: transitionId.current++, before, after, move });
    setRedoStack((current) => current.slice(0, -1));
    setUndoStack((current) => [...current, move]);
    appendMoveLog([move], before.dimensions, 'redo');
    setSceneSynchronized(false);
    startAnimationFallback();
    invalidateSolution();
    invalidateReductionStage();
  }, [appendMoveLog, invalidateReductionStage, invalidateSolution, redoStack, startAnimationFallback]);

  const solveCurrent = useCallback(async () => {
    if (animatingRef.current || solutionRef.current.status === 'solving') return;
    const initialState = clonePuzzleState(puzzleRef.current);
    const candidates: PuzzleSolver[] = [
      twoByTwoSolverRef.current!,
      solverRef.current!,
      reducedFourByFourSolverRef.current!,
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
    animatingRef.current = false;
    setIsAnimating(false);
    setSceneSynchronized(true);
    setSolution({ ...current, currentIndex: 0, status: 'ready' });
    invalidateReductionStage();
  }, [invalidateReductionStage]);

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
    reducedFourByFourSolverRef.current,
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
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    moveLog,
    moveCount: undoStack.length,
    lastScramble,
    animationDurationMs,
    renderMetrics,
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
    runFourByFourCenterPair,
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
    onAnimationStart: () => {
      animatingRef.current = true;
      setIsAnimating(true);
    },
    onAnimationComplete,
    clearHistory,
  };
}

export type PuzzleController = ReturnType<typeof usePuzzleController>;
