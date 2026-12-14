/*
    File: frontend/src/pages/customer/ProductDetailPage.tsx
    Target Object(s): GET /api/products/:id, GET /api/products/:id/reviews
    Description: Product detail page showing DTO-supported specs, lowest in-stock vendor offer highlight with savings-vs-highest callout, rating summary, review list, and comparison shortcut.
    Prerequisites: frontend/src/components/domain/OfferCard.tsx, RatingStars.tsx, /api/products/:id endpoints
*/

import { useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRightLeft, Box, Cpu, Monitor, Sparkles } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP, productDisplayName } from '../../api/dto-mappers';
import { OfferCard } from '../../components/domain/OfferCard';
import { RatingStars } from '../../components/domain/RatingStars';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import type { ProductDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

function specRows(product: ProductDto): [string, string][] {
  if (product.type === 'cpu' && product.cpu) {
    const c = product.cpu;
    return [
      ['Socket', c.socketType],
      ['Cores / Threads', `${c.coreCount} / ${c.threadCount}`],
      ['Base clock', `${c.baseClockGhz} GHz`],
      ['Boost clock', c.boostClockGhz != null ? `${c.boostClockGhz} GHz` : '—'],
      ['TDP', `${c.tdpWatts} W`],
    ];
  }
  if (product.type === 'gpu' && product.gpu) {
    const g = product.gpu;
    return [
      ['Chipset', g.chipset],
      ['VRAM', `${g.vramCapacityGb} GB`],
      ['Memory type', g.memoryType],
      ['Interface', g.interface],
      ['TDP', g.tdpWatts != null ? `${g.tdpWatts} W` : '—'],
    ];
  }
  return [
    ['Brand', product.brand],
    ['Model Number', product.modelNumber ?? '—'],
    ['Category', product.categoryName],
  ];
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const backTo = (location.state as { backTo?: string } | null)?.backTo || '/catalog';
  const productId = Number(id);
  const validId = Number.isInteger(productId) && productId > 0;

  const product = useApi(
    () => (validId ? catalogApi.product(productId) : Promise.reject(new Error('Invalid product ID'))),
    [productId, validId],
  );
  const reviews = useApi(
    () => (validId ? catalogApi.productReviews(productId) : Promise.resolve([])),
    [productId, validId],
  );

  const p = product.data;
  const rows = useMemo(() => (p ? specRows(p) : []), [p]);
  const Icon = p?.type === 'cpu' ? Cpu : p?.type === 'gpu' ? Monitor : Box;

  const offerSummary = useMemo(() => {
    if (!p || p.offers.length === 0) {
      return { sorted: [], bestOfferId: null as number | null, lowestInStock: null as number | null, highestInStock: null as number | null, savings: 0 };
    }
    const sorted = [...p.offers].sort((a, b) => {
      const aIn = a.quantityOnHand > 0 ? 0 : 1;
      const bIn = b.quantityOnHand > 0 ? 0 : 1;
      if (aIn !== bIn) return aIn - bIn;
      return a.effectivePrice - b.effectivePrice;
    });
    const inStock = sorted.filter((o) => o.quantityOnHand > 0);
    const bestOffer = inStock[0] ?? sorted[0] ?? null;
    const lowestInStock = inStock[0]?.effectivePrice ?? null;
    const highestInStock = inStock.length > 0 ? Math.max(...inStock.map((o) => o.effectivePrice)) : null;
    const savings =
      lowestInStock != null && highestInStock != null && highestInStock > lowestInStock
        ? Number((highestInStock - lowestInStock).toFixed(2))
        : 0;
    return {
      sorted,
      bestOfferId: bestOffer?.vendorProductId ?? null,
      lowestInStock,
      highestInStock,
      savings,
    };
  }, [p]);

  if (product.loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6">
        <SkeletonRows rows={8} cols={3} />
      </div>
    );
  }
  if (product.error || !p) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={product.error ?? new Error('Product not found')} onRetry={validId ? product.refetch : undefined} />
      </div>
    );
  }

  const displayName = productDisplayName(p.brand, p.name);
  const reviewList = reviews.data ?? [];

  return (
    <div className="pckal-view-enter max-w-3xl mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to catalog
        </Link>
        {(p.type === 'cpu' || p.type === 'gpu') && (
          <Link
            to={`/catalog?type=${p.type}&compare=${p.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[var(--pckal-surface-1)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)] hover:bg-[var(--pckal-purple-soft-bg)]"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare {p.type.toUpperCase()}s</span>
          </Link>
        )}
      </div>

      <div className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 mb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[var(--pckal-text-muted)] mb-1 flex flex-wrap items-center gap-2">
              <span>{p.parentCategoryName ? `${p.parentCategoryName} · ${p.categoryName}` : p.categoryName}</span>
              {p.modelNumber && <span className="font-mono text-[11px]">· {p.modelNumber}</span>}
              <DbBadge obj="vw_product_catalog" />
            </div>
            <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">{displayName}</h1>
            {p.variant && <div className="text-sm text-[var(--pckal-text-muted)] mt-0.5">{p.variant}</div>}
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {p.rating.reviewCount > 0 ? (
                <>
                  <RatingStars value={p.rating.average ?? 0} size={14} label={`${displayName} average rating`} />
                  <span className="text-sm text-[var(--pckal-text-muted)]">
                    {p.rating.average?.toFixed(1)} average · {p.rating.reviewCount} review{p.rating.reviewCount === 1 ? '' : 's'}
                  </span>
                </>
              ) : (
                <span className="text-sm text-[var(--pckal-text-muted)]">No reviews yet</span>
              )}
              <DbBadge obj="vw_product_ratings" />
            </div>
          </div>
          <div className="pckal-pcb-grid w-20 h-20 rounded-xl flex items-center justify-center flex-none ring-1 ring-[#9929EA]/20 overflow-hidden">
            <Icon className="w-9 h-9 text-[var(--pckal-accent-text)]" aria-hidden="true" />
          </div>
        </div>

        {p.description && (
          <p className="text-sm text-[var(--pckal-text-secondary)] mt-4 pt-4 border-t border-[var(--pckal-border-1)] leading-relaxed">
            {p.description}
          </p>
        )}
      </div>

      {/* Specifications */}
      <section className="mb-6">
        <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-2 flex items-center gap-2">
          <span>Technical specifications</span>
          {p.type === 'cpu' && <DbBadge obj="CPU_Specifications" />}
          {p.type === 'gpu' && <DbBadge obj="GPU_Specifications" />}
        </div>
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <table className="w-full text-xs dashboard-table">
            <caption className="sr-only">{displayName} specifications</caption>
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="px-4 py-2.5 text-[var(--pckal-text-muted)] w-44">{k}</td>
                  <td className="px-4 py-2.5 font-medium text-[var(--pckal-text-primary)] font-mono !text-left">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Vendor Offers */}
      <section className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="text-xs font-semibold text-[var(--pckal-text-muted)] flex items-center gap-2">
            <span>Vendor offers ({offerSummary.sorted.length})</span>
            <DbBadge obj="vw_vendor_listing_pricing" />
          </div>
          {offerSummary.savings > 0 && offerSummary.highestInStock != null && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)]">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                Save {formatPHP(offerSummary.savings)} vs. highest in-stock offer ({formatPHP(offerSummary.highestInStock)})
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {offerSummary.sorted.length === 0 ? (
            <div className="text-sm text-[var(--pckal-text-muted)] py-6 text-center bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)]">
              No active vendor offers right now.
            </div>
          ) : (
            offerSummary.sorted.map((offer) => (
              <OfferCard
                key={offer.vendorProductId}
                offer={offer}
                best={offer.vendorProductId === offerSummary.bestOfferId}
                heading={
                  <Link
                    to={`/vendors/${offer.vendorId}`}
                    className="text-sm font-medium text-[var(--pckal-text-primary)] hover:text-[var(--pckal-accent-text)]"
                  >
                    {offer.vendorName}
                  </Link>
                }
              />
            ))
          )}
        </div>
      </section>

      {/* Customer Reviews */}
      <section>
        <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-2.5 flex items-center gap-2">
          <span>Customer reviews ({reviewList.length})</span>
          <DbBadge obj="Reviews" />
        </div>
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
          {reviews.loading ? (
            <SkeletonRows rows={3} cols={2} />
          ) : reviews.error ? (
            <ErrorState error={reviews.error} onRetry={reviews.refetch} />
          ) : reviewList.length === 0 ? (
            <div className="text-xs text-[var(--pckal-text-muted)]">
              Be the first to review this product after your order completes.
            </div>
          ) : (
            <div className="divide-y divide-[var(--pckal-border-1)]">
              {reviewList.map((r) => (
                <div key={r.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold text-[var(--pckal-text-primary)]">{r.userName}</span>
                      <span className="inline-flex items-center gap-1 text-[var(--pckal-text-muted)]">
                        <span>Product:</span>
                        <RatingStars value={r.productRating} size={12} label={`${r.userName} product rating`} />
                      </span>
                      {r.sellerRating != null && (
                        <span className="inline-flex items-center gap-1 text-[var(--pckal-text-muted)]">
                          <span>Seller:</span>
                          <RatingStars value={r.sellerRating} size={12} label={`${r.userName} seller rating`} />
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
                  </div>
                  {r.comment && <p className="text-sm text-[var(--pckal-text-secondary)] mt-1.5">{r.comment}</p>}
                  <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1">
                    Purchased from{' '}
                    <Link to={`/vendors/${r.vendorId}`} className="text-[var(--pckal-accent-text)] hover:underline">
                      {r.vendorName}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
