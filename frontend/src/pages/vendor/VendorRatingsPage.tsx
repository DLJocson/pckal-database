/*
    File: frontend/src/pages/vendor/VendorRatingsPage.tsx
    Target Object(s): GET /api/vendor/me, GET /api/vendors/:id/reviews
    Description: Vendor ratings page — resolves the vendor id from /api/vendor/me, then lists all customer reviews of this store with product rating, seller rating, comment, and date.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi/catalogApi.vendorReviews, RatingStars.tsx
*/

import { vendorApi, catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { RatingStars } from '../../components/domain/RatingStars';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { DbBadge } from '../../components/ui/DbBadge';

export function VendorRatingsPage() {
  const me = useApi(() => vendorApi.getMe(), []);
  const vendorId = me.data?.id ?? null;
  const reviews = useApi(
    () => (vendorId != null ? catalogApi.vendorReviews(vendorId) : Promise.resolve([])),
    [vendorId],
  );
  const list = reviews.data ?? [];
  const loadError = me.error ?? reviews.error;
  const retryLoad = me.error ? me.refetch : reviews.refetch;

  return (
    <div className="pckal-view-enter max-w-4xl mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Customer ratings
          <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
            <DbBadge obj="vw_vendor_ratings" />
            <DbBadge obj="Reviews" />
          </span>
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Reviews left by verified buyers of {me.data?.storeName ?? 'your store'}.
        </p>
      </div>

      {me.loading || reviews.loading ? (
        <SkeletonRows rows={5} cols={2} />
      ) : loadError ? (
        <ErrorState error={loadError} onRetry={retryLoad} />
      ) : list.length === 0 ? (
        <EmptyState title="No reviews yet" hint="Reviews appear after customers receive and review their orders." />
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <div key={r.id} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-[var(--pckal-text-primary)]">{r.userName}</span>
                  <span className="text-[11px] text-[var(--pckal-text-muted)]">on {r.productName}</span>
                </div>
                <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
                  Product <RatingStars value={r.productRating} size={12} />
                </span>
                {r.sellerRating != null && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
                    Seller <RatingStars value={r.sellerRating} size={12} />
                  </span>
                )}
              </div>
              {r.comment && <p className="text-sm text-[var(--pckal-text-secondary)] mt-2">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}