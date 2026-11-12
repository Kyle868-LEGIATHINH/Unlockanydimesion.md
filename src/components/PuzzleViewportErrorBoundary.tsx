import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface PuzzleViewportErrorBoundaryProps {
  readonly children: ReactNode;
  readonly resetKey: string;
  readonly onError?: (error: Error) => void;
  readonly onRetry?: () => void;
}

interface PuzzleViewportErrorBoundaryState {
  readonly error?: Error;
}

export class PuzzleViewportErrorBoundary extends Component<
  PuzzleViewportErrorBoundaryProps,
  PuzzleViewportErrorBoundaryState
> {
  state: PuzzleViewportErrorBoundaryState = {};

  static getDerivedStateFromError(error: Error): PuzzleViewportErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.onError?.(error);
  }

  componentDidUpdate(previousProps: PuzzleViewportErrorBoundaryProps): void {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: undefined });
    }
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="puzzle-viewport viewport-renderer-boundary" role="alert">
        <div className="viewport-renderer-fallback">
          <strong>3D viewport failed safely</strong>
          <p>The logical puzzle state is unchanged. {error.message}</p>
          <button
            type="button"
            onClick={() => {
              this.props.onRetry?.();
              this.setState({ error: undefined });
            }}
          >
            Retry 3D viewport
          </button>
        </div>
      </div>
    );
  }
}
