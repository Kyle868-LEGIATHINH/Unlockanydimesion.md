import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Play,
  Timer,
} from 'lucide-react';
import { useState } from 'react';
import type { PuzzleController } from '../app/usePuzzleController';
import type { BenchmarkReport } from '../benchmark/runBenchmarks';
import { runBenchmarks } from '../benchmark/runBenchmarks';
import { Button, PageHeading, Panel, StatusBadge } from '../components/ui';
import { formatBytes, formatDimensions, formatDuration, formatTimestamp } from '../utils/format';

export function BenchmarkPage({ controller }: { controller: PuzzleController }) {
  const [report, setReport] = useState<BenchmarkReport>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      const next = await runBenchmarks(controller.puzzle.dimensions, controller.renderMetrics);
      setReport(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page page--benchmark">
      <PageHeading
        eyebrow="BENCHMARK"
        title="Measure the engine on this browser."
        description="Benchmarks execute real generation, move, scramble, and verification workloads. Results include their conditions and are never substituted with target numbers."
        action={(
          <Button variant="primary" onClick={run} disabled={running || controller.isAnimating}>
            {running ? <Activity className="spin" size={16} /> : <Play size={16} />}
            {running ? 'Running…' : 'Run benchmark suite'}
          </Button>
        )}
      />

      <div className="benchmark-notice">
        <AlertTriangle size={17} />
        <span>Move execution includes full invariant validation after every move. Keep this tab foregrounded for a representative rendering sample.</span>
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}

      {report ? (
        <>
          <div className="benchmark-run-meta">
            <div><span>RUN AT</span><strong>{formatTimestamp(report.startedAt)}</strong></div>
            <div><span>PUZZLE</span><strong>{formatDimensions(report.dimensions)}</strong></div>
            <div><span>HEAP DELTA</span><strong>{formatBytes(report.heapDeltaBytes)}</strong></div>
            <StatusBadge tone="success">REAL RUN</StatusBadge>
          </div>

          <div className="benchmark-grid">
            {report.results.map((result) => (
              <article className="benchmark-card" key={result.name}>
                <div className="benchmark-card__heading">
                  <span>{result.status === 'Measured' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}</span>
                  <strong>{result.name}</strong>
                  <StatusBadge tone={result.status === 'Measured' ? 'success' : 'neutral'}>{result.status.toUpperCase()}</StatusBadge>
                </div>
                <div className="benchmark-card__result">
                  <strong>{formatDuration(result.durationMs)}</strong>
                  <span>{result.throughput ?? 'Unavailable'}</span>
                </div>
                <p>{result.conditions}</p>
              </article>
            ))}
          </div>

          <Panel eyebrow="TEST CONDITIONS" title="Runtime identity">
            <dl className="technical-list">
              <div><dt>User agent</dt><dd className="technical-list__wrap">{report.userAgent}</dd></div>
              <div><dt>Dimensions</dt><dd>{formatDimensions(report.dimensions)}</dd></div>
              <div><dt>Generation iterations</dt><dd>30</dd></div>
              <div><dt>Move iterations</dt><dd>300</dd></div>
              <div><dt>Scramble iterations</dt><dd>500 × 25</dd></div>
              <div><dt>Memory API</dt><dd>{report.heapDeltaBytes === undefined ? 'UNAVAILABLE' : 'AVAILABLE'}</dd></div>
            </dl>
          </Panel>
        </>
      ) : (
        <Panel className="benchmark-empty">
          <Gauge size={34} />
          <h2>No benchmark run in this session</h2>
          <p>Start the suite to record actual timings for the current {formatDimensions(controller.puzzle.dimensions)} puzzle.</p>
          <div className="benchmark-empty__scope">
            <span><Timer size={15} /> Puzzle generation</span>
            <span><Timer size={15} /> 300 validated moves</span>
            <span><Timer size={15} /> Scramble generation</span>
            <span><Timer size={15} /> Independent verification</span>
          </div>
        </Panel>
      )}
    </div>
  );
}
