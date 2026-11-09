import { Box, CheckCircle2, Clock3, History, ShieldCheck, Trash2 } from 'lucide-react';
import type { PuzzleController } from '../app/usePuzzleController';
import { Button, EmptyState, PageHeading, Panel, StatusBadge } from '../components/ui';
import { formatDimensions, formatDuration, formatTimestamp } from '../utils/format';

export function HistoryPage({ controller }: { controller: PuzzleController }) {
  const clear = () => {
    if (window.confirm('Clear all locally stored NEXUS session history?')) controller.clearHistory();
  };

  return (
    <div className="page page--history">
      <PageHeading
        eyebrow="HISTORY"
        title="Local puzzle sessions."
        description="Scrambles and solver outcomes are stored locally in this browser. No fabricated sessions or cloud synchronization are shown."
        action={controller.history.length > 0 ? (
          <Button variant="danger" onClick={clear}><Trash2 size={15} /> Clear history</Button>
        ) : undefined}
      />

      <div className="history-summary">
        <div><History size={17} /><span>Recorded sessions</span><strong>{controller.history.length}</strong></div>
        <div><ShieldCheck size={17} /><span>Verified solves</span><strong>{controller.history.filter((record) => record.verified).length}</strong></div>
        <div><Clock3 size={17} /><span>Storage</span><strong>LOCAL</strong></div>
      </div>

      <Panel eyebrow="SESSION ARCHIVE" title="Most recent first">
        {controller.history.length === 0 ? (
          <EmptyState
            title="History is empty"
            detail="Run a scramble or complete a verified 3×3 solve to create a local record."
          />
        ) : (
          <div className="history-table">
            <div className="history-table__head">
              <span>Session</span><span>Scramble</span><span>Solution</span><span>Result</span>
            </div>
            {controller.history.map((record) => (
              <article className="history-table__row" key={record.id}>
                <div className="history-session">
                  <span><Box size={17} /></span>
                  <div><strong>{formatDimensions(record.dimensions)}</strong><small>{formatTimestamp(record.timestamp)}</small></div>
                </div>
                <code title={record.scramble}>{record.scramble || '—'}</code>
                <div className="history-solution">
                  <code title={record.solution}>{record.solution || '—'}</code>
                  {record.solveTimeMs !== undefined && <small>{formatDuration(record.solveTimeMs)}</small>}
                </div>
                <div className="history-result">
                  {record.verified === true ? (
                    <StatusBadge tone="success"><CheckCircle2 size={12} /> VERIFIED</StatusBadge>
                  ) : record.verified === false ? (
                    <StatusBadge tone="error">REJECTED</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">SCRAMBLE</StatusBadge>
                  )}
                  <small>{record.solutionLength !== undefined ? `${record.solutionLength} moves` : 'No solver run'}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
