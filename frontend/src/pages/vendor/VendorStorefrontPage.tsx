/*
    File: frontend/src/pages/vendor/VendorStorefrontPage.tsx
    Target Object(s): GET /api/vendors/:id/storefront, GET /api/vendors/:id/reviews
    Description: Public & workspace vendor storefront page (max-w-[1200px]) — store identity card, aggregate seller rating & sales stats, flat OfferCard listings grid (no card-inside-card nesting or duplicate product titles), and store reviews.
    Prerequisites: frontend/src/api/api-endpoints.ts catalogApi.storefront/vendorReviews, OfferCard.tsx, RatingStars.tsx
*/

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, Phone, Search, Store } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP, productDisplayName } from '../../api/dto-mappers';
import { OfferCard } from '../../components/domain/OfferCard';
import { RatingStars } from '../../components/domain/RatingStars';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState, ProductCardSkeletonGrid, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import { getInputClassName } from '../../components/ui/FormField';

export function VendorStorefrontPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const vendorId = id ? Number(id) : (user?.vendorId ?? 0);
  const validId = Number.isInteger(vendorId) && vendorId > 0;

  const storefront = useApi(
    () => (validId ? catalogApi.storefront(vendorId) : Promise.reject(new Error('Invalid vendor ID'))),
    [vendorId, validId],
  );
  const reviews = useApi(
    () => (validId ? catalogApi.vendorReviews(vendorId) : Promise.resolve([])),
    [vendorId, validId],
  );

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'price_asc' | 'price_desc'>('name');
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);

  const s = storefront.data;

  const filteredListings = useMemo(() => {
    const items = s?.listings ?? [];
    const q = search.trim().toLowerCase();
    const list = items.filter((offer) => {
      if (onSaleOnly && !offer.hasPromotion) return false;
      if (inStockOnly && offer.quantityOnHand <= 0) return false;
      if (!q) return true;
      return (
        offer.productName.toLowerCase().includes(q) ||
        offer.brand.toLowerCase().includes(q) ||
        offer.vendorSku.toLowerCase().includes(q) ||
        (offer.modelNumber?.toLowerCase().includes(q) ?? false)
      );
    });
    list.sort((a, b) => {
      if (sortBy === 'price_asc') return a.effectivePrice - b.effectivePrice;
      if (sortBy === 'price_desc') return b.effectivePrice - a.effectivePrice;
      return productDisplayName(a.brand, a.productName).localeCompare(productDisplayName(b.brand, b.productName));
    });
    return list;
  }, [s?.listings, search, sortBy, onSaleOnly, inStockOnly]);

  if (storefront.loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
        <ProductCardSkeletonGrid count={6} gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" />
      </div>
    );
  }
  if (storefront.error || !s) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={storefront.error ?? new Error('Storefront not found')} onRetry={validId ? storefront.refetch : undefined} />
      </div>
    );
  }

  const v = s.vendor;
  const reviewList = reviews.data ?? [];

  const activeFilters: ActiveFilterChip[] = [];
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  if (onSaleOnly) {
    activeFilters.push({ key: 'sale', label: 'On sale', onClear: () => setOnSaleOnly(false) });
  }
  if (inStockOnly) {
    activeFilters.push({ key: 'stock', label: 'In stock', onClear: () => setInStockOnly(false) });
  }
  const clearFilters = () => {
    setSearch('');
    setOnSaleOnly(false);
    setInStockOnly(false);
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center flex-none">
              <Store className="w-7 h-7 text-white" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[var(--pckal-text-primary)]">{v.storeName}</h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <StatusBadge status={v.status} />
                {s.rating.sellerRatingCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pckal-text-muted)]">
                    <RatingStars
                      value={s.rating.averageSellerRating ?? 0}
                      size={12}
                      label={`${v.storeName} seller rating`}
                    />
                    {s.rating.averageSellerRating?.toFixed(1)} ({s.rating.sellerRatingCount} reviews)
                  </span>
                ) : (
                  <span className="text-xs text-[var(--pckal-text-muted)]">No seller reviews yet</span>
                )}
                <DbBadge obj="vw_vendor_ratings" />
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-[var(--pckal-text-muted)] font-mono tabular-nums">
            <div>{s.sales.completedSuborders} completed suborders</div>
            <div>
              {s.sales.unitsSold} units sold ·{' '}
              <span className="font-semibold text-[var(--pckal-gold-text)]">{formatPHP(s.sales.netSales)}</span> net
            </div>
            <div className="mt-1">
              <DbBadge obj="vw_vendor_sales_summary" />
            </div>
          </div>
        </div>
        {v.description && <p className="text-sm text-[var(--pckal-text-secondary)] mt-4">{v.description}</p>}
        <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-[11px] text-[var(--pckal-text-muted)]">
          {v.address && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" aria-hidden="true" /> {v.address}
            </span>
          )}
          {v.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3 h-3" aria-hidden="true" /> {v.phone}
            </span>
          )}
        </div>
      </div>

      {/* Storefront Listings */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-semibold text-[var(--pckal-text-secondary)] flex items-center gap-2">
          <span>
            Listings ({filteredListings.length}
            {filteredListings.length !== s.listings.length ? ` of ${s.listings.length}` : ''})
          </span>
          <DbBadge obj="vw_vendor_listing_pricing" />
        </h2>
        {s.listings.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search storefront listings"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product or SKU…"
                className={getInputClassName({ className: '!pl-8 !py-1 !text-xs' })}
              />
            </div>
            <select
              aria-label="Sort storefront listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className={getInputClassName({ className: '!w-auto !py-1 !text-xs' })}
            >
              <option value="name">Sort: Name</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button
              type="button"
              aria-pressed={onSaleOnly}
              onClick={() => setOnSaleOnly((v0) => !v0)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium ring-1 ${
                onSaleOnly
                  ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                  : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)]'
              }`}
            >
              On sale
            </button>
            <button
              type="button"
              aria-pressed={inStockOnly}
              onClick={() => setInStockOnly((v0) => !v0)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium ring-1 ${
                inStockOnly
                  ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                  : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)]'
              }`}
            >
              In stock
            </button>
          </div>
        )}
      </div>

      {s.listings.length > 0 && (
        <ActiveFilterBar
          filters={activeFilters}
          onClearAll={clearFilters}
          showingCount={filteredListings.length}
          totalCount={s.listings.length}
          itemLabel="listings"
          className="mb-3"
        />
      )}

      {s.listings.length === 0 ? (
        <EmptyState title="No active listings" hint="This store has no items available right now." />
      ) : filteredListings.length === 0 ? (
        <EmptyState title="No listings match" hint="Try adjusting your search or filter toggles." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {filteredListings.map((offer) => {
            const title = productDisplayName(offer.brand, offer.productName);
            return (
              <OfferCard
                key={offer.vendorProductId}
                offer={offer}
                heading={
                  <Link
                    to={`/products/${offer.productId}`}
                    className="text-sm font-semibold text-[var(--pckal-text-primary)] hover:text-[var(--pckal-accent-text)] transition-colors"
                  >
                    {title}
                  </Link>
                }
                subtitle={offer.modelNumber ? `Model ${offer.modelNumber}` : undefined}
              />
            );
          })}
        </div>
      )}

      {/* Store Reviews */}
      <h2 className="text-sm font-semibold text-[var(--pckal-text-secondary)] mb-3 flex items-center gap-2">
        <span>Store reviews ({reviewList.length})</span>
        <DbBadge obj="Reviews" />
      </h2>
      {reviews.loading ? (
        <SkeletonRows rows={3} cols={1} />
      ) : reviews.error ? (
        <ErrorState error={reviews.error} onRetry={reviews.refetch} />
      ) : reviewList.length === 0 ? (
        <div className="text-xs text-[var(--pckal-text-muted)]">No reviews for this store yet.</div>
      ) : (
        <div className="space-y-3">
          {reviewList.map((r) => (
            <div
              key={r.id}
              className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-3.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-semibold text-[var(--pckal-text-primary)]">{r.userName}</span>
                  <span className="inline-flex items-center gap-1 text-[var(--pckal-text-muted)]">
                    <span>Product:</span>
                    <RatingStars value={r.productRating} size={11} label={`${r.userName} product rating`} />
                  </span>
                  {r.sellerRating != null && (
                    <span className="inline-flex items-center gap-1 text-[var(--pckal-text-muted)]">
                      <span>Seller:</span>
                      <RatingStars value={r.sellerRating} size={11} label={`${r.userName} seller rating`} />
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[var(--pckal-text-muted)]">{formatDate(r.createdAt)}</span>
              </div>
              <div className="text-[var(--pckal-text-muted)] mt-1">
                on{' '}
                <Link to={`/products/${r.productId}`} className="text-[var(--pckal-accent-text)] hover:underline">
                  {r.productName}
                </Link>
              </div>
              {r.comment && <p className="text-[var(--pckal-text-secondary)] mt-1.5">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
