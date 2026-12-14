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
    <div
      role="status"
      aria-busy="true"
      className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-3 animate-pulse"
    >
      <span className="sr-only">Loading…</span>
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

export function ProductCardSkeletonGrid({
  count = 8,
  gridClassName = 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4',
}: {
  count?: number;
  gridClassName?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`${gridClassName} animate-pulse`}>
      <span className="sr-only">Loading products…</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden flex flex-col"
        >
          <div className="h-32 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)]" />
          <div className="p-3.5 space-y-2.5">
            <div className="h-2.5 w-20 rounded bg-[var(--pckal-surface-2)]" />
            <div className="h-4 w-4/5 rounded bg-[var(--pckal-surface-2)]" />
            <div className="h-3 w-2/3 rounded bg-[var(--pckal-surface-2)]" />
            <div className="pt-2 border-t border-dashed border-[var(--pckal-border-1)] flex items-end justify-between gap-2">
              <div className="h-4 w-24 rounded bg-[var(--pckal-surface-2)]" />
              <div className="h-4 w-16 rounded-full bg-[var(--pckal-surface-2)]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PromotionCardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse"
    >
      <span className="sr-only">Loading promotions…</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden"
        >
          <div className="h-28 bg-[var(--pckal-emerald-bg)]/50 border-b border-[var(--pckal-border-1)]" />
          <div className="p-4 space-y-2.5">
            <div className="h-3 w-28 rounded bg-[var(--pckal-surface-2)]" />
            <div className="h-4 w-4/5 rounded bg-[var(--pckal-surface-2)]" />
            <div className="h-3 w-1/2 rounded bg-[var(--pckal-surface-2)]" />
            <div className="pt-3 border-t border-dashed border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
              <div className="h-5 w-24 rounded bg-[var(--pckal-surface-2)]" />
              <div className="h-7 w-28 rounded bg-[var(--pckal-surface-2)]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function KpiCardSkeletonGrid({
  count = 4,
  colsClass = 'grid-cols-2 md:grid-cols-4',
}: {
  count?: number;
  colsClass?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`grid ${colsClass} gap-4 animate-pulse`}>
      <span className="sr-only">Loading metrics…</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-2"
        >
          <div className="h-3 w-24 rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-6 w-28 rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-2.5 w-32 rounded bg-[var(--pckal-surface-2)]" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden animate-pulse"
    >
      <span className="sr-only">Loading table…</span>
      <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex gap-4">
        {Array.from({ length: cols }).map((_, c) => (
          <div key={c} className="h-3 rounded bg-[var(--pckal-border-2)]/60 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-[var(--pckal-border-1)]">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-4 py-3 flex items-center gap-4">
            {Array.from({ length: cols }).map((_, c) => (
              <div
                key={c}
                className={`h-3.5 rounded bg-[var(--pckal-surface-2)] ${
                  c === 0 ? 'flex-[1.5]' : 'flex-1'
                }`}
                style={{ opacity: 1 - r * 0.08 }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderDetailSkeleton() {
  return (
    <div role="status" aria-busy="true" className="space-y-5 animate-pulse">
      <span className="sr-only">Loading order details…</span>
      <div className="h-4 w-28 rounded bg-[var(--pckal-surface-2)]" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-36 rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-3 w-48 rounded bg-[var(--pckal-surface-2)]" />
        </div>
        <div className="h-7 w-72 rounded-full bg-[var(--pckal-surface-2)]" />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="h-24 rounded-lg bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-border-1)] p-4 space-y-2">
          <div className="h-3 w-32 rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-4 w-full rounded bg-[var(--pckal-surface-2)]" />
        </div>
        <div className="h-24 rounded-lg bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-border-1)] p-4 space-y-2">
          <div className="h-3 w-24 rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-4 w-2/3 rounded bg-[var(--pckal-surface-2)]" />
        </div>
      </div>
      <div className="rounded-lg bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
        <div className="h-11 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)]" />
        <div className="p-4 space-y-3">
          <div className="h-4 w-full rounded bg-[var(--pckal-surface-2)]" />
          <div className="h-4 w-5/6 rounded bg-[var(--pckal-surface-2)]" />
        </div>
      </div>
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