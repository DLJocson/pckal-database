/*
    File: frontend/src/pages/customer/PromotionsPage.tsx
    Target Object(s): GET /api/promotions, POST /api/cart/items
    Description: Customer promotions page with emerald-themed 3-column card layout, discount percentage highlights, trg_promotion_before_insert badge, seller link, and direct + Cart mutation.
    Prerequisites: frontend/src/api/api-endpoints.ts, notifyCartChanged, AuthContext
*/

import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, ShoppingCart, Sparkles, Store, Tag } from 'lucide-react';
import { cartApi, catalogApi } from '../../api/api-endpoints';
import { notifyCartChanged } from '../../api/api-client';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatPHP, productDisplayName } from '../../api/dto-mappers';
import { EmptyState, ErrorState, PromotionCardSkeletonGrid } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { PromotionDto } from '../../types/api.types';

function PromoCard({ promo }: { promo: PromotionDto }) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);

  const isCustomer = isAuthenticated && user?.activeRole === 'customer';
  const pctOff =
    promo.type === 'percentage'
      ? Math.round(promo.value)
      : promo.regularPrice > 0
        ? Math.round((promo.savingsPerUnit / promo.regularPrice) * 100)
        : 0;
  const displayName = productDisplayName(promo.brand, promo.productName);

  const handleAddToCart = async () => {
    if (addingRef.current) return;
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      showToast('warning', 'Switch to your Customer role to add items to a cart.');
      return;
    }
    addingRef.current = true;
    setAdding(true);
    try {
      await cartApi.addItem(promo.vendorProductId, 1);
      notifyCartChanged();
      showToast('success', `Added ${displayName} (${promo.vendorSku}) to cart.`);
    } catch (err) {
      toastError(err, 'Could not add promotional item to cart.');
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  };

  return (
    <article className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-emerald-ring)] overflow-hidden hover:shadow-md transition-shadow flex flex-col">
      <div className="h-28 bg-[var(--pckal-emerald-bg)] flex items-center justify-center relative border-b border-[var(--pckal-emerald-border)]">
        <div className="flex flex-col items-center gap-1">
          <Tag className="w-7 h-7 text-[var(--pckal-emerald-text)]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pckal-emerald-text)]">
            Active deal
          </span>
        </div>
        <div className="absolute top-2.5 left-2.5">
          <Badge tone="emerald" className="!font-bold">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{pctOff > 0 ? `-${pctOff}%` : `-${formatPHP(promo.savingsPerUnit)}`}</span>
          </Badge>
        </div>
        <DbBadge obj="trg_promotion_before_insert" className="absolute top-2.5 right-2.5" />
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="text-xs font-semibold text-[var(--pckal-emerald-text)]">
          {promo.type === 'percentage' ? `${promo.value}% off` : `${formatPHP(promo.value)} off`} · Save{' '}
          {formatPHP(promo.savingsPerUnit)}/unit
        </div>

        <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)] mt-1 leading-snug">
          <Link to={`/products/${promo.productId}`} className="hover:text-[var(--pckal-accent-text)]">
            {displayName}
          </Link>
        </h2>

        <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-1.5">
          <Store className="w-3 h-3 shrink-0" aria-hidden="true" />
          <Link to={`/vendors/${promo.vendorId}`} className="hover:text-[var(--pckal-accent-text)] font-medium">
            {promo.vendorName}
          </Link>
          <span>·</span>
          <span className="font-mono">{promo.vendorSku}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)] mt-2">
          <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {formatDate(promo.startDate)} – {formatDate(promo.endDate)}
          </span>
        </div>

        <div className="flex-1" />

        <div className="mt-3 pt-3 border-t border-dashed border-[var(--pckal-border-1)] flex items-end justify-between gap-2">
          <div>
            <div className="text-[11px] text-[var(--pckal-text-muted)] line-through font-mono tabular-nums">
              {formatPHP(promo.regularPrice)}
            </div>
            <div className="text-base font-bold text-[var(--pckal-emerald-text)] font-mono tabular-nums">
              {formatPHP(promo.promotionalPrice)}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to={`/products/${promo.productId}`}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
            >
              Details
            </Link>
            <button
              type="button"
              disabled={adding || (isAuthenticated && !isCustomer)}
              aria-busy={adding || undefined}
              title={isAuthenticated && !isCustomer ? 'Switch to Customer role to add items to cart' : undefined}
              onClick={handleAddToCart}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{adding ? 'Adding…' : '+ Cart'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PromotionsPage() {
  const promotions = useApi(() => catalogApi.promotions(), []);
  const list = promotions.data ?? [];

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Active promotions</h1>
          {promotions.data && (
            <Badge tone="emerald">{list.length} active {list.length === 1 ? 'deal' : 'deals'}</Badge>
          )}
        </div>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>
            Verified non-overlapping vendor discounts calculated automatically at checkout via{' '}
            <span className="font-mono text-xs">fn_calculate_promotional_price</span>.
          </span>
          <DbBadge obj="vw_active_promotions" />
          <DbBadge obj="fn_calculate_promotional_price" />
        </p>
      </div>

      {promotions.loading ? (
        <PromotionCardSkeletonGrid count={6} />
      ) : promotions.error ? (
        <ErrorState error={promotions.error} onRetry={promotions.refetch} />
      ) : list.length === 0 ? (
        <EmptyState title="No promotions right now" hint="Check back later for discounts across the marketplace." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {list.map((p) => (
            <PromoCard key={p.id} promo={p} />
          ))}
        </div>
      )}
    </div>
  );
}
