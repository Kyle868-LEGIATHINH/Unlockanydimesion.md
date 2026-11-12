import {
  Box,
  CheckCircle2,
  Clipboard,
  Grid3X3,
  Layers3,
  Redo2,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Undo2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PuzzleController } from '../app/usePuzzleController';
import { PuzzleViewportPanel } from '../components/PuzzleViewportPanel';
import { Button, PageHeading, Panel, StatusBadge } from '../components/ui';
import { puzzleStateKey } from '../puzzle/core/state';
import type { Axis, PuzzleDimensions, QuarterTurns } from '../puzzle/core/types';
import { supportsQuarterTurn } from '../puzzle/moves/moveEngine';
import { parseAlgorithm } from '../puzzle/moves/notation';
import { formatDimensions } from '../utils/format';

const FACE_TURNS = ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'B', "B'", 'B2'];

export function PuzzleStudioPage({ controller }: { controller: PuzzleController }) {
  const [dimensions, setDimensions] = useState<PuzzleDimensions>(controller.puzzle.dimensions);
  const [axis, setAxis] = useState<Axis>('x');
  const [layers, setLayers] = useState('2');
  const [error, setError] = useState('');
  const [customScramble, setCustomScramble] = useState('');
  const [customResult, setCustomResult] = useState<{
    tone: 'success' | 'error' | 'info';
    message: string;
    normalized?: string;
    moveCount?: number;
  }>();

  useEffect(() => {
    setDimensions(controller.puzzle.dimensions);
    setLayers(String(Math.max(0, controller.puzzle.dimensions[axis] - 1)));
  }, [axis, controller.puzzle.dimensions]);

  useEffect(() => {
    setCustomResult(undefined);
  }, [controller.puzzle.dimensions]);

  const stateKey = useMemo(() => puzzleStateKey(controller.puzzle), [controller.puzzle]);
  const stickerCount = useMemo(
    () => controller.puzzle.cubies.reduce((count, cubie) => count + cubie.stickers.length, 0),
    [controller.puzzle],
  );
  const quarterTurnAllowed = supportsQuarterTurn(controller.puzzle.dimensions, axis);

  const create = () => {
    try {
      controller.createPuzzle(dimensions);
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const rotate = (quarterTurns: QuarterTurns) => {
    try {
      const selectedLayers = layers.split(',').map((value) => Number(value.trim()));
      controller.executeMove({ axis, layers: selectedLayers, quarterTurns }, 'manual');
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const executeFaceTurn = (notation: string) => {
    try {
      const [move] = parseAlgorithm(notation, controller.puzzle.dimensions);
      controller.executeMove(move, 'manual');
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const validateCustom = () => {
    try {
      const validated = controller.validateCustomScramble(customScramble);
      setCustomResult({
        tone: validated.moves.length > 0 ? 'success' : 'info',
        message: validated.moves.length > 0
          ? `Valid for ${formatDimensions(controller.puzzle.dimensions)}. State was not modified.`
          : 'The input is empty. Add at least one move before applying.',
        normalized: validated.normalized,
        moveCount: validated.moves.length,
      });
    } catch (caught) {
      setCustomResult({
        tone: 'error',
        message: caught instanceof Error ? caught.message : String(caught),
      });
    }
  };

  const applyCustom = () => {
    try {
      const validated = controller.applyCustomScramble(customScramble);
      setCustomResult({
        tone: 'success',
        message: 'Scramble applied through the NEXUS Move Engine and recorded in history.',
        normalized: validated.normalized,
        moveCount: validated.moves.length,
      });
    } catch (caught) {
      setCustomResult({
        tone: 'error',
        message: caught instanceof Error ? caught.message : String(caught),
      });
    }
  };

  const copyCustom = async () => {
    const value = customResult?.normalized || customScramble;
    try {
      await navigator.clipboard.writeText(value);
      setCustomResult((current) => ({
        tone: 'info',
        message: 'Scramble copied to the clipboard.',
        normalized: current?.normalized,
        moveCount: current?.moveCount,
      }));
    } catch {
      setCustomResult((current) => ({
        tone: 'error',
        message: 'Clipboard access is unavailable in this browser context.',
        normalized: current?.normalized,
        moveCount: current?.moveCount,
      }));
    }
  };

  return (
    <div className="page page--studio">
      <PageHeading
        eyebrow="PUZZLE STUDIO"
        title="Construct and manipulate discrete geometry."
        description="Every visible piece is an independent cubie with an integer coordinate, signed orientation matrix, and local stickers."
      />

      <div className="studio-layout">
        <div className="studio-layout__main">
          <PuzzleViewportPanel controller={controller} />
          <div className="studio-actionbar">
            <Button variant="primary" onClick={() => controller.scramblePuzzle(25)} disabled={controller.isAnimating}>
              <Shuffle size={16} /> Scramble 25
            </Button>
            <Button onClick={controller.resetPuzzle} disabled={controller.isAnimating}>
              <RotateCcw size={16} /> Reset
            </Button>
            <span className="actionbar-divider" />
            <Button onClick={controller.undo} disabled={!controller.undoCount || controller.isAnimating}>
              <Undo2 size={16} /> Undo
            </Button>
            <Button onClick={controller.redo} disabled={!controller.redoCount || controller.isAnimating}>
              <Redo2 size={16} /> Redo
            </Button>
            <div className="studio-actionbar__status">
              <span>{controller.moveCount} move{controller.moveCount === 1 ? '' : 's'}</span>
              <StatusBadge tone={controller.solved ? 'success' : 'info'}>
                {controller.solved ? 'SOLVED' : 'MODIFIED'}
              </StatusBadge>
            </div>
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
        </div>

        <aside className="studio-inspector">
          <Panel eyebrow="PUZZLE GENERATOR" title="Dimensions">
            <div className="dimension-inputs">
              {(['x', 'y', 'z'] as const).map((dimensionAxis) => (
                <label key={dimensionAxis}>
                  <span>{dimensionAxis.toUpperCase()}</span>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={dimensions[dimensionAxis]}
                    onChange={(event) => setDimensions((current) => ({
                      ...current,
                      [dimensionAxis]: Number(event.target.value),
                    }))}
                  />
                </label>
              ))}
            </div>
            <Button variant="primary" className="button--full" onClick={create} disabled={controller.isAnimating}>
              <Box size={16} /> Create {formatDimensions(dimensions)}
            </Button>
            <p className="field-hint">1–32 per axis. Rendering support does not imply solver support.</p>
          </Panel>

          <Panel eyebrow="MOVE ENGINE" title="Layer rotation">
            <div className="segmented-control" aria-label="Rotation axis">
              {(['x', 'y', 'z'] as Axis[]).map((value) => (
                <button
                  type="button"
                  key={value}
                  className={axis === value ? 'active' : ''}
                  onClick={() => setAxis(value)}
                >
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
            <label className="field">
              <span>Layer indices</span>
              <input
                value={layers}
                onChange={(event) => setLayers(event.target.value)}
                placeholder="0 or 0,1"
              />
              <small>Range 0…{controller.puzzle.dimensions[axis] - 1}; comma-separate multiple layers.</small>
            </label>
            <div className="rotation-buttons">
              <button type="button" onClick={() => rotate(-1)} disabled={!quarterTurnAllowed || controller.isAnimating}>−90°</button>
              <button type="button" onClick={() => rotate(2)} disabled={controller.isAnimating}>180°</button>
              <button type="button" onClick={() => rotate(1)} disabled={!quarterTurnAllowed || controller.isAnimating}>+90°</button>
            </div>
            <div className="legality-note">
              <Layers3 size={15} />
              <span>
                {quarterTurnAllowed
                  ? `${axis.toUpperCase()} has a square perpendicular cross-section; quarter-turns are legal.`
                  : `${axis.toUpperCase()} has a rectangular cross-section; only a 180° turn preserves shape.`}
              </span>
            </div>
          </Panel>

          <Panel eyebrow="SINGMASTER" title="Face turns">
            <div className="move-pad">
              {FACE_TURNS.map((move) => (
                <button
                  type="button"
                  key={move}
                  onClick={() => executeFaceTurn(move)}
                  disabled={controller.isAnimating}
                >
                  {move}
                </button>
              ))}
            </div>
          </Panel>

          <Panel eyebrow="SCRAMBLE INPUT" title="Custom Scramble">
            <label className="custom-scramble-editor">
              <span>Paste a complete move sequence</span>
              <textarea
                value={customScramble}
                onChange={(event) => {
                  setCustomScramble(event.target.value);
                  setCustomResult(undefined);
                }}
                placeholder={controller.puzzle.dimensions.x >= 4
                  ? "Rw U2 Fw' R2 Uw B' X[1]2"
                  : "R U R' U' F2 Rw x'"}
                spellCheck={false}
                rows={4}
                aria-label="Custom scramble notation"
              />
            </label>
            <p className="field-hint">
              Supports face turns, Rw-style wide turns, x/y/z rotations, odd-cube M/E/S slices, and explicit X[1] layers. Every token is checked before state changes.
            </p>
            <div className="custom-scramble-actions">
              <Button
                variant="primary"
                onClick={applyCustom}
                disabled={!customScramble.trim() || controller.isAnimating}
              >
                <Shuffle size={15} /> Apply Scramble
              </Button>
              <Button onClick={validateCustom} disabled={!customScramble.trim()}>
                <CheckCircle2 size={15} /> Validate
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setCustomScramble('');
                  setCustomResult(undefined);
                }}
                disabled={!customScramble}
              >
                <X size={15} /> Clear
              </Button>
              <Button variant="ghost" onClick={copyCustom} disabled={!customScramble.trim()}>
                <Clipboard size={15} /> Copy
              </Button>
            </div>
            {customResult && (
              <div className={`custom-scramble-result custom-scramble-result--${customResult.tone}`} role="status">
                <strong>{customResult.message}</strong>
                {customResult.moveCount !== undefined && (
                  <span>{customResult.moveCount} move{customResult.moveCount === 1 ? '' : 's'}</span>
                )}
                {customResult.normalized && (
                  <code>{customResult.normalized}</code>
                )}
              </div>
            )}
            <div className="custom-scramble-capability">
              <span>SCRAMBLE</span><strong>ACCEPTED AFTER VALIDATION</strong>
              <span>SOLVER</span><strong>{controller.solverSupported ? 'SUPPORTED FOR RESULTING PROFILE' : 'NOT CURRENTLY SUPPORTED'}</strong>
            </div>
          </Panel>

          <Panel eyebrow="STATE INSPECTOR" title="Logical state">
            <dl className="technical-list">
              <div><dt>Dimensions</dt><dd>{formatDimensions(controller.puzzle.dimensions)}</dd></div>
              <div><dt>Profile</dt><dd>{controller.profile.family.toUpperCase()}</dd></div>
              <div><dt>Surface cubies</dt><dd>{controller.puzzle.cubies.length}</dd></div>
              <div><dt>Stickers</dt><dd>{stickerCount}</dd></div>
              <div><dt>Revision</dt><dd>{controller.puzzle.revision}</dd></div>
              <div><dt>Solver</dt><dd>{controller.profile.solver.availability.toUpperCase()}</dd></div>
              <div>
                <dt>Invariants</dt>
                <dd className={controller.validation.valid ? 'value-success' : 'value-error'}>
                  <CheckCircle2 size={13} /> {controller.validation.valid ? 'VALID' : 'FAILED'}
                </dd>
              </div>
            </dl>
            <div className="state-hash">
              <span><Grid3X3 size={14} /> Canonical state key</span>
              <code data-state-key={stateKey} title={stateKey}>
                {stateKey.slice(0, 92)}{stateKey.length > 92 ? '…' : ''}
              </code>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
