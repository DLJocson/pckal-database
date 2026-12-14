/*
    File: frontend/src/pages/customer/PromotionsPage.tsx
    Target Object(s): GET /api/promotions
    Description: Customer promotions page listing every active vendor promotion with vendor, product, discount value, date window, and regular→promotional price comparison.
    Prerequisites: frontend/src/api/api-endpoints.ts promotionsApi, formatPHP/formatDate helpers
*/

import { Link } from 'react-router-dom';
import { CalendarDays, Tag } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';

export function PromotionsPage() {
  const promotions = useApi(() => catalogApi.promotions(), []);
  const list = promotions.data ?? [];

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Promotions
          <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
            <DbBadge obj="vw_active_promotions" />
            <DbBadge obj="fn_calculate_promotional_price" />
          </span>
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Discounts applied automatically at checkout when a cart item qualifies.
        </p>
      </div>

      {promotions.loading ? (
        <SkeletonRows rows={5} cols={2} />
      ) : promotions.error ? (
        <ErrorState error={promotions.error} onRetry={promotions.refetch} />
      ) : list.length === 0 ? (
        <EmptyState title="No promotions right now" hint="Check back later for discounts across the marketplace." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((p) => (
            <div key={p.id} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 flex gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-[var(--pckal-purple-soft-bg)] ring-1 ring-[#9929EA]/30 flex items-center justify-center flex-none">
                <Tag className="w-5 h-5 text-[var(--pckal-accent-text)]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--pckal-text-primary)] truncate">
                    {p.brand} {p.productName}
                  </h3>
                  <StatusBadge status={p.status} />
                </div>
                <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">
                  {p.vendorName} · SKU {p.vendorSku}
                </div>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-[11px] text-[var(--pckal-text-muted)] line-through">{formatPHP(p.regularPrice)}</span>
                  <span className="text-sm font-bold text-[var(--pckal-gold-text)]">{formatPHP(p.promotionalPrice)}</span>
                  <span className="text-[10px] text-[var(--pckal-emerald-text)] font-medium">
                    save {formatPHP(p.savingsPerUnit)}/unit
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-[var(--pckal-text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="w-3 h-3" /> {formatDate(p.startDate)} → {formatDate(p.endDate)}
                  </span>
                  <Link
                    to={`/products/${p.productId}`}
                    className="text-[var(--pckal-accent-text)] hover:text-[var(--pckal-magenta-text)] font-medium"
                  >
                    View product →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}