import { createSolvedPuzzle } from '../puzzle/core/state';
import type { PuzzleDimensions } from '../puzzle/core/types';
import { applyMoves, inverseMoves } from '../puzzle/moves/moveEngine';
import type { RenderMetrics } from '../puzzle/renderer/three/PuzzleViewport';
import { generateScramble } from '../puzzle/scramble/generateScramble';
import { verifySolution } from '../puzzle/validation/verifySolution';

export type BenchmarkStatus = 'Measured' | 'Unavailable';

export interface BenchmarkResult {
  readonly name: string;
  readonly durationMs?: number;
  readonly throughput?: string;
  readonly status: BenchmarkStatus;
  readonly conditions: string;
}

export interface BenchmarkReport {
  readonly startedAt: string;
  readonly dimensions: PuzzleDimensions;
  readonly userAgent: string;
  readonly results: readonly BenchmarkResult[];
  readonly heapDeltaBytes?: number;
}

interface PerformanceWithMemory extends Performance {
  readonly memory?: { readonly usedJSHeapSize: number };
}

function measure(operation: () => void): number {
  const started = performance.now();
  operation();
  return performance.now() - started;
}

export async function runBenchmarks(
  dimensions: PuzzleDimensions,
  renderMetrics?: RenderMetrics,
): Promise<BenchmarkReport> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  const memory = (performance as PerformanceWithMemory).memory;
  const heapBefore = memory?.usedJSHeapSize;
  const generationIterations = 30;
  const moveCount = 300;
  const scrambleIterations = 500;

  const generationMs = measure(() => {
    for (let index = 0; index < generationIterations; index += 1) {
      createSolvedPuzzle(dimensions);
    }
  });

  const base = createSolvedPuzzle(dimensions);
  const moves = generateScramble(dimensions, { length: moveCount });
  let moved = base;
  const moveMs = measure(() => {
    moved = applyMoves(base, moves);
  });

  const scrambleMs = measure(() => {
    for (let index = 0; index < scrambleIterations; index += 1) {
      generateScramble(dimensions, { length: 25 });
    }
  });

  const verificationMs = measure(() => {
    const verification = verifySolution(moved, inverseMoves(moves));
    if (!verification.valid) throw new Error(verification.failure ?? 'Benchmark verification failed.');
  });

  const heapAfter = memory?.usedJSHeapSize;
  return {
    startedAt: new Date().toISOString(),
    dimensions,
    userAgent: typeof navigator === 'undefined' ? 'Unavailable' : navigator.userAgent,
    heapDeltaBytes: heapBefore !== undefined && heapAfter !== undefined
      ? heapAfter - heapBefore
      : undefined,
    results: [
      {
        name: 'Puzzle generation',
        durationMs: generationMs,
        throughput: `${(generationIterations * 1000 / generationMs).toFixed(0)} puzzles/s`,
        status: 'Measured',
        conditions: `${generationIterations} fresh ${dimensions.x}×${dimensions.y}×${dimensions.z} states`,
      },
      {
        name: 'Move execution + invariants',
        durationMs: moveMs,
        throughput: `${(moveCount * 1000 / moveMs).toFixed(0)} moves/s`,
        status: 'Measured',
        conditions: `${moveCount} legal moves; full structural validation after each move`,
      },
      {
        name: 'Scramble generation',
        durationMs: scrambleMs,
        throughput: `${(scrambleIterations * 1000 / scrambleMs).toFixed(0)} scrambles/s`,
        status: 'Measured',
        conditions: `${scrambleIterations} legal 25-move sequences`,
      },
      {
        name: 'Solution verification',
        durationMs: verificationMs,
        throughput: `${moveCount} moves replayed`,
        status: 'Measured',
        conditions: 'Copied scrambled state, replayed inverse, validated solved state',
      },
      {
        name: 'Rendering sample',
        durationMs: renderMetrics ? 1000 / renderMetrics.fps : undefined,
        throughput: renderMetrics ? `${renderMetrics.fps.toFixed(1)} FPS` : undefined,
        status: renderMetrics ? 'Measured' : 'Unavailable',
        conditions: renderMetrics
          ? `${renderMetrics.renderedCubies} cubies, ${renderMetrics.drawCalls} draw calls, latest live sample`
          : 'Open a 3D viewport before running the benchmark',
      },
    ],
  };
}
