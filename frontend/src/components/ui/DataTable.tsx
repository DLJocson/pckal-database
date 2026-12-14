/*
    File: frontend/src/components/ui/DataTable.tsx
    Target Object(s): UI module for tabular data (users, listings, orders, reports, inventory)
    Description: Generic accessible DataTable component applying .dashboard-table with configurable minWidthClass, captions, numeric formatting, column alignment, optional sorting, optional pagination, optional sticky first/last columns, and optional mobile card rendering.
    Prerequisites: frontend/src/components/ui/EmptyState.tsx, theme/tokens.css, theme/global.css
*/

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { TableSkeleton } from './EmptyState';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'center' | 'right';
  numeric?: boolean;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | boolean | Date | null | undefined;
  className?: string;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  loading?: boolean;
  empty?: ReactNode;
  rowKey: (row: T, index: number) => string | number;
  caption?: string;
  showCaption?: boolean;
  ariaLabel?: string;
  minWidthClass?: string;
  loadingRows?: number;
  stickyFirstColumn?: boolean;
  stickyLastColumn?: boolean;
  sortable?: boolean;
  defaultSort?: { key: string; direction: 'asc' | 'desc' };
  pageSize?: number;
  mobileCardRender?: (row: T, index: number) => ReactNode;
  onRowClick?: (row: T) => void;
  className?: string;
}

function compareSortValues(
  a: string | number | boolean | Date | null | undefined,
  b: string | number | boolean | Date | null | undefined,
): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

function alignClass(col: DataTableColumn<unknown>): string {
  const align = col.align ?? (col.numeric ? 'right' : 'left');
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

export function DataTable<T>({
  columns,
  rows,
  loading = false,
  empty,
  rowKey,
  caption,
  showCaption = false,
  ariaLabel,
  minWidthClass = 'min-w-[640px]',
  loadingRows = 6,
  stickyFirstColumn = false,
  stickyLastColumn = false,
  sortable = false,
  defaultSort,
  pageSize,
  mobileCardRender,
  onRowClick,
  className = '',
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(defaultSort ?? null);
  const [page, setPage] = useState(1);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const getter = col.sortValue ?? ((row: T) => (row as Record<string, unknown>)[col.key] as string | number | null | undefined);
    const dir = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => compareSortValues(getter(a), getter(b)) * dir);
  }, [rows, sort, columns]);

  const totalPages = pageSize && pageSize > 0 ? Math.max(1, Math.ceil(sortedRows.length / pageSize)) : 1;

  useEffect(() => {
    setPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const visibleRows = useMemo(() => {
    if (!pageSize || pageSize <= 0) return sortedRows;
    const start = (page - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, page, pageSize]);

  const toggleSort = (key: string) => {
    setPage(1);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      return null;
    });
  };

  if (loading) return <TableSkeleton rows={loadingRows} cols={Math.min(columns.length, 5)} />;
  if (rows.length === 0) {
    return (
      <>
        {empty ?? (
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] text-sm text-[var(--pckal-text-muted)] py-8 text-center">
            No records found.
          </div>
        )}
      </>
    );
  }

  const startItem = pageSize && pageSize > 0 ? (page - 1) * pageSize + 1 : 1;
  const endItem = pageSize && pageSize > 0 ? Math.min(page * pageSize, sortedRows.length) : sortedRows.length;

  return (
    <div className={`bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden ${className}`}>
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-[var(--pckal-border-1)]">
          {visibleRows.map((row, idx) => (
            <div key={rowKey(row, idx)} className="p-3.5">
              {mobileCardRender(row, idx)}
            </div>
          ))}
        </div>
      )}

      <div className={`${mobileCardRender ? 'hidden md:block ' : ''}overflow-x-auto`}>
        <table
          className={`dashboard-table w-full text-xs ${minWidthClass}`}
          aria-label={!caption ? ariaLabel : undefined}
        >
          {caption && (
            <caption
              className={
                showCaption
                  ? 'px-4 py-2 text-left text-xs font-medium text-[var(--pckal-text-muted)] bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)]'
                  : 'sr-only'
              }
            >
              {caption}
            </caption>
          )}
          <thead>
            <tr>
              {columns.map((col, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === columns.length - 1;
                const isSortable = col.sortable ?? (sortable && Boolean(col.sortValue));
                const isSorted = sort?.key === col.key;
                const align = alignClass(col as DataTableColumn<unknown>);
                const stickyCls =
                  (stickyFirstColumn && isFirst
                    ? 'sticky left-0 z-[3] bg-[var(--pckal-surface-2)] shadow-[1px_0_0_var(--pckal-border-1)]'
                    : '') ||
                  (stickyLastColumn && isLast
                    ? 'sticky right-0 z-[3] bg-[var(--pckal-surface-2)] shadow-[-1px_0_0_var(--pckal-border-1)]'
                    : '');

                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={
                      isSortable ? (isSorted ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
                    }
                    className={`px-4 py-2.5 font-semibold ${align} ${stickyCls} ${col.className ?? ''} ${col.headerClassName ?? ''}`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-[var(--pckal-text-primary)] rounded focus-visible:outline-2 ${
                          align === 'text-right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sort.direction === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[var(--pckal-accent-text)]" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[var(--pckal-accent-text)]" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, i) => (
              <tr
                key={rowKey(row, i)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`group/row ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((col, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === columns.length - 1;
                  const align = alignClass(col as DataTableColumn<unknown>);
                  const numericCls = col.numeric ? 'font-mono tabular-nums' : '';
                  const stickyCls =
                    (stickyFirstColumn && isFirst
                      ? 'sticky left-0 z-[1] bg-[var(--pckal-surface-1)] group-hover/row:bg-[var(--pckal-hover)] shadow-[1px_0_0_var(--pckal-border-1)]'
                      : '') ||
                    (stickyLastColumn && isLast
                      ? 'sticky right-0 z-[1] bg-[var(--pckal-surface-1)] group-hover/row:bg-[var(--pckal-hover)] shadow-[-1px_0_0_var(--pckal-border-1)]'
                      : '');

                  return (
                    <td
                      key={col.key}
                      className={`px-4 py-3 ${align} ${numericCls} ${stickyCls} ${col.className ?? ''} ${col.cellClassName ?? ''}`}
                    >
                      {col.render(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageSize && pageSize > 0 && sortedRows.length > pageSize && (
        <div className="px-4 py-2.5 border-t border-[var(--pckal-border-1)] bg-[var(--pckal-surface-2)] flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs text-[var(--pckal-text-muted)]">
          <span className="font-mono">
            Showing {startItem}–{endItem} of {sortedRows.length}
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="px-2 font-mono text-[11px]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
