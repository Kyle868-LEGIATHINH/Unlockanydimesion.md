import { Database, Gauge, Monitor, RotateCcw, Settings, ShieldCheck, Trash2 } from 'lucide-react';
import type { PuzzleController } from '../app/usePuzzleController';
import { Button, PageHeading, Panel, StatusBadge } from '../components/ui';

const PALETTE = [
  ['Background', '#080B12'],
  ['Panel', '#111827'],
  ['Elevated', '#172033'],
  ['Primary', '#4F8CFF'],
  ['Cyan', '#35D6E8'],
  ['Violet', '#8B6CFF'],
  ['Success', '#35D399'],
  ['Warning', '#F5B942'],
  ['Error', '#FF5D73'],
];

export function SettingsPage({ controller }: { controller: PuzzleController }) {
  const clearHistory = () => {
    if (window.confirm('Clear all locally stored NEXUS session history?')) controller.clearHistory();
  };

  return (
    <div className="page page--settings">
      <PageHeading
        eyebrow="SETTINGS"
        title="Runtime and workspace preferences."
        description="Only settings wired to active application behavior are exposed. Values persist locally where browser storage is available."
      />

      <div className="settings-layout">
        <div className="settings-layout__main">
          <Panel eyebrow="ANIMATION ENGINE" title="Layer motion">
            <div className="setting-row setting-row--slider">
              <span className="setting-row__icon"><Gauge size={18} /></span>
              <div>
                <strong>Move duration</strong>
                <p>Pivot animation time for one layer move. Logical state still snaps exactly.</p>
              </div>
              <input
                type="range"
                min={0}
                max={1200}
                step={20}
                value={controller.animationDurationMs}
                onChange={(event) => controller.setAnimationDurationMs(Number(event.target.value))}
              />
              <code>{controller.animationDurationMs} ms</code>
            </div>
            <div className="settings-actions">
              <Button onClick={() => controller.setAnimationDurationMs(0)}>Reduce motion</Button>
              <Button onClick={() => controller.setAnimationDurationMs(320)}>Restore default</Button>
            </div>
          </Panel>

          <Panel eyebrow="RENDERER" title="WebGL policy">
            <div className="setting-row">
              <span className="setting-row__icon"><Monitor size={18} /></span>
              <div>
                <strong>Adaptive display density</strong>
                <p>Pixel ratio is capped at 2× to limit GPU cost on high-density macOS displays.</p>
              </div>
              <StatusBadge tone="info">ENFORCED</StatusBadge>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><ShieldCheck size={18} /></span>
              <div>
                <strong>Exact snap validation</strong>
                <p>Rendered transforms are replaced from integer state after every completed pivot animation.</p>
              </div>
              <StatusBadge tone="success">ENABLED</StatusBadge>
            </div>
          </Panel>

          <Panel eyebrow="LOCAL DATA" title="Workspace storage">
            <div className="setting-row">
              <span className="setting-row__icon"><Database size={18} /></span>
              <div>
                <strong>Session history</strong>
                <p>{controller.history.length} local record{controller.history.length === 1 ? '' : 's'}. The application sends no history to a server.</p>
              </div>
              <Button variant="danger" onClick={clearHistory} disabled={controller.history.length === 0}>
                <Trash2 size={15} /> Clear
              </Button>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><RotateCcw size={18} /></span>
              <div>
                <strong>Current puzzle session</strong>
                <p>Reset state, move stacks, scramble text, and active solution for the current dimensions.</p>
              </div>
              <Button onClick={controller.resetPuzzle}>Reset session</Button>
            </div>
          </Panel>
        </div>

        <aside className="settings-layout__aside">
          <Panel eyebrow="DESIGN SYSTEM" title="NEXUS palette">
            <div className="palette-list">
              {PALETTE.map(([name, color]) => (
                <div key={name}>
                  <span style={{ backgroundColor: color }} />
                  <strong>{name}</strong>
                  <code>{color}</code>
                </div>
              ))}
            </div>
          </Panel>

          <Panel eyebrow="ACTIVE LIMITS" title="Capability boundaries">
            <dl className="technical-list">
              <div><dt>Dimension range</dt><dd>1…32 / AXIS</dd></div>
              <div><dt>Verified solvers</dt><dd>2×2×2 · 3×3×3</dd></div>
              <div><dt>Solver effort</dt><dd>FULL</dd></div>
              <div><dt>Renderer</dt><dd>WEBGL</dd></div>
              <div><dt>Desktop shell</dt><dd>NOT STARTED</dd></div>
              <div><dt>WASM compute</dt><dd>NOT REQUIRED</dd></div>
            </dl>
          </Panel>

          <Panel eyebrow="BUILD" title="Application identity">
            <div className="build-card">
              <span><Settings size={20} /></span>
              <div><strong>NEXUS 0.1.0</strong><small>Engineering preview · web target</small></div>
            </div>
            <p className="data-disclaimer">Tauri packaging is a later milestone and is not represented as complete.</p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
