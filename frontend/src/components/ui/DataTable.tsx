/*
    File: frontend/src/components/ui/DataTable.tsx
    Target Object(s): UI module for tabular data (users, listings, orders, reports, CSV-backed tables)
    Description: Generic table component with column config, loading skeleton and empty state, used by admin CRUD pages, vendor fulfillment, and report views.
    Prerequisites: frontend/src/hooks/useApi.ts states, theme/tokens.css
*/

import type { ReactNode } from 'react';
import { SkeletonRows } from './EmptyState';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  loading = false,
  empty,
  rowKey,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  loading?: boolean;
  empty?: ReactNode;
  rowKey: (row: T, index: number) => string | number;
}) {
  if (loading) return <SkeletonRows rows={6} cols={Math.min(columns.length, 5)} />;
  if (rows.length === 0) {
    return <>{empty ?? <div className="text-sm text-[var(--pckal-text-muted)] py-8 text-center">No records found.</div>}</>;
  }
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-x-auto">
      <table className="dashboard-table w-full text-sm min-w-[640px]">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-2.5 font-medium text-left ${col.align === 'right' ? 'text-right' : ''} ${col.className ?? ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey(row, i)} className="border-t border-[var(--pckal-border-1)]">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-2.5 ${col.align === 'right' ? 'text-right' : ''} ${col.className ?? ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
