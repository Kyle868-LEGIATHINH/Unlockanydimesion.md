import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Square,
  Timer,
} from 'lucide-react';
import { useMemo } from 'react';
import type { PuzzleController } from '../app/usePuzzleController';
import { PuzzleViewportPanel } from '../components/PuzzleViewportPanel';
import { Button, PageHeading, Panel, StatusBadge } from '../components/ui';
import { formatMove } from '../puzzle/moves/notation';
import { analyzeFourByFour } from '../puzzle/solver/four-by-four/fourByFourState';
import { extractFourByFourCoordinates } from '../puzzle/solver/four-by-four/fourByFourCoordinates';
import { isUdCenterPairGrouped } from '../puzzle/solver/four-by-four/centerPairPhase';
import { areUdCentersSeparated } from '../puzzle/solver/four-by-four/centerSeparationPhase';
import { isFbCenterPairGrouped } from '../puzzle/solver/four-by-four/sideCenterPairPhase';
import {
  classifyReducedParity,
} from '../puzzle/solver/four-by-four/reducedParity';
import type { ReducedParityKind } from '../puzzle/solver/four-by-four/reducedParity';
import { formatDuration } from '../utils/format';

function formatParityKind(kind: ReducedParityKind): string {
  if (kind === 'parity-free') return 'PARITY-FREE';
  if (kind === 'oll-and-pll') return 'OLL + PLL';
  return `${kind.toUpperCase()} PARITY`;
}

export function SolverPage({ controller }: { controller: PuzzleController }) {
  const result = controller.solution.result;
  const moves = result?.moves ?? [];
  const status = controller.solution.status;
  const isTwoByTwo = controller.puzzle.dimensions.x === 2
    && controller.puzzle.dimensions.y === 2
    && controller.puzzle.dimensions.z === 2;
  const isThreeByThree = controller.puzzle.dimensions.x === 3
    && controller.puzzle.dimensions.y === 3
    && controller.puzzle.dimensions.z === 3;
  const fourByFour = useMemo(
    () => controller.puzzle.dimensions.x === 4
      && controller.puzzle.dimensions.y === 4
      && controller.puzzle.dimensions.z === 4
      ? analyzeFourByFour(controller.puzzle)
      : undefined,
    [controller.puzzle],
  );
  const fourByFourCoordinates = useMemo(
    () => fourByFour?.valid
      ? extractFourByFourCoordinates(controller.puzzle)
      : undefined,
    [controller.puzzle, fourByFour],
  );
  const reducedParity = useMemo(
    () => fourByFour?.reductionReady && fourByFourCoordinates
      ? classifyReducedParity(fourByFourCoordinates)
      : undefined,
    [fourByFour, fourByFourCoordinates],
  );
  const fullFourByFourSupported = Boolean(
    fourByFour && controller.solverDescriptor?.id === 'verified-reduction-4x4',
  );
  const udCenterPairGrouped = useMemo(
    () => fourByFourCoordinates
      ? isUdCenterPairGrouped(fourByFourCoordinates)
      : false,
    [fourByFourCoordinates],
  );
  const udCentersSeparated = useMemo(
    () => fourByFourCoordinates && udCenterPairGrouped
      ? areUdCentersSeparated(fourByFourCoordinates)
      : false,
    [fourByFourCoordinates, udCenterPairGrouped],
  );
  const fbCenterPairGrouped = useMemo(
    () => fourByFourCoordinates && udCentersSeparated
      ? isFbCenterPairGrouped(fourByFourCoordinates)
      : false,
    [fourByFourCoordinates, udCentersSeparated],
  );
  const progress = moves.length === 0
    ? 0
    : controller.solution.currentIndex / moves.length * 100;

  return (
    <div className="page page--solver">
      <PageHeading
        eyebrow="3D SOLVER"
        title="Solve, reject bad output, then animate."
        description="Dimension-specific search runs in a dedicated worker. NEXUS replays every returned move through its separate state engine before enabling playback."
        action={(
          <Button
            variant="primary"
            onClick={controller.solveCurrent}
            disabled={!controller.solverSupported || status === 'solving' || controller.isAnimating}
          >
            {status === 'solving' ? <RefreshCw className="spin" size={16} /> : <ScanSearch size={16} />}
            {status === 'solving' ? 'Solving…' : 'Solve current state'}
          </Button>
        )}
      />

      {!controller.solverSupported && (
        <div className="support-warning">
          <AlertTriangle size={18} />
          <div>
            <strong>
              {reducedParity && !reducedParity.parityFree
                ? `${formatParityKind(reducedParity.kind)} correction required`
                : 'No verified solver for this dimension'}
            </strong>
            <span>
              {reducedParity && !reducedParity.parityFree
                ? 'The paired 4×4 state was classified before the 3×3 finisher. Run the verified parity-correction stage below.'
                : 'NEXUS currently has verified complete solvers for 2×2×2, 3×3×3, and 4×4×4. Rendering and legal moves remain available for broader dimensions.'}
            </span>
          </div>
        </div>
      )}

      <div className="solver-layout">
        <div className="solver-layout__viewport">
          <PuzzleViewportPanel controller={controller} compact />

          <Panel className="playback-panel" eyebrow="PLAYBACK" title="Solution transport">
            <div className="playback-progress">
              <div className="playback-progress__labels">
                <span>Move {Math.min(controller.solution.currentIndex, moves.length)} / {moves.length}</span>
                <strong>{status.toUpperCase()}</strong>
              </div>
              <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
            </div>
            <div className="transport-controls">
              <button type="button" onClick={controller.restartSolution} disabled={!result || controller.isAnimating} aria-label="Restart solution">
                <RefreshCw size={17} />
              </button>
              <button type="button" onClick={controller.previousSolutionMove} disabled={!result || controller.solution.currentIndex === 0 || controller.isAnimating} aria-label="Previous move">
                <SkipBack size={18} />
              </button>
              {status === 'playing' ? (
                <button type="button" className="transport-controls__primary" onClick={controller.pauseSolution} aria-label="Pause playback">
                  <Pause size={20} />
                </button>
              ) : (
                <button type="button" className="transport-controls__primary" onClick={controller.playSolution} disabled={!result || status === 'completed'} aria-label="Play solution">
                  <Play size={20} />
                </button>
              )}
              <button type="button" onClick={controller.nextSolutionMove} disabled={!result || controller.solution.currentIndex >= moves.length || controller.isAnimating} aria-label="Next move">
                <SkipForward size={18} />
              </button>
              <button type="button" onClick={controller.stopSolution} disabled={!result} aria-label="Stop playback">
                <Square size={16} />
              </button>
              <label className="speed-control">
                <span>MOVE TIME</span>
                <input
                  type="range"
                  min={80}
                  max={1200}
                  step={20}
                  value={controller.animationDurationMs}
                  onChange={(event) => controller.setAnimationDurationMs(Number(event.target.value))}
                />
                <code>{controller.animationDurationMs} ms</code>
              </label>
            </div>
          </Panel>
        </div>

        <aside className="solver-layout__inspector">
          <Panel eyebrow="SOLVER CONFIGURATION" title={controller.solverDescriptor?.name ?? 'Unsupported configuration'}>
            <dl className="technical-list">
              <div><dt>Implementation</dt><dd>{controller.solverDescriptor?.method ?? 'UNAVAILABLE'}</dd></div>
              <div><dt>Execution</dt><dd>WEB WORKER</dd></div>
              <div><dt>Effort</dt><dd>{isTwoByTwo ? 'EXACT' : isThreeByThree ? 'FULL' : fullFourByFourSupported ? 'FULL REDUCTION' : 'UNAVAILABLE'}</dd></div>
              <div><dt>Input</dt><dd>{isTwoByTwo ? '8 CORNERS' : isThreeByThree ? '54 FACELETS' : fullFourByFourSupported ? '4×4 CUBIE STATE' : 'NOT CONNECTED'}</dd></div>
              <div><dt>Dimensions</dt><dd>{controller.solverDescriptor?.dimensions ?? 'UNSUPPORTED'}</dd></div>
            </dl>
            <p className="data-disclaimer">
              {isTwoByTwo
                ? 'An exact 3,674,160-state reverse-distance table is initialized inside the worker. Reference-corner normalization removes whole-cube orientation redundancy.'
                : isThreeByThree
                  ? 'Lookup and pruning tables are initialized inside the worker on first use. Search never blocks the render thread.'
                  : fullFourByFourSupported
                    ? 'Worker-backed center solving, wing pairing, parity correction, and a 3×3 finish are composed, then replayed from the original 4×4 state before playback is enabled.'
                    : reducedParity
                      ? `The read-only reduced-state classifier reports ${formatParityKind(reducedParity.kind)}. Correction must run before the 3×3 finisher.`
                    : controller.profile.solver.strategy}
            </p>
          </Panel>

          {fourByFour && (
            <Panel
              eyebrow="4×4 REDUCTION DIAGNOSTICS"
              title="Piece classification"
              action={<StatusBadge tone="success">VERIFIED SOLVER</StatusBadge>}
            >
              <dl className="technical-list">
                <div><dt>Corners classified</dt><dd>{fourByFour.corners.length} / 8</dd></div>
                <div><dt>Centers classified</dt><dd>{fourByFour.centers.length} / 24</dd></div>
                <div><dt>Wings classified</dt><dd>{fourByFour.wings.length} / 24</dd></div>
                <div><dt>Centers canonical</dt><dd>{fourByFour.centersSolved ? 'YES' : 'NO'}</dd></div>
                <div><dt>U/D pair grouped</dt><dd>{udCenterPairGrouped ? 'YES' : 'NO'}</dd></div>
                <div><dt>U/D colors separated</dt><dd>{udCentersSeparated ? 'YES' : 'NO'}</dd></div>
                <div><dt>F/B pair grouped</dt><dd>{fbCenterPairGrouped ? 'YES' : 'NO'}</dd></div>
                <div><dt>Paired dedges</dt><dd>{fourByFour.pairedEdgeCount} / 12</dd></div>
                <div><dt>Reduction ready</dt><dd>{fourByFour.reductionReady ? 'YES' : 'NO'}</dd></div>
                <div><dt>Reduced parity</dt><dd>{reducedParity ? formatParityKind(reducedParity.kind) : 'PENDING'}</dd></div>
                <div><dt>OLL parity</dt><dd>{reducedParity?.ollParity ? 'DETECTED' : reducedParity ? 'CLEAR' : 'PENDING'}</dd></div>
                <div><dt>PLL parity</dt><dd>{reducedParity?.pllParity ? 'DETECTED' : reducedParity ? 'CLEAR' : 'PENDING'}</dd></div>
              </dl>
              <p className="data-disclaimer">Center solving, wing pairing, parity classification/correction, reduced 3×3 finishing, and original-state replay are all verified. Manual stage controls remain available for inspection.</p>
              {!udCenterPairGrouped && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourCenterPair}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ScanSearch size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Building/searching center table…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified center moves…'
                      : 'Run verified U/D center phase'}
                </Button>
              )}
              {udCenterPairGrouped && !udCentersSeparated && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourCenterSeparation}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ScanSearch size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Searching U/D color separation…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified separation moves…'
                      : 'Separate U/D center colors'}
                </Button>
              )}
              {udCentersSeparated && !fbCenterPairGrouped && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourFbPair}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ScanSearch size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Searching F/B center grouping…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified F/B moves…'
                      : 'Group F/B center pair'}
                </Button>
              )}
              {fbCenterPairGrouped && !fourByFour.centersSolved && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourRemainingCenters}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ScanSearch size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Searching remaining centers…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified center finish…'
                      : 'Solve remaining center faces'}
                </Button>
              )}
              {fourByFour.centersSolved && !fourByFour.edgesPaired && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourWingPair}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ScanSearch size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Searching wing-pair macros…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified wing moves…'
                      : 'Pair all 12 dedges'}
                </Button>
              )}
              {reducedParity && !reducedParity.parityFree && (
                <Button
                  className="button--full reduction-stage-button"
                  onClick={controller.runFourByFourParityCorrection}
                  disabled={controller.reductionStage.status === 'running'
                    || controller.reductionStage.status === 'applying'
                    || controller.isAnimating}
                >
                  {controller.reductionStage.status === 'running'
                  || controller.reductionStage.status === 'applying'
                    ? <RefreshCw className="spin" size={15} />
                    : <ShieldCheck size={15} />}
                  {controller.reductionStage.status === 'running'
                    ? 'Verifying parity correction…'
                    : controller.reductionStage.status === 'applying'
                      ? 'Animating verified parity moves…'
                      : `Correct ${formatParityKind(reducedParity.kind)}`}
                </Button>
              )}
              {controller.reductionStage.status === 'completed' && controller.reductionStage.result && (
                <div className="inline-message">
                  {controller.reductionStage.stage === 'ud-separation'
                    ? 'U/D colors verified'
                    : controller.reductionStage.stage === 'fb-pair'
                      ? 'F/B pair verified'
                      : controller.reductionStage.stage === 'remaining-centers'
                        ? 'All center faces verified'
                        : controller.reductionStage.stage === 'parity'
                          ? 'Parity correction verified · PARITY-FREE'
                          : controller.reductionStage.stage === 'wing-pair'
                            ? `All 12 dedges verified · ${controller.reductionStage.result.parity ? formatParityKind(controller.reductionStage.result.parity.kind) : 'PARITY UNKNOWN'}`
                            : 'U/D pair verified'} · {controller.reductionStage.result.moves.length} moves · preparation {formatDuration(controller.reductionStage.result.statistics.preparationMs)} · search {formatDuration(controller.reductionStage.result.statistics.searchMs)}
                </div>
              )}
              {controller.reductionStage.error && (
                <div className="inline-error" role="alert">{controller.reductionStage.error}</div>
              )}
            </Panel>
          )}

          <Panel
            eyebrow="INDEPENDENT VERIFIER"
            title="Solution trust gate"
            action={result && (
              <StatusBadge tone={result.verification.valid ? 'success' : 'error'}>
                {result.verification.valid ? 'VERIFIED' : 'REJECTED'}
              </StatusBadge>
            )}
          >
            {result ? (
              <div className="verification-card verification-card--success">
                <span><ShieldCheck size={22} /></span>
                <div>
                  <strong>Replay reached solved state</strong>
                  <p>{result.verification.appliedMoves} legal moves copied and applied. Final structure and stickers passed validation.</p>
                </div>
              </div>
            ) : (
              <div className="verification-card">
                <span><ShieldCheck size={22} /></span>
                <div>
                  <strong>Awaiting a solver result</strong>
                  <p>Playback remains unavailable until independent verification succeeds.</p>
                </div>
              </div>
            )}
            {controller.solution.error && (
              <div className="inline-error" role="alert">{controller.solution.error}</div>
            )}
          </Panel>

          <Panel eyebrow="SOLUTION" title="Move sequence">
            {moves.length > 0 ? (
              <div className="solution-sequence">
                {moves.map((move, index) => (
                  <button
                    type="button"
                    key={`${formatMove(move, controller.solution.initialState?.dimensions ?? controller.puzzle.dimensions)}-${index}`}
                    className={index === controller.solution.currentIndex ? 'active' : index < controller.solution.currentIndex ? 'complete' : ''}
                    title={`Move ${index + 1}`}
                  >
                    <small>{index + 1}</small>
                    <strong>{formatMove(move, controller.solution.initialState?.dimensions ?? controller.puzzle.dimensions)}</strong>
                    {index < controller.solution.currentIndex && <CheckCircle2 size={11} />}
                  </button>
                ))}
              </div>
            ) : (
              <p className="panel-placeholder">
                {result ? 'The input was already solved; no moves are required.' : 'Run the solver to generate a verified move sequence.'}
              </p>
            )}
          </Panel>

          <Panel eyebrow="MEASURED RUN" title="Search statistics">
            <div className="solver-stats">
              <div><Timer size={15} /><span>Table preparation</span><strong>{formatDuration(result?.statistics.preparationMs)}</strong></div>
              <div>
                <ScanSearch size={15} />
                <span>{controller.puzzle.dimensions.x === 2
                  ? 'Exact table lookup'
                  : controller.puzzle.dimensions.x === 4
                    ? 'Reduction + two-phase'
                    : 'Two-phase search'}</span>
                <strong>{formatDuration(result?.statistics.searchMs)}</strong>
              </div>
              <div><ShieldCheck size={15} /><span>Independent replay</span><strong>{formatDuration(result?.statistics.verificationMs)}</strong></div>
              <div><CheckCircle2 size={15} /><span>Total operation</span><strong>{formatDuration(result?.statistics.totalMs)}</strong></div>
            </div>
            <p className="data-disclaimer">
              {isTwoByTwo
                ? 'The 2×2 solver stores exact reverse distance for every normalized corner state; reported table depth is included in the effort field.'
                : isThreeByThree
                  ? 'No complexity estimate is shown because the 3×3 solver does not expose a calibrated search-node count.'
                  : fullFourByFourSupported
                    ? 'The reported result includes a final independent replay of the composed center, wing, parity, and 3×3 sequence from the original 4×4 state.'
                    : 'No solver run is available for this puzzle profile.'}
            </p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
