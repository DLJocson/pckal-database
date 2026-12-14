/*
    File: frontend/src/pages/vendor/VendorRatingsPage.tsx
    Target Object(s): GET /api/vendor/me, GET /api/vendor/sales-summary, GET /api/vendors/:id/reviews
    Description: Vendor ratings page (max-w-[1200px]) — authoritative aggregate seller rating summary (avgSellerRating, RatingStars, sellerRatingCount) plus verified customer review cards with product links and rating filters.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi/catalogApi, RatingStars.tsx
*/

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { catalogApi, vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../api/dto-mappers';
import { RatingStars } from '../../components/domain/RatingStars';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { DbBadge } from '../../components/ui/DbBadge';
import { getInputClassName } from '../../components/ui/FormField';

export function VendorRatingsPage() {
  const { user } = useAuth();
  const me = useApi(() => vendorApi.getMe(), []);
  const sales = useApi(() => vendorApi.salesSummary(), []);
  const vendorId = user?.vendorId ?? me.data?.id ?? null;
  const reviews = useApi(
    () => (vendorId != null ? catalogApi.vendorReviews(vendorId) : Promise.resolve([])),
    [vendorId],
  );

  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');

  const list = reviews.data ?? [];
  const loadError = me.error ?? sales.error ?? reviews.error;
  const retryLoad = () => {
    if (me.error) me.refetch();
    if (sales.error) sales.refetch();
    if (reviews.error) reviews.refetch();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((r) => {
      const ratingForFilter = r.sellerRating ?? r.productRating;
      if (starFilter !== 'all' && ratingForFilter !== starFilter) return false;
      if (!q) return true;
      return (
        r.productName.toLowerCase().includes(q) ||
        r.userName.toLowerCase().includes(q) ||
        (r.comment?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [list, starFilter, search]);

  const avgSellerRating = sales.data?.avgSellerRating ?? null;
  const sellerRatingCount = sales.data?.sellerRatingCount ?? 0;

  const activeFilters: ActiveFilterChip[] = [];
  if (starFilter !== 'all') {
    activeFilters.push({ key: 'star', label: `${starFilter} ★`, onClear: () => setStarFilter('all') });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setStarFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Customer ratings</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Verified buyer reviews for {me.data?.storeName ?? 'your store'}.</span>
          <DbBadge obj="vw_vendor_ratings" />
          <DbBadge obj="Reviews" />
        </p>
      </div>

      {me.loading || sales.loading || reviews.loading ? (
        <SkeletonRows rows={5} cols={2} />
      ) : loadError ? (
        <ErrorState error={loadError} onRetry={retryLoad} />
      ) : (
        <>
          {/* Authoritative aggregate seller rating summary */}
          <div className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="text-3xl font-bold font-mono tabular-nums text-[var(--pckal-gold-text)]">
                {avgSellerRating != null ? avgSellerRating.toFixed(2) : '—'}
              </div>
              <div>
                <RatingStars
                  value={avgSellerRating ?? 0}
                  size={16}
                  label={`${me.data?.storeName ?? 'Store'} aggregate seller rating`}
                />
                <div className="text-xs text-[var(--pckal-text-muted)] mt-1">
                  {sellerRatingCount} verified seller rating{sellerRatingCount === 1 ? '' : 's'}
                </div>
              </div>
            </div>
            <div className="text-xs text-[var(--pckal-text-muted)] font-mono tabular-nums">
              {list.length} total product review{list.length === 1 ? '' : 's'}
            </div>
          </div>

          {list.length === 0 ? (
            <EmptyState
              title="No reviews yet"
              hint="Reviews appear after customers receive and review their orders."
            />
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter reviews by stars">
                  {(['all', 5, 4, 3, 2, 1] as const).map((star) => {
                    const active = starFilter === star;
                    return (
                      <button
                        key={star}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStarFilter(star)}
                        className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                          active
                            ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                            : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                        }`}
                      >
                        {star === 'all' ? `All (${list.length})` : `${star} ★`}
                      </button>
                    );
                  })}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search reviews"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product, reviewer, comment…"
                    className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
                  />
                </div>
              </div>

              <ActiveFilterBar
                filters={activeFilters}
                onClearAll={clearFilters}
                showingCount={filtered.length}
                totalCount={list.length}
                itemLabel="reviews"
                className="mb-4"
              />

              {filtered.length === 0 ? (
                <EmptyState title="No matching reviews" hint="Try another rating filter or search term." />
              ) : (
                <div className="space-y-3">
                  {filtered.map((r) => (
                    <div
                      key={r.id}
                      className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap text-sm">
                          <span className="font-semibold text-[var(--pckal-text-primary)]">{r.userName}</span>
                          <span className="text-xs text-[var(--pckal-text-muted)]">on</span>
                          <Link
                            to={`/products/${r.productId}`}
                            className="text-xs font-medium text-[var(--pckal-accent-text)] hover:underline"
                          >
                            {r.productName}
                          </Link>
                        </div>
                        <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 mt-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
                          <span>Product:</span>
                          <RatingStars value={r.productRating} size={12} label={`${r.userName} product rating`} />
                        </span>
                        {r.sellerRating != null && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
                            <span>Seller:</span>
                            <RatingStars value={r.sellerRating} size={12} label={`${r.userName} seller rating`} />
                          </span>
                        )}
                      </div>
                      {r.comment && <p className="text-sm text-[var(--pckal-text-secondary)] mt-2">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
