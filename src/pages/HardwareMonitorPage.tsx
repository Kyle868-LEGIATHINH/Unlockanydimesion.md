import {
  Activity,
  Box,
  Cpu,
  Gauge,
  MemoryStick,
  Microchip,
  MonitorUp,
  Workflow,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { PuzzleController } from '../app/usePuzzleController';
import { PageHeading, Panel, StatusBadge } from '../components/ui';
import { getHardwareSnapshot } from '../hardware/getHardwareSnapshot';
import type { HardwareMetric } from '../hardware/getHardwareSnapshot';

function metricIcon(name: string): ReactNode {
  if (name.includes('processor') || name.includes('CPU')) return <Cpu size={18} />;
  if (name.includes('memory') || name.includes('heap')) return <MemoryStick size={18} />;
  if (name.includes('Graphics') || name.includes('GPU')) return <Microchip size={18} />;
  if (name.includes('frame')) return <Gauge size={18} />;
  return <MonitorUp size={18} />;
}

function confidenceTone(metric: HardwareMetric): 'success' | 'info' | 'warning' | 'neutral' {
  if (metric.confidence === 'Measured') return 'success';
  if (metric.confidence === 'Reported') return 'info';
  if (metric.confidence === 'Estimated') return 'warning';
  return 'neutral';
}

export function HardwareMonitorPage({ controller }: { controller: PuzzleController }) {
  const metrics = getHardwareSnapshot(controller.renderMetrics);

  return (
    <div className="page page--hardware">
      <PageHeading
        eyebrow="HARDWARE MONITOR"
        title="Telemetry without invented precision."
        description="NEXUS reports browser measurements and platform hints with explicit provenance. Metrics the web platform cannot expose remain unavailable."
      />

      <div className="hardware-summary">
        <Panel eyebrow="RUNTIME" title="Main thread">
          <div className="hardware-hero">
            <span><Activity size={22} /></span>
            <div><strong>Responsive</strong><small>UI event loop active</small></div>
            <StatusBadge tone="success">MEASURED</StatusBadge>
          </div>
        </Panel>
        <Panel eyebrow="COMPUTE" title="Solver worker">
          <div className="hardware-hero">
            <span><Workflow size={22} /></span>
            <div>
              <strong>{controller.solution.status === 'solving' ? 'Executing' : 'Standby'}</strong>
              <small>Dedicated Web Worker</small>
            </div>
            <StatusBadge tone={controller.solution.status === 'solving' ? 'warning' : 'info'}>
              {controller.solution.status === 'solving' ? 'BUSY' : 'READY'}
            </StatusBadge>
          </div>
        </Panel>
        <Panel eyebrow="SCENE" title="Puzzle workload">
          <div className="hardware-hero">
            <span><Box size={22} /></span>
            <div><strong>{controller.puzzle.cubies.length} cubies</strong><small>Independent scene groups</small></div>
            <StatusBadge tone="info">REPORTED</StatusBadge>
          </div>
        </Panel>
      </div>

      <Panel eyebrow="CAPABILITY-AWARE TELEMETRY" title="Available metrics">
        <div className="hardware-grid">
          {metrics.map((metric) => (
            <article className="hardware-card" key={metric.name}>
              <span className="hardware-card__icon">{metricIcon(metric.name)}</span>
              <div className="hardware-card__heading">
                <span>{metric.name}</span>
                <StatusBadge tone={confidenceTone(metric)}>{metric.confidence.toUpperCase()}</StatusBadge>
              </div>
              <strong>{metric.value}</strong>
              <p>{metric.detail}</p>
            </article>
          ))}
        </div>
      </Panel>

      <div className="hardware-lower">
        <Panel eyebrow="RENDER PIPELINE" title="Latest WebGL sample">
          {controller.renderMetrics ? (
            <dl className="technical-list">
              <div><dt>Frame rate</dt><dd>{controller.renderMetrics.fps.toFixed(1)} FPS</dd></div>
              <div><dt>Draw calls</dt><dd>{controller.renderMetrics.drawCalls}</dd></div>
              <div><dt>Triangles</dt><dd>{controller.renderMetrics.triangles.toLocaleString()}</dd></div>
              <div><dt>Cubie objects</dt><dd>{controller.renderMetrics.renderedCubies}</dd></div>
              <div><dt>State synchronization</dt><dd>{controller.renderMetrics.stateSynchronized ? 'PASS' : 'TRANSITION'}</dd></div>
              <div><dt>Sample time</dt><dd>{new Date(controller.renderMetrics.measuredAt).toLocaleTimeString()}</dd></div>
            </dl>
          ) : (
            <p className="panel-placeholder">No WebGL sample yet. Open a 3D viewport to collect one.</p>
          )}
        </Panel>

        <Panel eyebrow="MEASUREMENT POLICY" title="How to read this page">
          <div className="measurement-policy">
            <div><StatusBadge tone="success">MEASURED</StatusBadge><p>Observed directly inside this application at runtime.</p></div>
            <div><StatusBadge tone="info">REPORTED</StatusBadge><p>A browser or API-provided value, not an active utilization measurement.</p></div>
            <div><StatusBadge tone="warning">ESTIMATED</StatusBadge><p>Intentionally coarsened or approximate platform information.</p></div>
            <div><StatusBadge tone="neutral">UNAVAILABLE</StatusBadge><p>Not exposed reliably by the current browser environment.</p></div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
