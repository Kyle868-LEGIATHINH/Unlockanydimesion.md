import type { RenderMetrics } from '../puzzle/renderer/three/PuzzleViewport';

export type MetricConfidence = 'Measured' | 'Reported' | 'Estimated' | 'Unavailable';

export interface HardwareMetric {
  readonly name: string;
  readonly value: string;
  readonly confidence: MetricConfidence;
  readonly detail: string;
}

interface NavigatorWithMemory extends Navigator {
  readonly deviceMemory?: number;
}

interface PerformanceWithMemory extends Performance {
  readonly memory?: {
    readonly usedJSHeapSize: number;
    readonly totalJSHeapSize: number;
    readonly jsHeapSizeLimit: number;
  };
}

export function getHardwareSnapshot(renderMetrics?: RenderMetrics): HardwareMetric[] {
  const browserNavigator = typeof navigator === 'undefined'
    ? undefined
    : navigator as NavigatorWithMemory;
  const browserPerformance = typeof performance === 'undefined'
    ? undefined
    : performance as PerformanceWithMemory;
  const heap = browserPerformance?.memory;

  return [
    {
      name: 'Logical processors',
      value: browserNavigator?.hardwareConcurrency
        ? String(browserNavigator.hardwareConcurrency)
        : 'Unavailable',
      confidence: browserNavigator?.hardwareConcurrency ? 'Reported' : 'Unavailable',
      detail: 'Browser-reported scheduling capacity; not current CPU utilization.',
    },
    {
      name: 'CPU utilization',
      value: 'Unavailable',
      confidence: 'Unavailable',
      detail: 'Web browsers do not expose reliable system-wide CPU usage.',
    },
    {
      name: 'Device memory',
      value: browserNavigator?.deviceMemory
        ? `~${browserNavigator.deviceMemory} GB`
        : 'Unavailable',
      confidence: browserNavigator?.deviceMemory ? 'Estimated' : 'Unavailable',
      detail: 'Coarsened browser hint, where supported; not free RAM.',
    },
    {
      name: 'JavaScript heap',
      value: heap ? `${(heap.usedJSHeapSize / 1_048_576).toFixed(1)} MB used` : 'Unavailable',
      confidence: heap ? 'Measured' : 'Unavailable',
      detail: heap
        ? `Browser heap limit ${(heap.jsHeapSizeLimit / 1_073_741_824).toFixed(1)} GB.`
        : 'The non-standard performance.memory API is not available.',
    },
    {
      name: 'Graphics renderer',
      value: renderMetrics?.renderer ?? 'Unavailable',
      confidence: renderMetrics ? 'Measured' : 'Unavailable',
      detail: 'WebGL context renderer string; the browser or OS may intentionally mask it.',
    },
    {
      name: 'GPU utilization',
      value: 'Unavailable',
      confidence: 'Unavailable',
      detail: 'WebGL does not expose trustworthy system-wide GPU utilization.',
    },
    {
      name: 'Viewport frame rate',
      value: renderMetrics ? `${renderMetrics.fps.toFixed(1)} FPS` : 'Awaiting viewport sample',
      confidence: renderMetrics ? 'Measured' : 'Unavailable',
      detail: renderMetrics
        ? `Latest one-second sample at ${new Date(renderMetrics.measuredAt).toLocaleTimeString()}.`
        : 'Open Puzzle Studio or 3D Solver to initialize the renderer.',
    },
    {
      name: 'Draw calls / frame',
      value: renderMetrics ? String(renderMetrics.drawCalls) : 'Unavailable',
      confidence: renderMetrics ? 'Measured' : 'Unavailable',
      detail: renderMetrics
        ? `${renderMetrics.triangles.toLocaleString()} rendered triangles in the latest frame.`
        : 'No renderer sample has been recorded.',
    },
  ];
}
