/*
    File: frontend/src/pages/vendor/VendorStorefrontPage.tsx
    Target Object(s): GET /api/vendors/:id/storefront, GET /api/vendors/:id/reviews
    Description: Public vendor storefront page — store identity card (name, description, contact, status), aggregate seller rating and sales stats, the vendor's listings grid (with add-to-cart via OfferCard), and customer reviews of the store.
    Prerequisites: frontend/src/api/api-endpoints.ts catalogApi.storefront/vendorReviews, OfferCard.tsx, RatingStars.tsx
*/

import { Link, useParams } from 'react-router-dom';
import { MapPin, Phone, Store } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { OfferCard } from '../../components/domain/OfferCard';
import { RatingStars } from '../../components/domain/RatingStars';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';

export function VendorStorefrontPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const vendorId = id ? Number(id) : (user?.vendorId ?? 0);

  const storefront = useApi(() => catalogApi.storefront(vendorId), [vendorId]);
  const reviews = useApi(() => catalogApi.vendorReviews(vendorId), [vendorId]);

  const s = storefront.data;

  if (storefront.loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <SkeletonRows rows={6} cols={2} />
      </div>
    );
  }
  if (storefront.error || !s) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={storefront.error ?? new Error('Storefront not found')} onRetry={storefront.refetch} />
      </div>
    );
  }

  const v = s.vendor;

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <div className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center flex-none">
              <Store className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[var(--pckal-text-primary)]">
                {v.storeName}
              </h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <StatusBadge status={v.status} />
                {s.rating.sellerRatingCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pckal-text-muted)]">
                    <RatingStars value={s.rating.averageSellerRating ?? 0} size={12} label={`${v.storeName} seller rating`} />
                    {s.rating.averageSellerRating?.toFixed(1)} ({s.rating.sellerRatingCount} reviews)
                  </span>
                ) : (
                  <span className="text-xs text-[var(--pckal-text-muted)]">No seller reviews yet</span>
                )}
                <DbBadge obj="vw_vendor_ratings" />
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-[var(--pckal-text-muted)]">
            <div>{s.sales.completedSuborders} completed suborders</div>
            <div>{s.sales.unitsSold} units sold · {formatPHP(s.sales.netSales)} net</div>
            <div className="mt-1"><DbBadge obj="vw_vendor_sales_summary" /></div>
          </div>
        </div>
        {v.description && <p className="text-sm text-[var(--pckal-text-secondary)] mt-4">{v.description}</p>}
        <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-[11px] text-[var(--pckal-text-muted)]">
          {v.address && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {v.address}</span>}
          {v.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {v.phone}</span>}
        </div>
      </div>

      <h2 className="text-sm font-semibold text-[var(--pckal-text-secondary)] mb-3">
        Listings ({s.listings.length}) <DbBadge obj="vw_vendor_listing_pricing" className="ml-2 align-middle" />
      </h2>
      {s.listings.length === 0 ? (
        <EmptyState title="No active listings" hint="This store has no items available right now." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3 mb-8">
          {s.listings.map((offer) => (
            <div key={offer.vendorProductId} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-3.5">
              <Link
                to={`/products/${offer.productId}`}
                className="block font-medium text-sm text-[var(--pckal-text-primary)] hover:text-[#9929EA] transition-colors"
              >
                {offer.productName}
              </Link>
              <div className="font-mono text-[10px] text-[var(--pckal-text-muted)] mb-2">
                {[offer.brand, offer.modelNumber, offer.vendorSku].filter(Boolean).join(' · ')}
              </div>
              <OfferCard offer={offer} />
            </div>
          ))}
        </div>
      )}

      <h2 className="text-sm font-semibold text-[var(--pckal-text-secondary)] mb-3">
        Store reviews ({(reviews.data ?? []).length}) <DbBadge obj="Reviews" className="ml-2 align-middle" />
      </h2>
      {reviews.loading ? (
        <SkeletonRows rows={3} cols={1} />
      ) : (reviews.data ?? []).length === 0 ? (
        <div className="text-xs text-[var(--pckal-text-muted)]">No reviews for this store yet.</div>
      ) : (
        <div className="space-y-3">
          {(reviews.data ?? []).map((r) => (
            <div key={r.id} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[var(--pckal-text-secondary)]">{r.userName}</span>
                  {r.sellerRating != null && <RatingStars value={r.sellerRating} size={11} label={`${r.userName} seller rating`} />}
                </div>
                <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
              </div>
              <div className="text-[var(--pckal-text-muted)] mt-0.5">on {r.productName}</div>
              {r.comment && <p className="text-[var(--pckal-text-secondary)] mt-1.5">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}