/*
    File: frontend/src/components/domain/OfferCard.tsx
    Target Object(s): UI module for per-vendor listing offers on product detail and vendor storefront
    Description: Vendor offer card showing vw_vendor_listing_pricing data including promotional price, fn_calculate_promotional_price footer badge, best-price emphasis, stock badge, optional vendor rating (never fabricated), and duplicate-guarded add-to-cart action.
    Prerequisites: frontend/src/types/api.types.ts offer DTO, /api/cart/items endpoint
*/

import { useRef, useState, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { Badge, StockBadge } from '../ui/StatusBadge';
import { DbBadge } from '../ui/DbBadge';
import { RatingStars } from './RatingStars';
import type { OfferDto } from '../../types/api.types';
import { formatPHP } from '../../api/dto-mappers';
import { cartApi } from '../../api/api-endpoints';
import { notifyCartChanged } from '../../api/api-client';
import { showToast, toastError } from '../ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export function OfferCard({
  offer,
  best = false,
  vendorRating,
  heading,
  subtitle,
  onAdded,
}: {
  offer: OfferDto;
  best?: boolean;
  vendorRating?: { average: number | null; count: number };
  heading?: ReactNode;
  subtitle?: ReactNode;
  onAdded?: () => void;
}) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  const outOfStock = offer.quantityOnHand <= 0;
  const isCustomer = isAuthenticated && user?.activeRole === 'customer';
  const rating = vendorRating ?? offer.vendorRating;

  const handleAdd = async () => {
    if (addingRef.current || outOfStock) return;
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
      await cartApi.addItem(offer.vendorProductId, 1);
      notifyCartChanged();
      showToast('success', `Added ${offer.vendorSku} to cart.`);
      onAdded?.();
    } catch (err) {
      toastError(err, 'Could not add item to cart.');
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  };

  return (
    <div
      className={`rounded-lg ring-1 p-3 transition-shadow ${
        best
          ? 'bg-gradient-to-br from-[var(--pckal-surface-1)] to-[var(--pckal-purple-soft-bg)]/35 ring-[#9929EA]/55 pckal-glow-purple'
          : 'bg-[var(--pckal-surface-1)] ring-[var(--pckal-border-1)]'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {heading ?? <span className="text-sm font-medium text-[var(--pckal-text-primary)]">{offer.vendorName}</span>}
            {best && (
              <Badge tone="indigo">
                <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Best price</span>
              </Badge>
            )}
          </div>
          {subtitle && <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">{subtitle}</div>}
          {rating && rating.count > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              <RatingStars
                value={rating.average ?? 0}
                size={11}
                label={`${offer.vendorName} seller rating`}
              />
              <span className="text-[11px] text-[var(--pckal-text-muted)]">
                {rating.average?.toFixed(1)} ({rating.count})
              </span>
            </div>
          )}
          <div className="font-mono text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{offer.vendorSku}</div>
        </div>
        <div className="text-right flex-none">
          {offer.hasPromotion && (
            <div className="text-[11px] font-mono tabular-nums text-[var(--pckal-text-muted)] line-through">
              {formatPHP(offer.regularPrice)}
            </div>
          )}
          <div
            className={`text-sm font-bold font-mono tabular-nums ${
              offer.hasPromotion ? 'text-[var(--pckal-gold-text)]' : 'text-[var(--pckal-text-primary)]'
            }`}
          >
            {formatPHP(offer.effectivePrice)}
          </div>
          <StockBadge qty={offer.quantityOnHand} threshold={offer.lowStockThreshold} className="mt-1" />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-[var(--pckal-border-1)] flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-[var(--pckal-text-muted)] min-w-0">
          {offer.hasPromotion && offer.promotion && (
            <span>
              {offer.promotion.type === 'percentage' ? `${offer.promotion.value}%` : formatPHP(offer.promotion.value)} off · ends{' '}
              {offer.promotion.endDate}
            </span>
          )}
          <DbBadge obj="fn_calculate_promotional_price" />
        </div>
        <button
          type="button"
          disabled={outOfStock || adding || (isAuthenticated && !isCustomer)}
          aria-busy={adding || undefined}
          title={isAuthenticated && !isCustomer ? 'Switch to Customer role to add items to cart' : undefined}
          onClick={handleAdd}
          className="text-xs px-3 py-1.5 rounded-md bg-[#9929EA] text-white font-medium hover:bg-[#8a1fd4] disabled:bg-[#9929EA]/30 disabled:cursor-not-allowed"
        >
          {outOfStock ? 'Out of stock' : adding ? 'Adding…' : 'Add to cart'}
        </button>
      </div>
    </div>
  );
}
