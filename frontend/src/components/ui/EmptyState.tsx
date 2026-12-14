/*
    File: frontend/src/components/ui/EmptyState.tsx
    Target Object(s): UI module for empty/loading/error placeholders across all list pages
    Description: Shared empty-state, skeleton-loading, and inline-error blocks so every page handles the three non-happy paths consistently.
    Prerequisites: frontend/src/hooks/useApi.ts states, theme/tokens.css
*/

import type { ReactNode } from 'react';
import { AlertCircle, Inbox } from 'lucide-react';
import { ApiError } from '../../api/api-client';

export function EmptyState({
  title = 'Nothing here yet',
  hint,
  action,
}: {
  title?: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-14 text-center">
      <Inbox className="w-8 h-8 mx-auto text-[var(--pckal-text-muted)] mb-3" />
      <div className="text-sm font-medium text-[var(--pckal-text-secondary)]">{title}</div>
      {hint && <div className="text-xs text-[var(--pckal-text-muted)] mt-1">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={c}
              className="h-4 rounded bg-[var(--pckal-surface-2)] flex-1"
              style={{ opacity: 1 - r * 0.08 }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  if (!error) return null;
  const isApi = error instanceof ApiError;
  return (
    <div className="bg-[var(--pckal-rose-bg)] rounded-lg ring-1 ring-[var(--pckal-rose-ring)] p-5">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[var(--pckal-danger-text)] flex-none mt-0.5" />
        <div className="flex-1">
          <div className="text-sm font-semibold text-[var(--pckal-danger-text)]">
            {isApi ? `${error.message}` : 'Failed to load data'}
          </div>
          {isApi && error.code !== 'UNKNOWN_ERROR' && (
            <div className="text-[11px] font-mono text-[var(--pckal-danger-soft-text)] mt-0.5">{error.code}</div>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 text-xs px-3 py-1.5 rounded-md bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-rose-border)] text-[var(--pckal-rose-text)] font-medium hover:bg-[var(--pckal-hover)]"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}