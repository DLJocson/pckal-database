/*
    File: frontend/src/pages/admin/AdminReportsPage.tsx
    Target Object(s): GET /api/admin/reports/:name, GET /api/admin/reports/:name.csv
    Description: Admin reports page — selector for all 11 report keys, interactive data table rendering { columns, rows }, row count summary, and authenticated CSV export via Content-Disposition filename. No raw SQL or copy-SQL chrome.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.reports, DataTable.tsx
*/

import { useMemo, useState } from 'react';
import { Download, FileBarChart } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { DbBadge } from '../../components/ui/DbBadge';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { showToast, toastError } from '../../components/ui/Toast';
import type { ReportName } from '../../types/api.types';

const REPORTS: { key: ReportName; label: string; description: string }[] = [
  { key: 'best-selling-products', label: 'Best-selling products', description: 'Top products by units and revenue across completed orders.' },
  { key: 'monthly-sales', label: 'Monthly sales', description: 'Completed order totals grouped by month.' },
  { key: 'vendor-sales-summary', label: 'Vendor sales summary', description: 'Per-vendor sales, discounts, and ratings.' },
  { key: 'low-stock-inventory', label: 'Low-stock inventory', description: 'Listings at or below their reorder threshold.' },
  { key: 'product-ratings', label: 'Product ratings', description: 'Average product ratings and review counts.' },
  { key: 'vendor-ratings', label: 'Vendor ratings', description: 'Average seller ratings per store.' },
  { key: 'multi-vendor-orders', label: 'Multi-vendor orders', description: 'Orders split across multiple vendor suborders.' },
  { key: 'never-ordered-customers', label: 'Never-ordered customers', description: 'Customer accounts with zero completed orders.' },
  { key: 'unreviewed-completed-items', label: 'Unreviewed completed items', description: 'Delivered order items awaiting a review.' },
  { key: 'discount-impact', label: 'Discount impact', description: 'Promotion-driven savings per listing.' },
  { key: 'top-customers', label: 'Top customers', description: 'Customers ranked by completed order spend.' },
];

/** Database object (view/table) backing each report. */
const REPORT_OBJECT: Record<ReportName, string> = {
  'best-selling-products': 'vw_best_selling_products',
  'monthly-sales': 'vw_monthly_sales',
  'vendor-sales-summary': 'vw_vendor_sales_summary',
  'low-stock-inventory': 'vw_low_stock_inventory',
  'product-ratings': 'vw_product_ratings',
  'vendor-ratings': 'vw_vendor_ratings',
  'multi-vendor-orders': 'Vendor_Orders',
  'never-ordered-customers': 'Orders',
  'unreviewed-completed-items': 'Order_Items',
  'discount-impact': 'Promotions',
  'top-customers': 'Orders',
};

export function AdminReportsPage() {
  const [report, setReport] = useState<ReportName>('best-selling-products');
  const [downloading, setDownloading] = useState(false);
  const result = useApi(() => adminApi.reports.get(report), [report]);

  const data = result.data;
  const columns = data?.columns ?? [];
  const rows = data?.rows ?? [];

  const activeMeta = useMemo(
    () => REPORTS.find((r) => r.key === report),
    [report],
  );

  const tableColumns = useMemo<DataTableColumn<Record<string, unknown>>[]>(
    () =>
      columns.map((col) => {
        const isNumericCol =
          rows.length > 0 &&
          rows.some((r) => typeof r[col] === 'number') &&
          rows.every((r) => r[col] == null || typeof r[col] === 'number');
        return {
          key: col,
          header: col,
          numeric: isNumericCol,
          align: isNumericCol ? 'right' : 'left',
          sortable: true,
          sortValue: (row) => {
            const v = row[col];
            if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
            return v == null ? null : String(v);
          },
          render: (row) => {
            const v = row[col];
            if (v == null) return '—';
            if (typeof v === 'number') {
              return Number.isInteger(v) ? v.toLocaleString() : v.toFixed(2);
            }
            if (typeof v === 'boolean') return v ? 'Yes' : 'No';
            return String(v);
          },
        };
      }),
    [columns, rows],
  );

  const handleExport = async () => {
    setDownloading(true);
    try {
      await adminApi.reports.downloadCsv(report);
      showToast('success', `Exported ${report}.csv`);
    } catch (err) {
      toastError(err, 'CSV export failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Reports</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Pre-built analytics over live order, catalog, and review data.</p>
      </div>

      <div className="flex items-center gap-2 mb-5 flex-wrap">
        <select
          value={report}
          onChange={(e) => setReport(e.target.value as ReportName)}
          className="px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none focus:border-[#9929EA] min-w-[260px]"
        >
          {REPORTS.map((r) => (
            <option key={r.key} value={r.key}>{r.label}</option>
          ))}
        </select>
        <button
          onClick={handleExport}
          disabled={downloading || result.loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4] disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> {downloading ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      <p className="text-xs text-[var(--pckal-text-muted)] mb-4 flex items-center gap-2 flex-wrap">
        {activeMeta?.description}
        <DbBadge obj={REPORT_OBJECT[report]} />
      </p>

      {result.loading ? (
        <SkeletonRows rows={8} cols={5} />
      ) : result.error ? (
        <ErrorState error={result.error} onRetry={result.refetch} />
      ) : columns.length === 0 ? (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-10 text-center">
          <FileBarChart className="w-10 h-10 text-[var(--pckal-text-muted)] mx-auto mb-3" />
          <div className="text-sm text-[var(--pckal-text-muted)]">This report produced no columns.</div>
        </div>
      ) : (
        <>
          <div className="text-xs text-[var(--pckal-text-muted)] mb-2">
            {rows.length} row(s) · {columns.length} column(s)
          </div>
          <DataTable
            columns={tableColumns}
            rows={rows}
            caption={activeMeta?.label ?? report}
            pageSize={25}
            rowKey={(row, i) => String(row[columns[0]] ?? i)}
          />
        </>
      )}
    </div>
  );
}