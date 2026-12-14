/*
    File: frontend/src/pages/admin/AdminReportsPage.tsx
    Target Object(s): GET /api/admin/reports/:name, GET /api/admin/reports/:name.csv
    Description: Admin reports page (max-w-[1200px]) — concurrent Promise.all overview across 6 reporting datasets (4 KPI cards + order status quick-filter + monthly sales, best-selling products, low-stock inventory, vendor sales summary, and product ratings), plus preserved Detailed Report Explorer with grouped report selector and CSV download.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.reports, DataTable.tsx, RatingStars.tsx, StatusBadge.tsx
*/

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, FileBarChart, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { DbBadge } from '../../components/ui/DbBadge';
import { ErrorState, KpiCardSkeletonGrid, TableSkeleton } from '../../components/ui/EmptyState';
import { StatusBadge, StockBadge } from '../../components/ui/StatusBadge';
import { RatingStars } from '../../components/domain/RatingStars';
import { showToast, toastError } from '../../components/ui/Toast';
import type { ReportName, ReportResult } from '../../types/api.types';

const OVERVIEW_REPORTS = [
  'monthly-sales',
  'best-selling-products',
  'low-stock-inventory',
  'vendor-sales-summary',
  'product-ratings',
  'multi-vendor-orders',
] as const;

type OverviewReportKey = (typeof OVERVIEW_REPORTS)[number];

function isOverviewReport(name: ReportName): name is OverviewReportKey {
  return (OVERVIEW_REPORTS as readonly string[]).includes(name);
}

interface ReportMeta {
  key: ReportName;
  label: string;
  category: 'Sales & Revenue' | 'Inventory' | 'Ratings & Reviews' | 'Orders & Customers';
  description: string;
  dbObject: string;
}

const REPORTS: ReportMeta[] = [
  {
    key: 'best-selling-products',
    label: 'Best-selling products',
    category: 'Sales & Revenue',
    description: 'Top products by units sold and net revenue across completed orders.',
    dbObject: 'vw_best_selling_products',
  },
  {
    key: 'monthly-sales',
    label: 'Monthly sales',
    category: 'Sales & Revenue',
    description: 'Completed and paid order totals grouped by month.',
    dbObject: 'vw_monthly_sales',
  },
  {
    key: 'vendor-sales-summary',
    label: 'Vendor sales summary',
    category: 'Sales & Revenue',
    description: 'Per-vendor completed suborders, gross sales, discounts, and net sales.',
    dbObject: 'vw_vendor_sales_summary',
  },
  {
    key: 'discount-impact',
    label: 'Discount impact',
    category: 'Sales & Revenue',
    description: 'Promotion-driven savings and discount percentages on completed order items.',
    dbObject: 'Promotions',
  },
  {
    key: 'low-stock-inventory',
    label: 'Low-stock inventory',
    category: 'Inventory',
    description: 'Vendor listings at or below their reorder threshold.',
    dbObject: 'vw_low_stock_inventory',
  },
  {
    key: 'product-ratings',
    label: 'Product ratings',
    category: 'Ratings & Reviews',
    description: 'Average product ratings and review counts per catalog item.',
    dbObject: 'vw_product_ratings',
  },
  {
    key: 'vendor-ratings',
    label: 'Vendor ratings',
    category: 'Ratings & Reviews',
    description: 'Average seller ratings and review counts per store.',
    dbObject: 'vw_vendor_ratings',
  },
  {
    key: 'unreviewed-completed-items',
    label: 'Unreviewed completed items',
    category: 'Ratings & Reviews',
    description: 'Completed order line items without an associated customer review.',
    dbObject: 'Order_Items',
  },
  {
    key: 'multi-vendor-orders',
    label: 'Multi-vendor orders',
    category: 'Orders & Customers',
    description: 'Customer orders split across multiple vendor suborders.',
    dbObject: 'Vendor_Orders',
  },
  {
    key: 'top-customers',
    label: 'Top customers',
    category: 'Orders & Customers',
    description: 'Customers ranked by completed order count and total spend.',
    dbObject: 'Orders',
  },
  {
    key: 'never-ordered-customers',
    label: 'Never-ordered customers',
    category: 'Orders & Customers',
    description: 'User accounts with zero recorded orders.',
    dbObject: 'Orders',
  },
];

const REPORT_CATEGORIES: ReportMeta['category'][] = [
  'Sales & Revenue',
  'Inventory',
  'Ratings & Reviews',
  'Orders & Customers',
];

const CURRENCY_COLS = new Set([
  'gross_sales',
  'total_discounts',
  'net_sales',
  'net_revenue',
  'amount_paid',
  'unit_net_price',
  'unit_price_before_discount',
  'discount_applied_per_unit',
  'total_spent',
]);

const DATE_COLS = new Set(['order_date', 'completion_date', 'created_at']);

function numVal(row: Record<string, unknown>, key: string): number {
  const v = row[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function strVal(row: Record<string, unknown>, key: string): string {
  const v = row[key];
  return v == null ? '—' : String(v);
}

function formatReportCell(col: string, value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (DATE_COLS.has(col) && typeof value === 'string') return formatDate(value);
  if (typeof value === 'number') {
    if (CURRENCY_COLS.has(col)) return formatPHP(value);
    if (col === 'discount_percent') return `${value.toFixed(1)}%`;
    if (col === 'avg_product_rating' || col === 'avg_seller_rating') return `${value.toFixed(2)} / 5`;
    return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
  }
  return String(value);
}

export function AdminReportsPage() {
  // Coordinated Promise.allSettled overview state (shared with Detailed Report Explorer when viewing an overview report)
  const [overview, setOverview] = useState<Partial<Record<OverviewReportKey, ReportResult>>>({});
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<Error | null>(null);
  const [overviewFailedReports, setOverviewFailedReports] = useState<OverviewReportKey[]>([]);
  const [overviewSeq, setOverviewSeq] = useState(0);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  // Detailed Report Explorer state
  const [report, setReport] = useState<ReportName>('best-selling-products');
  const [downloading, setDownloading] = useState(false);
  const [manualExplorerSeq, setManualExplorerSeq] = useState(0);
  const [manualExplorerKey, setManualExplorerKey] = useState<ReportName | null>(null);

  const useOverviewCache = isOverviewReport(report) && !(manualExplorerSeq > 0 && manualExplorerKey === report);
  const fetchedExplorer = useApi(
    () => (useOverviewCache ? Promise.resolve(null) : adminApi.reports.get(report)),
    [report, useOverviewCache, manualExplorerSeq],
  );

  useEffect(() => {
    let cancelled = false;
    setOverviewLoading(true);
    setOverviewError(null);
    setOverviewFailedReports([]);

    (async () => {
      const settled = await Promise.allSettled(
        OVERVIEW_REPORTS.map((name) => adminApi.reports.get(name)),
      );
      if (cancelled) return;
      const mapped: Partial<Record<OverviewReportKey, ReportResult>> = {};
      const failed: OverviewReportKey[] = [];
      let firstError: Error | null = null;

      OVERVIEW_REPORTS.forEach((name, idx) => {
        const outcome = settled[idx];
        if (outcome.status === 'fulfilled') {
          mapped[name] = outcome.value;
        } else {
          failed.push(name);
          if (!firstError) {
            firstError = outcome.reason instanceof Error ? outcome.reason : new Error(String(outcome.reason));
          }
        }
      });

      setOverview(mapped);
      setOverviewFailedReports(failed);
      if (failed.length === OVERVIEW_REPORTS.length) {
        setOverviewError(firstError ?? new Error('Could not load reporting overview.'));
      }
      setOverviewLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [overviewSeq]);

  const refreshOverview = useCallback(() => {
    setManualExplorerKey(null);
    setOverviewSeq((n) => n + 1);
  }, []);

  // Derive KPI metrics strictly from the 6 returned datasets
  const kpis = useMemo(() => {
    const monthlyRows = overview['monthly-sales']?.rows ?? [];
    const lowStockRows = overview['low-stock-inventory']?.rows ?? [];
    const vendorRows = overview['vendor-sales-summary']?.rows ?? [];
    const multiVendorRows = overview['multi-vendor-orders']?.rows ?? [];

    const totalNetSales = monthlyRows.reduce((s, r) => s + numVal(r, 'net_sales'), 0);
    const totalGrossSales = monthlyRows.reduce((s, r) => s + numVal(r, 'gross_sales'), 0);
    const totalDiscounts = monthlyRows.reduce((s, r) => s + numVal(r, 'total_discounts'), 0);
    const completedOrders = monthlyRows.reduce((s, r) => s + numVal(r, 'completed_orders_count'), 0);
    const unitsSold = monthlyRows.reduce((s, r) => s + numVal(r, 'total_units_sold'), 0);

    const outOfStockCount = lowStockRows.filter((r) => strVal(r, 'stock_alert_status') === 'out_of_stock').length;
    const lowOnlyCount = lowStockRows.length - outOfStockCount;

    const activeVendors = vendorRows.filter((r) => strVal(r, 'vendor_status') === 'active').length;
    const sellingVendors = vendorRows.filter((r) => numVal(r, 'completed_suborders_count') > 0).length;

    return {
      totalNetSales,
      totalGrossSales,
      totalDiscounts,
      completedOrders,
      unitsSold,
      multiVendorCount: multiVendorRows.length,
      alertTotal: lowStockRows.length,
      outOfStockCount,
      lowOnlyCount,
      vendorTotal: vendorRows.length,
      activeVendors,
      sellingVendors,
    };
  }, [overview]);

  const multiVendorRows = overview['multi-vendor-orders']?.rows ?? [];
  const filteredMultiVendorRows = useMemo(
    () =>
      multiVendorRows.filter(
        (r) => orderStatusFilter === 'all' || strVal(r, 'order_status') === orderStatusFilter,
      ),
    [multiVendorRows, orderStatusFilter],
  );

  const monthlyRows = overview['monthly-sales']?.rows ?? [];
  const bestSellingRows = (overview['best-selling-products']?.rows ?? []).slice(0, 8);
  const lowStockRows = (overview['low-stock-inventory']?.rows ?? []).slice(0, 10);
  const vendorSummaryRows = overview['vendor-sales-summary']?.rows ?? [];
  const productRatingRows = (overview['product-ratings']?.rows ?? [])
    .filter((r) => numVal(r, 'review_count') > 0)
    .slice(0, 8);

  // Detailed Report Explorer columns & state
  const overviewEntry = isOverviewReport(report) ? overview[report] : undefined;
  const explorerData = useOverviewCache ? (overviewEntry ?? null) : fetchedExplorer.data;
  const explorerLoading = useOverviewCache ? overviewLoading && !overviewEntry : fetchedExplorer.loading;
  const explorerError = useOverviewCache
    ? !overviewLoading && !overviewEntry
      ? (overviewError ?? new Error(`Could not load ${report}.`))
      : null
    : fetchedExplorer.error;
  const retryExplorer = () => {
    if (useOverviewCache) {
      setManualExplorerKey(report);
      setManualExplorerSeq((n) => n + 1);
    } else {
      fetchedExplorer.refetch();
    }
  };

  const data = explorerData;
  const columns = data?.columns ?? [];
  const rows = data?.rows ?? [];
  const activeMeta = useMemo(() => REPORTS.find((r) => r.key === report), [report]);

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
          render: (row) => formatReportCell(col, row[col]),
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
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6 space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Reports</h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
            Platform KPI overview powered by database views plus detailed report exploration and CSV export.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshOverview}
          disabled={overviewLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh overview</span>
        </button>
      </div>

      {/* KPI Overview + Reporting Summary */}
      {overviewLoading ? (
        <div className="space-y-6">
          <KpiCardSkeletonGrid count={4} colsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
          <TableSkeleton rows={6} cols={5} />
        </div>
      ) : overviewError ? (
        <ErrorState error={overviewError} onRetry={refreshOverview} />
      ) : (
        <div className="space-y-6">
          {overviewFailedReports.length > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-4 py-3 text-xs"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Partial overview loaded. Could not fetch:{' '}
                  <span className="font-mono font-semibold">{overviewFailedReports.join(', ')}</span>.
                </span>
              </div>
              <button
                type="button"
                onClick={refreshOverview}
                className="px-2.5 py-1 rounded bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-amber-ring)] font-semibold hover:bg-[var(--pckal-hover)]"
              >
                Retry
              </button>
            </div>
          )}
          {/* 4 KPI Summary Cards */}
          <section aria-label="KPI overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--pckal-text-muted)]">Net sales (completed)</span>
                <DbBadge obj="vw_monthly_sales" />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--pckal-gold-text)] mt-1.5">
                {formatPHP(kpis.totalNetSales)}
              </div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 font-mono tabular-nums">
                Gross {formatPHP(kpis.totalGrossSales)} · −{formatPHP(kpis.totalDiscounts)}
              </div>
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-[11px] font-medium text-[var(--pckal-text-muted)]">Completed orders</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--pckal-text-primary)] mt-1.5">
                {kpis.completedOrders.toLocaleString()}
              </div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 font-mono tabular-nums">
                {kpis.unitsSold.toLocaleString()} units · {kpis.multiVendorCount} multi-vendor
              </div>
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--pckal-text-muted)]">Stock alerts</span>
                <DbBadge obj="vw_low_stock_inventory" />
              </div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1.5 ${
                  kpis.alertTotal > 0 ? 'text-[var(--pckal-amber-text)]' : 'text-[var(--pckal-text-primary)]'
                }`}
              >
                {kpis.alertTotal}
              </div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 font-mono tabular-nums">
                {kpis.outOfStockCount} out of stock · {kpis.lowOnlyCount} low
              </div>
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--pckal-text-muted)]">Marketplace vendors</span>
                <DbBadge obj="vw_vendor_sales_summary" />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[var(--pckal-text-primary)] mt-1.5">
                {kpis.vendorTotal}
              </div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 font-mono tabular-nums">
                {kpis.activeVendors} active · {kpis.sellingVendors} with sales
              </div>
            </div>
          </section>

          {/* Order Status Quick-Filter (Multi-Vendor Orders) */}
          <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
            <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">
                  Multi-vendor orders ({filteredMultiVendorRows.length})
                </h2>
                <DbBadge obj="Vendor_Orders" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick-filter orders by status">
                {(['all', 'pending', 'processing', 'completed', 'cancelled'] as const).map((s) => {
                  const active = orderStatusFilter === s;
                  const count =
                    s === 'all'
                      ? multiVendorRows.length
                      : multiVendorRows.filter((r) => strVal(r, 'order_status') === s).length;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setOrderStatusFilter(s)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ring-1 capitalize transition-colors ${
                        active
                          ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                          : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                      }`}
                    >
                      {s} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="dashboard-table w-full min-w-[720px] text-xs">
                <caption className="sr-only">Multi-vendor customer orders filtered by status</caption>
                <thead>
                  <tr>
                    <th className="px-4 py-2 text-left">Order</th>
                    <th className="px-4 py-2 text-left">Customer</th>
                    <th className="px-4 py-2 text-center">Vendors</th>
                    <th className="px-4 py-2 text-left">Stores</th>
                    <th className="px-4 py-2 text-left">Order status</th>
                    <th className="px-4 py-2 text-left">Payment</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMultiVendorRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-[var(--pckal-text-muted)]">
                        No multi-vendor orders match this status.
                      </td>
                    </tr>
                  ) : (
                    filteredMultiVendorRows.slice(0, 8).map((r, i) => (
                      <tr key={`mvo-${strVal(r, 'order_id')}-${i}`}>
                        <td className="px-4 py-2 font-mono font-semibold">#{strVal(r, 'order_id')}</td>
                        <td className="px-4 py-2">{strVal(r, 'customer_name')}</td>
                        <td className="px-4 py-2 text-center font-mono tabular-nums">{numVal(r, 'vendor_count')}</td>
                        <td className="px-4 py-2 text-[var(--pckal-text-muted)] max-w-[220px] truncate">
                          {strVal(r, 'vendors')}
                        </td>
                        <td className="px-4 py-2">
                          <StatusBadge status={strVal(r, 'order_status')} />
                        </td>
                        <td className="px-4 py-2">
                          {r.payment_status ? (
                            <StatusBadge
                              status={r.payment_status === 'pending' ? 'pending_payment' : String(r.payment_status)}
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold">
                          {r.amount_paid != null ? formatPHP(Number(r.amount_paid)) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Monthly Sales + Best-Selling Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Monthly sales</h2>
                <DbBadge obj="vw_monthly_sales" />
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full min-w-[460px] text-xs">
                  <caption className="sr-only">Monthly completed and paid sales</caption>
                  <thead>
                    <tr>
                      <th className="px-4 py-2 text-left">Month</th>
                      <th className="px-4 py-2 text-right">Orders</th>
                      <th className="px-4 py-2 text-right">Units</th>
                      <th className="px-4 py-2 text-right">Discounts</th>
                      <th className="px-4 py-2 text-right">Net sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-[var(--pckal-text-muted)]">
                          No completed monthly sales yet.
                        </td>
                      </tr>
                    ) : (
                      monthlyRows.map((r, i) => (
                        <tr key={`ms-${strVal(r, 'year_month_label')}-${i}`}>
                          <td className="px-4 py-2 font-mono font-semibold">{strVal(r, 'year_month_label')}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">
                            {numVal(r, 'completed_orders_count').toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">
                            {numVal(r, 'total_units_sold').toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums text-[var(--pckal-text-muted)]">
                            {formatPHP(numVal(r, 'total_discounts'))}
                          </td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-[var(--pckal-gold-text)]">
                            {formatPHP(numVal(r, 'net_sales'))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Best-selling products</h2>
                <DbBadge obj="vw_best_selling_products" />
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full min-w-[460px] text-xs">
                  <caption className="sr-only">Best-selling products by units sold and net revenue</caption>
                  <thead>
                    <tr>
                      <th className="px-4 py-2 text-left">Product</th>
                      <th className="px-4 py-2 text-left">Category</th>
                      <th className="px-4 py-2 text-right">Units</th>
                      <th className="px-4 py-2 text-right">Net revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bestSellingRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-[var(--pckal-text-muted)]">
                          No product sales data yet.
                        </td>
                      </tr>
                    ) : (
                      bestSellingRows.map((r, i) => (
                        <tr key={`bsp-${strVal(r, 'product_name')}-${i}`}>
                          <td className="px-4 py-2">
                            <div className="font-medium text-[var(--pckal-text-primary)]">{strVal(r, 'product_name')}</div>
                            <div className="text-[10px] text-[var(--pckal-text-muted)]">{strVal(r, 'brand')}</div>
                          </td>
                          <td className="px-4 py-2 text-[var(--pckal-text-muted)]">{strVal(r, 'category_name')}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">
                            {numVal(r, 'total_units_sold').toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-[var(--pckal-gold-text)]">
                            {formatPHP(numVal(r, 'net_revenue'))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Low-Stock Inventory + Vendor Sales & Ratings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">
                  Low-stock inventory ({overview['low-stock-inventory']?.rows.length ?? 0})
                </h2>
                <DbBadge obj="vw_low_stock_inventory" />
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full min-w-[460px] text-xs">
                  <caption className="sr-only">Listings at or below their low-stock threshold</caption>
                  <thead>
                    <tr>
                      <th className="px-4 py-2 text-left">Listing</th>
                      <th className="px-4 py-2 text-left">Vendor</th>
                      <th className="px-4 py-2 text-right">Level</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStockRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-[var(--pckal-text-muted)]">
                          No low-stock or out-of-stock listings.
                        </td>
                      </tr>
                    ) : (
                      lowStockRows.map((r, i) => (
                        <tr key={`lsi-${strVal(r, 'seller_sku')}-${i}`}>
                          <td className="px-4 py-2">
                            <div className="font-medium text-[var(--pckal-text-primary)]">{strVal(r, 'product_name')}</div>
                            <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{strVal(r, 'seller_sku')}</div>
                          </td>
                          <td className="px-4 py-2 text-[var(--pckal-text-muted)]">{strVal(r, 'vendor_name')}</td>
                          <td className="px-4 py-2 text-right">
                            <StockBadge qty={numVal(r, 'quantity_on_hand')} threshold={numVal(r, 'low_stock_threshold')} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Product & vendor summaries</h2>
                <div className="flex items-center gap-1.5">
                  <DbBadge obj="vw_product_ratings" />
                  <button
                    type="button"
                    onClick={() => setReport('vendor-ratings')}
                    className="text-[11px] font-medium text-[var(--pckal-accent-text)] hover:underline"
                  >
                    Vendor ratings →
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full min-w-[460px] text-xs">
                  <caption className="sr-only">Top rated products and vendor sales summary</caption>
                  <thead>
                    <tr>
                      <th className="px-4 py-2 text-left">Product</th>
                      <th className="px-4 py-2 text-right">Reviews</th>
                      <th className="px-4 py-2 text-right">Avg rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productRatingRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-[var(--pckal-text-muted)]">
                          No product reviews recorded yet.
                        </td>
                      </tr>
                    ) : (
                      productRatingRows.map((r, i) => {
                        const avg = r.avg_product_rating != null ? Number(r.avg_product_rating) : null;
                        return (
                          <tr key={`pr-${strVal(r, 'product_name')}-${i}`}>
                            <td className="px-4 py-2">
                              <div className="font-medium text-[var(--pckal-text-primary)]">{strVal(r, 'product_name')}</div>
                              <div className="text-[10px] text-[var(--pckal-text-muted)]">{strVal(r, 'brand')}</div>
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                              {numVal(r, 'review_count')}
                            </td>
                            <td className="px-4 py-2 text-right">
                              {avg != null ? (
                                <span className="inline-flex items-center justify-end gap-1.5">
                                  <RatingStars value={avg} size={11} label={`${strVal(r, 'product_name')} rating`} />
                                  <span className="font-mono tabular-nums">{avg.toFixed(2)}</span>
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {vendorSummaryRows.length > 0 && (
                <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-t border-[var(--pckal-border-1)] text-[11px] text-[var(--pckal-text-muted)] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Top store:{' '}
                    <span className="font-semibold text-[var(--pckal-text-primary)]">
                      {strVal(vendorSummaryRows[0], 'vendor_name')}
                    </span>{' '}
                    ({formatPHP(numVal(vendorSummaryRows[0], 'net_sales'))} net)
                  </span>
                  <button
                    type="button"
                    onClick={() => setReport('vendor-sales-summary')}
                    className="text-[var(--pckal-accent-text)] font-medium hover:underline"
                  >
                    Inspect full vendor sales →
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Detailed Report Explorer (Preserved below overview) */}
      <section className="border-t border-[var(--pckal-border-1)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--pckal-text-primary)]">Detailed report explorer</h2>
            <p className="text-xs text-[var(--pckal-text-muted)] mt-0.5 flex items-center gap-2 flex-wrap">
              <span>{activeMeta?.description}</span>
              {activeMeta && <DbBadge obj={activeMeta.dbObject} />}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <select
              aria-label="Select detailed report"
              value={report}
              onChange={(e) => {
                setManualExplorerKey(null);
                setReport(e.target.value as ReportName);
              }}
              className="w-full sm:w-auto sm:min-w-[260px] px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-primary)] outline-none focus:border-[#9929EA]"
            >
              {REPORT_CATEGORIES.map((category) => (
                <optgroup key={category} label={category}>
                  {REPORTS.filter((r) => r.category === category).map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExport}
              disabled={downloading || explorerLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4] disabled:opacity-50"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloading ? 'Exporting…' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {explorerLoading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : explorerError ? (
          <ErrorState error={explorerError} onRetry={retryExplorer} />
        ) : columns.length === 0 ? (
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-10 text-center">
            <FileBarChart className="w-10 h-10 text-[var(--pckal-text-muted)] mx-auto mb-3" aria-hidden="true" />
            <div className="text-sm text-[var(--pckal-text-muted)]">This report produced no columns.</div>
          </div>
        ) : (
          <>
            <div className="text-xs text-[var(--pckal-text-muted)] mb-2 font-mono tabular-nums">
              {rows.length} row(s) · {columns.length} column(s)
            </div>
            <DataTable
              key={report}
              columns={tableColumns}
              rows={rows}
              caption={activeMeta?.label ?? report}
              pageSize={25}
              rowKey={(_row, i) => `${report}-${i}`}
            />
          </>
        )}
      </section>
    </div>
  );
}
