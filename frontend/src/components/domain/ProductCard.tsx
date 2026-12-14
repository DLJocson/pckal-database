/*
    File: frontend/src/components/domain/ProductCard.tsx
    Target Object(s): UI module for catalog/product grids (product visual, leaf category, name, specs, rating, pricing, comparison control)
    Description: Reusable product card displaying catalog fields and linking to the product detail page via stretched card link (no nested interactive elements). Supports an optional comparison toggle positioned inside the bottom-left of the .pckal-pcb-grid visual area.
    Prerequisites: frontend/src/types/api.types.ts, frontend/src/api/dto-mappers.ts, theme/tokens.css
*/

import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Box, Check, Cpu, Monitor, Tag } from 'lucide-react';
import type { ProductDto } from '../../types/api.types';
import { formatPHP, specChip } from '../../api/dto-mappers';
import { RatingStars } from './RatingStars';
import { StockBadge } from '../ui/StatusBadge';
import { DbBadge } from '../ui/DbBadge';

const TYPE_ICONS = { cpu: Cpu, gpu: Monitor, other: Box } as const;

export interface ProductCardCompareConfig {
  selected: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onToggle: () => void;
}

export function ProductCard({
  product,
  compare,
  footerAction,
}: {
  product: ProductDto;
  compare?: ProductCardCompareConfig;
  footerAction?: ReactNode;
}) {
  const location = useLocation();
  const best = product.offers[0];
  const hasPromo = Boolean(best?.hasPromotion);
  const totalStock = product.offers.reduce((s, o) => s + o.quantityOnHand, 0);
  const Icon = TYPE_ICONS[product.type] ?? Box;
  const displayName =
    product.brand && product.name.toLowerCase().startsWith(product.brand.toLowerCase())
      ? product.name
      : `${product.brand} ${product.name}`.trim();
  const linkState =
    location.pathname === '/catalog' ? { backTo: `${location.pathname}${location.search}` } : undefined;

  return (
    <article className="relative pckal-card-hover h-full text-left bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] hover:ring-[#9929EA]/50 focus-within:ring-2 focus-within:ring-[#9929EA] overflow-hidden group flex flex-col">
      <div className="pckal-pcb-grid h-32 flex items-center justify-center relative border-b border-[var(--pckal-border-1)] overflow-hidden">
        <Icon
          aria-hidden="true"
          className="w-9 h-9 text-[var(--pckal-text-muted)] group-hover:text-[var(--pckal-magenta-text)] group-hover:drop-shadow-[0_0_10px_rgba(255,95,207,0.55)] transition-all duration-300"
        />
        {hasPromo && (
          <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ring-1 bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)] ring-[var(--pckal-emerald-ring)]">
            <Tag className="w-2.5 h-2.5" aria-hidden="true" /> Promo
          </span>
        )}
        <DbBadge
          obj={best ? 'fn_calculate_promotional_price' : 'vw_product_catalog'}
          className="absolute top-2 right-2 z-[2]"
        />
        {compare && (
          <button
            type="button"
            disabled={compare.disabled}
            aria-pressed={compare.selected}
            aria-label={`${compare.selected ? 'Remove' : 'Add'} ${displayName} ${compare.selected ? 'from' : 'to'} comparison`}
            title={compare.disabled ? compare.disabledReason : undefined}
            onClick={(ev) => {
              ev.stopPropagation();
              compare.onToggle();
            }}
            className={`absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold ring-1 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              compare.selected
                ? 'bg-[#9929EA] text-white ring-[#9929EA] shadow-sm'
                : 'bg-[var(--pckal-surface-1)]/95 text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)] hover:text-[var(--pckal-text-primary)]'
            }`}
          >
            {compare.selected && <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />}
            <span>{compare.selected ? 'Selected' : 'Compare'}</span>
          </button>
        )}
      </div>

      <div className="p-3.5 flex-1 flex flex-col">
        <div className="text-[10px] font-medium text-[var(--pckal-text-muted)] mb-1">
          {product.categoryName}
        </div>
        <h3 className="text-sm font-semibold text-[var(--pckal-text-primary)] leading-snug">
          <Link
            to={`/products/${product.id}`}
            state={linkState}
            className="hover:text-[var(--pckal-accent-text)] focus:outline-none after:content-[''] after:absolute after:inset-0 after:z-[1]"
          >
            {displayName}
          </Link>
        </h3>
        {product.variant && <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">{product.variant}</div>}
        <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1.5 font-mono">{specChip(product)}</div>
        <div className="flex-1" />
        {product.rating.reviewCount > 0 ? (
          <div className="flex items-center gap-1 mt-2">
            <RatingStars
              value={product.rating.average ?? 0}
              size={11}
              label={`${displayName} product rating`}
            />
            <span className="text-[11px] text-[var(--pckal-text-muted)]">
              {product.rating.average?.toFixed(1)} ({product.rating.reviewCount})
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-[var(--pckal-text-muted)] mt-2">No reviews yet</div>
        )}
        <div className="mt-2.5 border-t border-dashed border-[var(--pckal-border-1)]" />
        <div className="mt-2.5 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {hasPromo && best && (
              <div className="text-[11px] font-mono tabular-nums text-[var(--pckal-text-muted)] line-through">
                {formatPHP(best.regularPrice)}
              </div>
            )}
            <div
              className={`text-[15px] font-bold font-mono tabular-nums ${
                hasPromo ? 'text-[var(--pckal-gold-text)]' : 'text-[var(--pckal-text-primary)]'
              }`}
            >
              {best ? formatPHP(best.effectivePrice) : '—'}
            </div>
            <div className="text-[10px] text-[var(--pckal-text-muted)] truncate">
              {product.offers.length > 1 ? `from ${product.offers.length} vendors` : best?.vendorName ?? 'No offers'}
            </div>
          </div>
          <div className="shrink-0">
            <StockBadge qty={totalStock} threshold={best?.lowStockThreshold ?? 5} />
          </div>
        </div>
        {footerAction && (
          <div className="relative z-10 mt-2.5 pt-2 border-t border-[var(--pckal-border-1)] flex items-center justify-between">
            {footerAction}
          </div>
        )}
      </div>
    </article>
  );
}
