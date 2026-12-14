/*
    File: frontend/src/pages/vendor/VendorSalesPage.tsx
    Target Object(s): GET /api/vendor/sales-summary
    Description: Vendor sales analytics page (max-w-[1200px]) — prototype 4 primary KPI presentation (Net Sales, Gross Sales, Completed Suborders, Units Sold) with gold tabular monetary values plus summary metrics supported by VendorSalesSummaryDto.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi.salesSummary, formatPHP helpers
*/

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { ErrorState, KpiCardSkeletonGrid } from '../../components/ui/EmptyState';
import { RatingStars } from '../../components/domain/RatingStars';
import { DbBadge } from '../../components/ui/DbBadge';

function PrimaryKpi({
  label,
  value,
  sub,
  monetary = false,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  monetary?: boolean;
}) {
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
      <div className="text-[11px] font-medium text-[var(--pckal-text-muted)]">{label}</div>
      <div
        className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
          monetary ? 'text-[var(--pckal-gold-text)]' : 'text-[var(--pckal-text-primary)]'
        }`}
      >
        {value}
      </div>
      {sub && <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1">{sub}</div>}
    </div>
  );
}

export function VendorSalesPage() {
  const sales = useApi(() => vendorApi.salesSummary(), []);
  const s = sales.data;

  const avgOrderValue = s && s.completedSuborders > 0 ? s.netSales / s.completedSuborders : null;
  const discountRate = s && s.grossSales > 0 ? (s.totalDiscounts / s.grossSales) * 100 : 0;

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Sales summary</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Completed suborders and succeeded payments only — figures update as orders complete.</span>
          <DbBadge obj="vw_vendor_sales_summary" />
        </p>
      </div>

      {sales.loading ? (
        <KpiCardSkeletonGrid count={4} colsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
      ) : sales.error ? (
        <ErrorState error={sales.error} onRetry={sales.refetch} />
      ) : !s ? null : (
        <div className="space-y-5">
          {/* Four primary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <PrimaryKpi
              label="Net sales"
              value={formatPHP(s.netSales)}
              sub={`After ${formatPHP(s.totalDiscounts)} promotional discounts`}
              monetary
            />
            <PrimaryKpi
              label="Gross sales"
              value={formatPHP(s.grossSales)}
              sub="Before promotional discounts"
              monetary
            />
            <PrimaryKpi
              label="Completed suborders"
              value={String(s.completedSuborders)}
              sub={avgOrderValue != null ? `Avg ${formatPHP(avgOrderValue)} / suborder` : 'No completed suborders yet'}
            />
            <PrimaryKpi
              label="Units sold"
              value={String(s.totalUnitsSold)}
              sub={
                s.completedSuborders > 0
                  ? `${(s.totalUnitsSold / s.completedSuborders).toFixed(1)} units / suborder`
                  : 'Across completed suborders'
              }
            />
          </div>

          {/* Secondary summary cards strictly from VendorSalesSummaryDto */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Discount impact</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pckal-gold-text)] mt-1.5">
                {formatPHP(s.totalDiscounts)}
              </div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 font-mono tabular-nums">
                {discountRate.toFixed(1)}% of gross sales discounted
              </div>
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Seller rating</span>
                <DbBadge obj="vw_vendor_ratings" />
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-lg font-bold font-mono tabular-nums text-[var(--pckal-text-primary)]">
                  {s.avgSellerRating != null ? `${s.avgSellerRating.toFixed(1)} / 5` : '—'}
                </span>
                {s.avgSellerRating != null && (
                  <RatingStars value={s.avgSellerRating} size={13} label="Average seller rating" />
                )}
              </div>
              <div className="flex items-center justify-between mt-1 text-[11px] text-[var(--pckal-text-muted)]">
                <span>{s.sellerRatingCount} verified review{s.sellerRatingCount === 1 ? '' : 's'}</span>
                <Link to="/vendor/ratings" className="text-[var(--pckal-accent-text)] hover:underline inline-flex items-center gap-0.5">
                  Reviews <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Inventory health</span>
                <DbBadge obj="vw_low_stock_inventory" />
              </div>
              <div className="flex items-baseline gap-4 mt-1.5 font-mono tabular-nums">
                <div>
                  <span className="text-lg font-bold text-[var(--pckal-amber-text)]">{s.lowStockCount}</span>
                  <span className="text-[11px] text-[var(--pckal-text-muted)] ml-1 font-sans">low stock</span>
                </div>
                <div>
                  <span className="text-lg font-bold text-[var(--pckal-danger-text)]">{s.outOfStockCount}</span>
                  <span className="text-[11px] text-[var(--pckal-text-muted)] ml-1 font-sans">out of stock</span>
                </div>
              </div>
              <div className="mt-1">
                <Link
                  to="/vendor/inventory"
                  className="text-[11px] text-[var(--pckal-accent-text)] hover:underline inline-flex items-center gap-0.5"
                >
                  Manage inventory <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Monthly breakdown */}
          {s.monthlySales && s.monthlySales.length > 0 && (
            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Sales by month</h2>
                <DbBadge obj="vw_vendor_sales_summary" />
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full text-xs">
                  <caption className="sr-only">Monthly completed sales</caption>
                  <thead>
                    <tr>
                      <th className="!text-left px-4 py-2">Month</th>
                      <th className="!text-right px-4 py-2">Suborders</th>
                      <th className="!text-right px-4 py-2">Units</th>
                      <th className="!text-right px-4 py-2">Gross</th>
                      <th className="!text-right px-4 py-2">Discounts</th>
                      <th className="!text-right px-4 py-2">Net sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.monthlySales.map((m) => (
                      <tr key={`${m.year}-${m.month}`}>
                        <td className="px-4 py-2 text-[var(--pckal-text-secondary)] font-medium">{m.label}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{m.completedSuborders}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{m.unitsSold}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{formatPHP(m.grossSales)}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">−{formatPHP(m.totalDiscounts)}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-[var(--pckal-gold-text)]">
                          {formatPHP(m.netSales)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Per-product breakdown */}
          {s.salesByProduct && s.salesByProduct.length > 0 && (
            <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Sales by product</h2>
                <DbBadge obj="vw_best_selling_products" />
              </div>
              <div className="overflow-x-auto">
                <table className="dashboard-table w-full text-xs">
                  <caption className="sr-only">Net sales by product</caption>
                  <thead>
                    <tr>
                      <th className="!text-left px-4 py-2">Product</th>
                      <th className="!text-right px-4 py-2">Units sold</th>
                      <th className="!text-right px-4 py-2">Net sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.salesByProduct.map((p) => (
                      <tr key={p.productId}>
                        <td className="px-4 py-2">
                          <div className="font-medium text-[var(--pckal-text-primary)]">
                            {p.brand ? `${p.brand} ${p.productName}` : p.productName}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{p.unitsSold}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-[var(--pckal-gold-text)]">
                          {formatPHP(p.netSales)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
