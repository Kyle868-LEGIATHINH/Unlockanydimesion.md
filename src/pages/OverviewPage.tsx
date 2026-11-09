import {
  Activity,
  ArrowRight,
  Box,
  Braces,
  CheckCircle2,
  Clock3,
  Cuboid,
  Move3d,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import type { PageId } from '../app/navigation';
import type { PuzzleController } from '../app/usePuzzleController';
import { Button, EmptyState, MetricCard, PageHeading, Panel, StatusBadge } from '../components/ui';
import { formatDimensions, formatDuration, formatTimestamp } from '../utils/format';

export function OverviewPage({
  controller,
  onNavigate,
}: {
  controller: PuzzleController;
  onNavigate: (page: PageId) => void;
}) {
  const recent = controller.history.slice(0, 4);
  const solverStats = controller.solution.result?.statistics;

  return (
    <div className="page page--overview">
      <PageHeading
        eyebrow="SYSTEM OVERVIEW"
        title="Universal puzzle engineering, under one state model."
        description="Generate, manipulate, inspect, solve, verify, and animate discrete cubie geometry without coupling puzzle truth to the renderer."
        action={(
          <Button variant="primary" onClick={() => onNavigate('studio')}>
            Open Puzzle Studio <ArrowRight size={16} />
          </Button>
        )}
      />

      <div className="metrics-grid">
        <MetricCard
          label="Current puzzle"
          value={formatDimensions(controller.puzzle.dimensions)}
          detail={`${controller.puzzle.cubies.length} rendered surface cubies`}
          icon={<Cuboid size={18} />}
          accent="blue"
        />
        <MetricCard
          label="Puzzle status"
          value={controller.solved ? 'Solved' : 'Active'}
          detail={controller.validation.valid ? 'All state invariants pass' : 'State validation failed'}
          icon={<ShieldCheck size={18} />}
          accent={controller.validation.valid ? 'green' : 'amber'}
        />
        <MetricCard
          label="Move depth"
          value={controller.moveCount.toLocaleString()}
          detail={`${controller.undoCount} undo · ${controller.redoCount} redo depth`}
          icon={<Move3d size={18} />}
          accent="violet"
        />
        <MetricCard
          label="Latest solve"
          value={solverStats ? formatDuration(solverStats.totalMs) : 'Not run'}
          detail={solverStats
            ? `${solverStats.solutionLength} verified moves`
            : controller.solverDescriptor
              ? `${controller.solverDescriptor.name} ready`
              : 'No solver for current dimensions'}
          icon={<ScanSearch size={18} />}
          accent="cyan"
        />
      </div>

      <div className="overview-grid">
        <Panel className="overview-current" eyebrow="ACTIVE SESSION" title="Puzzle state">
          <div className="puzzle-summary-visual">
            <div className="puzzle-summary-cube">
              <span /><span /><span />
            </div>
            <div className="puzzle-summary-copy">
              <StatusBadge tone={controller.solved ? 'success' : 'info'}>
                {controller.solved ? 'SOLVED STATE' : 'MODIFIED STATE'}
              </StatusBadge>
              <h3>{formatDimensions(controller.puzzle.dimensions)} discrete puzzle</h3>
              <p>
                Revision {controller.puzzle.revision}. Logical positions and orientations use integers;
                the Three.js scene is a projection of this state.
              </p>
              <div className="inline-actions">
                <Button variant="primary" onClick={() => onNavigate('studio')}>
                  Manipulate <Move3d size={15} />
                </Button>
                <Button onClick={() => onNavigate('solver')} disabled={!controller.solverSupported}>
                  Solve <ScanSearch size={15} />
                </Button>
              </div>
            </div>
          </div>
          <dl className="technical-list technical-list--columns">
            <div><dt>State validation</dt><dd>{controller.validation.valid ? 'PASS' : 'FAIL'}</dd></div>
            <div><dt>Render synchronization</dt><dd>{controller.sceneSynchronized ? 'ALIGNED' : 'TRANSITION'}</dd></div>
            <div><dt>Last scramble</dt><dd>{controller.lastScramble || 'None'}</dd></div>
            <div><dt>Playback</dt><dd>{controller.solution.status.toUpperCase()}</dd></div>
          </dl>
        </Panel>

        <Panel className="overview-performance" eyebrow="LIVE TELEMETRY" title="Application performance">
          <div className="telemetry-stack">
            <div className="telemetry-row">
              <span className="telemetry-icon"><Activity size={16} /></span>
              <div><span>Viewport frame rate</span><small>Measured one-second window</small></div>
              <strong>{controller.renderMetrics ? `${controller.renderMetrics.fps.toFixed(1)} FPS` : 'Unavailable'}</strong>
            </div>
            <div className="telemetry-row">
              <span className="telemetry-icon"><Box size={16} /></span>
              <div><span>Draw calls</span><small>Latest rendered frame</small></div>
              <strong>{controller.renderMetrics?.drawCalls ?? 'Unavailable'}</strong>
            </div>
            <div className="telemetry-row">
              <span className="telemetry-icon"><Braces size={16} /></span>
              <div><span>Solver worker</span><small>Execution occurs off main thread</small></div>
              <strong>{controller.solution.status === 'solving' ? 'BUSY' : 'STANDBY'}</strong>
            </div>
          </div>
          <p className="data-disclaimer">
            Values appear only after measurement. System-wide CPU and GPU utilization are not inferred.
          </p>
        </Panel>
      </div>

      <div className="overview-grid overview-grid--lower">
        <Panel eyebrow="CAPABILITY MATRIX" title="Implemented scope">
          <div className="capability-table" role="table" aria-label="Puzzle capability status">
            <div className="capability-table__head" role="row">
              <span>Puzzle</span><span>Generate</span><span>Moves</span><span>Render</span><span>Solve</span>
            </div>
            {[
              ['2×2×2', true, true, true, true],
              ['3×3×3', true, true, true, true],
              ['4×4×4+', true, true, true, false],
              ['Cuboids', true, true, true, false],
            ].map(([label, ...states]) => (
              <div className="capability-table__row" role="row" key={String(label)}>
                <strong>{label}</strong>
                {(states as boolean[]).map((complete, index) => (
                  <span key={index} className={complete ? 'capability--yes' : 'capability--no'}>
                    {complete ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
                    {complete ? 'Ready' : 'Planned'}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <p className="data-disclaimer">
            Cuboid “Moves” means geometry-preserving generic layer moves. It does not imply a cuboid solver.
          </p>
        </Panel>

        <Panel
          eyebrow="LOCAL HISTORY"
          title="Recent sessions"
          action={<button type="button" className="text-link" onClick={() => onNavigate('history')}>View all</button>}
        >
          {recent.length === 0 ? (
            <EmptyState
              title="No sessions recorded"
              detail="Scrambles and verified solves will appear here."
            />
          ) : (
            <div className="session-list session-list--compact">
              {recent.map((record) => (
                <article key={record.id} className="session-row">
                  <span className="session-row__icon"><Box size={16} /></span>
                  <div>
                    <strong>{formatDimensions(record.dimensions)}</strong>
                    <small>{formatTimestamp(record.timestamp)}</small>
                  </div>
                  <div className="session-row__result">
                    {record.verified !== undefined
                      ? <StatusBadge tone={record.verified ? 'success' : 'error'}>{record.verified ? 'VERIFIED' : 'FAILED'}</StatusBadge>
                      : <StatusBadge tone="neutral">SCRAMBLE</StatusBadge>}
                    <small>{record.solutionLength !== undefined ? `${record.solutionLength} moves` : 'No solve'}</small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
