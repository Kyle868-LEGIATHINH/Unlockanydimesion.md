import {
  Braces,
  CheckCircle2,
  Code2,
  Copy,
  Play,
  Shuffle,
  TerminalSquare,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PuzzleController } from '../app/usePuzzleController';
import { Button, PageHeading, Panel, StatusBadge } from '../components/ui';
import { formatAlgorithm, parseAlgorithm } from '../puzzle/moves/notation';
import { generateScramble } from '../puzzle/scramble/generateScramble';
import { formatDuration } from '../utils/format';

export function AlgorithmLabPage({ controller }: { controller: PuzzleController }) {
  const [algorithm, setAlgorithm] = useState("R U R' U' R' F R2 U' R' U' R U R' F'");
  const [message, setMessage] = useState('');

  const parsed = useMemo(() => {
    try {
      return { moves: parseAlgorithm(algorithm, controller.puzzle.dimensions), error: '' };
    } catch (error) {
      return { moves: [], error: error instanceof Error ? error.message : String(error) };
    }
  }, [algorithm, controller.puzzle.dimensions]);

  const execute = () => {
    try {
      controller.executeAlgorithm(algorithm);
      setMessage(`Executed ${parsed.moves.length} legal move${parsed.moves.length === 1 ? '' : 's'}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const generate = () => {
    const moves = generateScramble(controller.puzzle.dimensions, { length: 25 });
    setAlgorithm(formatAlgorithm(moves, controller.puzzle.dimensions));
    setMessage('Generated a legal 25-move sequence. It has not been executed.');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(algorithm);
      setMessage('Algorithm copied to the clipboard.');
    } catch {
      setMessage('Clipboard access is unavailable in this browser context.');
    }
  };

  return (
    <div className="page page--algorithm">
      <PageHeading
        eyebrow="ALGORITHM LAB"
        title="Inspect and execute move programs."
        description="The editor compiles standard face notation and explicit generic layers into the same validated move objects used by the renderer and verifier."
      />

      <div className="algorithm-layout">
        <div className="algorithm-layout__editor">
          <Panel
            eyebrow="MOVE PROGRAM"
            title="Algorithm editor"
            action={(
              <StatusBadge tone={parsed.error ? 'error' : 'success'}>
                {parsed.error ? 'INVALID' : `${parsed.moves.length} MOVES`}
              </StatusBadge>
            )}
          >
            <div className="code-editor">
              <div className="code-editor__bar">
                <span><TerminalSquare size={14} /> algorithm.nxs</span>
                <button type="button" onClick={copy} aria-label="Copy algorithm"><Copy size={14} /></button>
              </div>
              <div className="code-editor__body">
                <span className="code-editor__line">1</span>
                <textarea
                  value={algorithm}
                  onChange={(event) => setAlgorithm(event.target.value)}
                  spellCheck={false}
                  aria-label="Move algorithm"
                />
              </div>
            </div>
            {parsed.error && <div className="inline-error" role="alert">{parsed.error}</div>}
            {message && <div className={message.includes('unavailable') || message.includes('Unsupported') ? 'inline-error' : 'inline-message'}>{message}</div>}
            <div className="inline-actions">
              <Button variant="primary" onClick={execute} disabled={Boolean(parsed.error) || parsed.moves.length === 0 || controller.isAnimating}>
                <Play size={16} /> Execute sequence
              </Button>
              <Button onClick={generate} disabled={controller.isAnimating}>
                <Shuffle size={16} /> Generate scramble
              </Button>
            </div>
          </Panel>

          <Panel eyebrow="COMPILER OUTPUT" title="Parsed move stream">
            {parsed.moves.length ? (
              <div className="token-stream">
                {formatAlgorithm(parsed.moves, controller.puzzle.dimensions).split(' ').map((token, index) => (
                  <span key={`${token}-${index}`}><small>{String(index + 1).padStart(2, '0')}</small>{token}</span>
                ))}
              </div>
            ) : (
              <p className="panel-placeholder">No valid moves to display.</p>
            )}
          </Panel>

          <Panel eyebrow="EXECUTION LOG" title="Recent move events">
            {controller.moveLog.length ? (
              <div className="move-log">
                {[...controller.moveLog].reverse().slice(0, 14).map((entry) => (
                  <div key={entry.id}>
                    <code>{entry.notation}</code>
                    <span>{entry.source}</span>
                    <small>{new Date(entry.timestamp).toLocaleTimeString()}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="panel-placeholder">No moves have been executed in this session.</p>
            )}
          </Panel>
        </div>

        <aside className="algorithm-layout__inspector">
          <Panel eyebrow="NOTATION" title="Accepted grammar">
            <div className="notation-reference">
              <div><code>R U F</code><span>Clockwise face turns</span></div>
              <div><code>R' U'</code><span>Counter-clockwise</span></div>
              <div><code>R2 U2</code><span>Half turns</span></div>
              <div><code>X[1]</code><span>Explicit layer</span></div>
              <div><code>Y[0,1]'</code><span>Multiple layers</span></div>
            </div>
            <p className="data-disclaimer">Wide-turn shorthand, rotations, commutators, and parentheses are not yet implemented and are rejected rather than guessed.</p>
          </Panel>

          <Panel eyebrow="STATE CHECK" title="Execution safeguards">
            <div className="safeguard-list">
              <div><CheckCircle2 size={16} /><span>Layer bounds checked</span></div>
              <div><CheckCircle2 size={16} /><span>Cuboid shape legality checked</span></div>
              <div><CheckCircle2 size={16} /><span>Integer snapping enforced</span></div>
              <div><CheckCircle2 size={16} /><span>Orientation determinant checked</span></div>
              <div><CheckCircle2 size={16} /><span>Sticker boundary checked</span></div>
            </div>
          </Panel>

          <Panel eyebrow="SOLVER DEBUG" title="Latest search">
            {controller.solution.result ? (
              <dl className="technical-list">
                <div><dt>Method</dt><dd>{controller.solverDescriptor?.name.toUpperCase() ?? 'SOLVER'}</dd></div>
                <div><dt>Effort</dt><dd>{controller.solution.result.statistics.effort.toUpperCase()}</dd></div>
                <div><dt>Preparation</dt><dd>{formatDuration(controller.solution.result.statistics.preparationMs)}</dd></div>
                <div><dt>Search</dt><dd>{formatDuration(controller.solution.result.statistics.searchMs)}</dd></div>
                <div><dt>Verification</dt><dd>{formatDuration(controller.solution.result.statistics.verificationMs)}</dd></div>
                <div><dt>Output</dt><dd>{controller.solution.result.moves.length} MOVES</dd></div>
              </dl>
            ) : (
              <div className="debug-placeholder">
                <Braces size={24} />
                <p>No solver run is available. Search statistics are never synthesized.</p>
              </div>
            )}
          </Panel>

          <Panel eyebrow="ARCHITECTURE" title="Execution path">
            <ol className="pipeline-list">
              <li><span>01</span><div><strong>Parse</strong><small>Notation → typed moves</small></div></li>
              <li><span>02</span><div><strong>Validate</strong><small>Bounds + geometry rules</small></div></li>
              <li><span>03</span><div><strong>Transform</strong><small>Integer position + orientation</small></div></li>
              <li><span>04</span><div><strong>Animate</strong><small>Temporary Three.js pivot</small></div></li>
            </ol>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
