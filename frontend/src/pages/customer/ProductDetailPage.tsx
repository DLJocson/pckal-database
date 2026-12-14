/*
    File: frontend/src/pages/customer/ProductDetailPage.tsx
    Target Object(s): GET /api/products/:id, GET /api/products/:id/offers, GET /api/products/:id/reviews
    Description: Product detail page showing specs (trimmed to existing CPU/GPU columns), per-vendor offers with promo pricing and stock, rating summary, and review list; hosts the add-to-cart action.
    Prerequisites: frontend/src/components/domain/OfferCard.tsx, RatingStars.tsx, /api/products/:id endpoints
*/

import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Box, Cpu, Monitor } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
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
  const productId = Number(id);

  const product = useApi(() => catalogApi.product(productId), [productId]);
  const reviews = useApi(() => catalogApi.productReviews(productId), [productId]);

  const p = product.data;
  const rows = useMemo(() => (p ? specRows(p) : []), [p]);
  const Icon = p?.type === 'cpu' ? Cpu : p?.type === 'gpu' ? Monitor : Box;

  if (product.loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <SkeletonRows rows={8} cols={3} />
      </div>
    );
  }
  if (product.error || !p) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={product.error ?? new Error('Product not found')} onRetry={product.refetch} />
      </div>
    );
  }

  const offers = p.offers;
  const reviewList = reviews.data ?? [];

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to catalog
      </Link>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[var(--pckal-text-muted)] mb-1 flex flex-wrap items-center gap-2">
            <span>{p.parentCategoryName ? `${p.parentCategoryName} · ${p.categoryName}` : p.categoryName}</span>
            <DbBadge obj="vw_product_catalog" />
          </div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)]">
            {p.brand} {p.name}
          </h1>
          {p.variant && <div className="text-sm text-[var(--pckal-text-muted)] mt-0.5">{p.variant}</div>}
          {p.rating.reviewCount > 0 ? (
            <div className="flex items-center gap-1.5 mt-1.5">
              <RatingStars value={p.rating.average ?? 0} size={14} label={`${p.brand} ${p.name} average rating`} />
              <span className="text-sm text-[var(--pckal-text-muted)]">
                {p.rating.average?.toFixed(1)} average · {p.rating.reviewCount} review{p.rating.reviewCount === 1 ? '' : 's'}
              </span>
            </div>
          ) : (
            <div className="text-sm text-[var(--pckal-text-muted)] mt-1.5">No reviews yet</div>
          )}
        </div>
        <div className="pckal-pcb-grid w-16 h-16 rounded-lg flex items-center justify-center flex-none ring-1 ring-[#9929EA]/15 overflow-hidden">
          <Icon className="w-8 h-8 text-[var(--pckal-accent-text)]" />
        </div>
      </div>

      {p.description && (
        <p className="text-sm text-[var(--pckal-text-secondary)] mb-6 max-w-3xl">{p.description}</p>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        <div>
          <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-2">Specifications</div>
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-3">
            <table className="w-full text-xs dashboard-table">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="border-b border-[var(--pckal-border-1)] last:border-0">
                    <td className="py-2 pr-4 text-[var(--pckal-text-muted)] w-40">{k}</td>
                    <td className="py-2 font-medium text-[var(--pckal-text-primary)] font-mono">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-2">
            Vendor offers ({offers.length}) — sorted by price <DbBadge obj="vw_vendor_listing_pricing" className="ml-2 align-middle" />
          </div>
          <div className="space-y-2">
            {offers.length === 0 ? (
              <div className="text-sm text-[var(--pckal-text-muted)] py-6 text-center bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)]">
                No active vendor offers right now.
              </div>
            ) : (
              offers.map((offer, idx) => (
                <OfferCard key={offer.vendorProductId} offer={offer} best={idx === 0} />
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-2 flex items-center gap-2">
          <span>Customer reviews ({reviewList.length})</span>
          <DbBadge obj="vw_product_ratings" />
        </div>
        {reviews.loading ? (
          <SkeletonRows rows={3} cols={2} />
        ) : reviewList.length === 0 ? (
          <div className="text-xs text-[var(--pckal-text-muted)]">Be the first to review this product after your order completes.</div>
        ) : (
          <div className="space-y-3">
            {reviewList.map((r) => (
              <div key={r.id} className="border-b border-[var(--pckal-border-1)] pb-3 last:border-0 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RatingStars value={r.productRating} size={12} label={`${r.userName} product rating`} />
                    {r.sellerRating != null && (
                      <RatingStars value={r.sellerRating} size={12} label={`${r.userName} seller rating`} />
                    )}
                    <span className="font-medium text-[var(--pckal-text-secondary)]">{r.userName}</span>
                  </div>
                  <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
                </div>
                {r.comment && <div className="text-sm text-[var(--pckal-text-muted)] mt-1">{r.comment}</div>}
                <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">
                  Purchased from {r.vendorName}
                  {r.sellerRating != null ? ` · seller ${r.sellerRating}/5` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}