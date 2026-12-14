/*
    File: frontend/src/pages/vendor/VendorSalesPage.tsx
    Target Object(s): GET /api/vendor/sales-summary
    Description: Vendor sales analytics page — KPI cards (completed suborders, units sold, gross sales, discounts, net sales, seller rating) plus low/out-of-stock counters from the sales summary DTO.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi.salesSummary, formatPHP helpers
*/

import type { ReactNode } from 'react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { RatingStars } from '../../components/domain/RatingStars';
import { DbBadge } from '../../components/ui/DbBadge';

function Kpi({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
      <div className="text-[11px] text-[var(--pckal-text-muted)]">{label}</div>
      <div className="text-xl font-bold font-mono text-[var(--pckal-text-primary)] mt-1.5">{value}</div>
      {sub && <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{sub}</div>}
    </div>
  );
}

export function VendorSalesPage() {
  const sales = useApi(() => vendorApi.salesSummary(), []);
  const s = sales.data;

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Sales summary
          <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
            <DbBadge obj="vw_vendor_sales_summary" />
            <DbBadge obj="fn_calculate_order_total" />
          </span>
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Completed suborders and succeeded payments only — figures update as orders complete.
        </p>
      </div>

      {sales.loading ? (
        <SkeletonRows rows={3} cols={4} />
      ) : sales.error ? (
        <ErrorState error={sales.error} onRetry={sales.refetch} />
      ) : !s ? null : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <Kpi label="Completed suborders" value={String(s.completedSuborders)} />
            <Kpi label="Units sold" value={String(s.totalUnitsSold)} />
            <Kpi label="Gross sales" value={formatPHP(s.grossSales)} />
            <Kpi label="Net sales" value={formatPHP(s.netSales)} sub={`after ${formatPHP(s.totalDiscounts)} discounts`} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Kpi label="Total discounts" value={formatPHP(s.totalDiscounts)} />
            <Kpi
              label="Avg seller rating"
              value={s.avgSellerRating != null ? s.avgSellerRating.toFixed(1) : '—'}
              sub={s.sellerRatingCount > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <RatingStars value={Math.round(s.avgSellerRating ?? 0)} size={10} /> {s.sellerRatingCount} review(s)
                </span>
              ) : 'No reviews yet'}
            />
            <Kpi label="Low stock listings" value={String(s.lowStockCount)} sub="at or below threshold" />
            <Kpi label="Out of stock" value={String(s.outOfStockCount)} />
          </div>
        </>
      )}
    </div>
  );
}