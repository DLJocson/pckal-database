/*
    File: frontend/src/components/layout/ErrorBoundary.tsx
    Target Object(s): Application/workspace error boundary around route rendering
    Description: React error boundary wrapping route rendering in App.tsx. Displays a friendly error fallback with Retry and Home navigation actions plus expandable diagnostic details, and resets automatically on route changes.
    Prerequisites: react, react-router-dom
*/

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[PCKAL] Route render failure', error, info);
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  private handleHome = () => {
    this.setState({ error: null });
    this.props.onGoHome?.();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-10">
        <div
          role="alert"
          className="rounded-xl border border-[var(--pckal-rose-border)] bg-[var(--pckal-rose-bg)] p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--pckal-danger-text)] flex-none mt-0.5" />
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-[var(--pckal-text-primary)]">
                This view could not be displayed
              </h1>
              <p className="text-sm text-[var(--pckal-text-secondary)] mt-1">
                {error.message || 'An unexpected rendering error occurred. Navigation remains available above.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#9929EA] text-white text-xs font-medium hover:bg-[#8a1fd4]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Try again
            </button>
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={this.handleHome}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)] text-xs font-medium hover:bg-[var(--pckal-hover)]"
              >
                <Home className="w-3.5 h-3.5" /> Return home
              </button>
            )}
          </div>

          <details className="rounded-md bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-1)] px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--pckal-text-muted)] select-none">
              Diagnostic details
            </summary>
            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[11px] text-[var(--pckal-danger-text)]">
              {error.stack || error.message || String(error)}
            </pre>
          </details>
        </div>
      </div>
    );
  }
}
