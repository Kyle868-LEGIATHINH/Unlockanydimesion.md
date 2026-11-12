import { Box, Camera, CheckCircle2, CircleDot } from 'lucide-react';
import type { PuzzleController } from '../app/usePuzzleController';
import { PuzzleViewport } from '../puzzle/renderer/three/PuzzleViewport';
import { StatusBadge } from './ui';
import { PuzzleViewportErrorBoundary } from './PuzzleViewportErrorBoundary';

export function PuzzleViewportPanel({
  controller,
  compact = false,
}: {
  controller: PuzzleController;
  compact?: boolean;
}) {
  return (
    <section className={`viewport-panel ${compact ? 'viewport-panel--compact' : ''}`}>
      <div className="viewport-panel__toolbar">
        <div className="viewport-panel__title">
          <span className="viewport-panel__icon"><Box size={16} /></span>
          <div>
            <strong>LIVE GEOMETRY</strong>
            <small>Sticker drag · discrete state · pivot rotation</small>
          </div>
        </div>
        <div className="viewport-panel__badges">
          <StatusBadge tone={controller.validation.valid ? 'success' : 'error'}>
            {controller.validation.valid ? 'STATE VALID' : 'STATE ERROR'}
          </StatusBadge>
          <StatusBadge tone={controller.rendererStatus === 'failed'
            ? 'error'
            : controller.rendererStatus === 'ready' && controller.sceneSynchronized
              ? 'info'
              : 'warning'}>
            {controller.rendererStatus === 'failed'
              ? 'RENDER ERROR'
              : controller.rendererStatus === 'lost'
                ? 'CONTEXT LOST'
                : controller.rendererStatus === 'initializing'
                  ? 'INITIALIZING'
                  : controller.isAnimating
                    ? 'ANIMATING'
                    : controller.sceneSynchronized ? 'SYNCED' : 'CHECKING'}
          </StatusBadge>
        </div>
      </div>
      <PuzzleViewportErrorBoundary
        resetKey={`${controller.puzzle.dimensions.x}:${controller.puzzle.dimensions.y}:${controller.puzzle.dimensions.z}`}
        onError={() => controller.onRendererStatusChange('failed', false)}
        onRetry={() => controller.onRendererStatusChange('initializing', false)}
      >
        <PuzzleViewport
          state={controller.puzzle}
          transition={controller.transition}
          animationDurationMs={controller.animationDurationMs}
          onAnimationStart={controller.onAnimationStart}
          onAnimationComplete={controller.onAnimationComplete}
          onMetrics={controller.setRenderMetrics}
          onRendererStatusChange={controller.onRendererStatusChange}
          onMoveIntent={(move) => controller.executeMove(move, 'manual')}
          interactionEnabled={controller.rendererStatus === 'ready'
            && !controller.isAnimating
            && controller.solution.status !== 'playing'
            && controller.solution.status !== 'solving'
            && controller.reductionStage.status !== 'running'
            && controller.reductionStage.status !== 'applying'}
        />
      </PuzzleViewportErrorBoundary>
      <div className="viewport-panel__footer">
        <span><Camera size={14} /> Perspective camera</span>
        <span>
          {controller.rendererStatus === 'ready' && controller.sceneSynchronized
            ? <CheckCircle2 size={14} />
            : <CircleDot size={14} />}
          {controller.rendererStatus === 'lost'
            ? 'WebGL lost · state preserved'
            : controller.rendererStatus === 'failed'
              ? '3D unavailable · state preserved'
              : `Render / logic ${controller.sceneSynchronized ? 'aligned' : 'in transition'}`}
        </span>
        <span>
          {controller.rendererStatus !== 'ready'
            ? 'Waiting for renderer'
            : controller.renderMetrics
            ? `${controller.renderMetrics.fps.toFixed(1)} FPS · ${controller.renderMetrics.drawCalls} calls`
            : 'Collecting render sample'}
        </span>
      </div>
    </section>
  );
}
