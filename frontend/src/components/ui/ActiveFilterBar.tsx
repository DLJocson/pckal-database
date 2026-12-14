/*
    File: frontend/src/components/ui/ActiveFilterBar.tsx
    Target Object(s): Reusable active-filter chip strip, Clear all action, and accessible result count announcement
    Description: Shared toolbar companion for orders, vendor, admin, and reference lists. Announces live result counts to screen readers and renders removable filter chips plus a Clear all control whenever filters are active.
    Prerequisites: lucide-react, theme/tokens.css
*/

import { X } from 'lucide-react';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onClear: () => void;
}

export function ActiveFilterBar({
  filters,
  onClearAll,
  showingCount,
  totalCount,
  itemLabel = 'items',
  className = '',
}: {
  filters: ActiveFilterChip[];
  onClearAll: () => void;
  showingCount: number;
  totalCount: number;
  itemLabel?: string;
  className?: string;
}) {
  const isFiltered = filters.length > 0;
  const countText = isFiltered
    ? `Showing ${showingCount} of ${totalCount} ${itemLabel}`
    : `${totalCount} ${itemLabel}`;

  return (
    <div className={className}>
      {!isFiltered ? (
        <span className="sr-only" role="status" aria-live="polite">
          {countText}
        </span>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--pckal-surface-2)]/70 ring-1 ring-[var(--pckal-border-1)] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--pckal-text-muted)] mr-0.5">
              Active filters:
            </span>
            {filters.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                title={`Remove ${chip.label}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)] hover:opacity-85"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <span role="status" aria-live="polite" className="text-[11px] font-mono tabular-nums text-[var(--pckal-text-muted)]">
              {countText}
            </span>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold text-[var(--pckal-accent-text)] hover:bg-[var(--pckal-purple-soft-bg)]"
            >
              <X className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Clear all</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
