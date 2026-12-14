/*
    File: frontend/src/components/domain/OfferCard.tsx
    Target Object(s): UI module for per-vendor listing offers on product detail (store name, SKU, price, promo badge, stock, add-to-cart)
    Description: Vendor offer card showing vw_vendor_listing_pricing data including promotional price, low-stock indicator, and the add-to-cart action.
    Prerequisites: frontend/src/types/api.types.ts offer DTO, /api/cart/items endpoint
*/

import { useState } from 'react';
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
  onAdded,
}: {
  offer: OfferDto;
  best?: boolean;
  vendorRating?: { average: number | null; count: number };
  onAdded?: () => void;
}) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const outOfStock = offer.quantityOnHand <= 0;

  const handleAdd = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setAdding(true);
    try {
      await cartApi.addItem(offer.vendorProductId, 1);
      notifyCartChanged();
      showToast('success', `Added ${offer.vendorSku} to cart.`);
      onAdded?.();
    } catch (err) {
      toastError(err, 'Could not add item to cart.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className={`bg-[var(--pckal-surface-1)] rounded-lg ring-1 p-3 ${best ? 'ring-[#9929EA]/40' : 'ring-[var(--pckal-border-1)]'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-medium text-[var(--pckal-text-primary)]">{offer.vendorName}</span>
            {best && <Badge tone="indigo">Best price</Badge>}
          </div>
          {vendorRating && vendorRating.count > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              <RatingStars value={Math.round(vendorRating.average ?? 0)} size={11} />
              <span className="text-[11px] text-[var(--pckal-text-muted)]">
                {vendorRating.average?.toFixed(1)} ({vendorRating.count})
              </span>
            </div>
          )}
          <div className="font-mono text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{offer.vendorSku}</div>
        </div>
        <div className="text-right flex-none">
          {offer.hasPromotion && (
            <div className="text-[11px] text-[var(--pckal-text-muted)] line-through">{formatPHP(offer.regularPrice)}</div>
          )}
          <div className={`text-sm font-bold ${offer.hasPromotion ? 'text-[var(--pckal-gold-text)]' : 'text-[var(--pckal-text-primary)]'}`}>
            {formatPHP(offer.effectivePrice)}
          </div>
          <StockBadge qty={offer.quantityOnHand} threshold={offer.lowStockThreshold} />
        </div>
      </div>
      <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-[var(--pckal-border-1)]">
        <span className="text-[11px] text-[var(--pckal-text-muted)]">
          {offer.hasPromotion && offer.promotion
            ? `${offer.promotion.type === 'percentage' ? `${offer.promotion.value}%` : formatPHP(offer.promotion.value)} off · ends ${offer.promotion.endDate}`
            : ''}
          {offer.hasPromotion && <DbBadge obj="fn_calculate_promotional_price" className="ml-1.5" />}
        </span>
        <button
          type="button"
          disabled={outOfStock || adding}
          onClick={handleAdd}
          className="text-xs px-3 py-1.5 rounded-md bg-[#9929EA] text-white font-medium hover:bg-[#8a1fd4] disabled:bg-[#9929EA]/30 disabled:cursor-not-allowed"
        >
          {outOfStock ? 'Out of stock' : adding ? 'Adding…' : 'Add to cart'}
        </button>
      </div>
    </div>
  );
}