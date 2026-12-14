/*
    File: frontend/src/pages/customer/CartPage.tsx
    Target Object(s): GET /api/cart, PATCH /api/cart/items/:id, DELETE /api/cart/items/:id
    Description: Two-column vendor-grouped shopping cart with sticky order summary, regular/promo breakdown, stock & inactive-listing guards, and accessible live announcements.
    Prerequisites: frontend/src/api/api-endpoints.ts cartApi, notifyCartChanged, formatPHP
*/

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Box, Minus, Plus, ShoppingCart, Store, Trash2 } from 'lucide-react';
import { cartApi } from '../../api/api-endpoints';
import { notifyCartChanged } from '../../api/api-client';
import { useApi } from '../../hooks/useApi';
import { formatPHP, productDisplayName } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { CartItemDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

function CartRow({
  item,
  onOptimisticQty,
  onClearOverride,
  onRefresh,
  onAnnounce,
}: {
  item: CartItemDto;
  onOptimisticQty: (cartItemId: number, nextQty: number) => void;
  onClearOverride: (cartItemId: number) => void;
  onRefresh: () => void;
  onAnnounce: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const promoActive = item.discountPerUnit > 0;
  const inactive = item.listingStatus !== 'active';
  const exceedsStock = item.quantity > item.quantityOnHand;
  const atMaxStock = item.quantityOnHand <= 0 || item.quantity >= item.quantityOnHand;
  const displayName = productDisplayName(item.brand, item.productName);

  const setQty = async (qty: number) => {
    if (qty < 1 || busy) return;
    onOptimisticQty(item.cartItemId, qty);
    setBusy(true);
    try {
      const updated = await cartApi.updateItem(item.cartItemId, qty);
      notifyCartChanged();
      onAnnounce(`Updated ${displayName} quantity to ${qty}. Cart total ${formatPHP(updated.grandTotal)}.`);
      onRefresh();
    } catch (err) {
      onClearOverride(item.cartItemId);
      toastError(err, 'Could not update quantity.');
    } finally {
      onClearOverride(item.cartItemId);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await cartApi.removeItem(item.cartItemId);
      onClearOverride(item.cartItemId);
      notifyCartChanged();
      onAnnounce(`Removed ${displayName} from cart. Cart total ${formatPHP(updated.grandTotal)}.`);
      onRefresh();
      showToast('success', 'Item removed from cart.');
    } catch (err) {
      toastError(err, 'Could not remove item.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-3.5">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-12 h-12 rounded-lg pckal-pcb-grid ring-1 ring-[var(--pckal-border-1)] flex items-center justify-center flex-none">
          <Box className="w-5 h-5 text-[var(--pckal-accent-text)]" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-[var(--pckal-text-primary)] leading-snug">{displayName}</div>
          <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono">{item.vendorSku}</span>
            <span>·</span>
            {promoActive ? (
              <>
                <span className="line-through font-mono">{formatPHP(item.regularPrice)}</span>
                <span className="font-semibold text-[var(--pckal-gold-text)] font-mono">
                  {formatPHP(item.effectivePrice)}
                </span>
                <span className="text-[var(--pckal-emerald-text)] font-medium">
                  (−{formatPHP(item.discountPerUnit)}/unit)
                </span>
              </>
            ) : (
              <span className="font-mono">{formatPHP(item.regularPrice)} each</span>
            )}
          </div>
          {(inactive || exceedsStock) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--pckal-danger-text)] font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {inactive && <span>Listing is {item.listingStatus} — remove before checkout.</span>}
              {exceedsStock && (
                <span>
                  Requested {item.quantity}, only {item.quantityOnHand} available.
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 pl-0">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setQty(item.quantity - 1)}
            disabled={busy || item.quantity <= 1}
            className="w-7 h-7 rounded-md bg-[var(--pckal-surface-2)] hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            aria-label={`Decrease quantity of ${displayName}`}
          >
            <Minus className="w-3 h-3" aria-hidden="true" />
          </button>
          <span className="w-7 text-center font-mono text-xs tabular-nums">{item.quantity}</span>
          <button
            type="button"
            onClick={() => setQty(item.quantity + 1)}
            disabled={busy || atMaxStock}
            className="w-7 h-7 rounded-md bg-[var(--pckal-surface-2)] hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            aria-label={`Increase quantity of ${displayName}`}
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>

        <div className="min-w-[4.5rem] sm:w-24 text-right font-mono tabular-nums text-sm font-semibold text-[var(--pckal-text-primary)]">
          {formatPHP(item.lineTotal)}
        </div>

        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="p-1.5 rounded-md text-[var(--pckal-text-muted)] hover:text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-hover)] disabled:opacity-40"
          aria-label={`Remove ${displayName} from cart`}
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function CartPage() {
  const navigate = useNavigate();
  const cart = useApi(() => cartApi.get(), []);
  const [qtyOverrides, setQtyOverrides] = useState<Record<number, number>>({});
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const rawData = cart.data;

  const handleOptimisticQty = (cartItemId: number, nextQty: number) => {
    setQtyOverrides((prev) => ({ ...prev, [cartItemId]: nextQty }));
  };

  const clearOverride = (cartItemId: number) => {
    setQtyOverrides((prev) => {
      if (!(cartItemId in prev)) return prev;
      const copy = { ...prev };
      delete copy[cartItemId];
      return copy;
    });
  };

  const summary = useMemo(() => {
    if (!rawData) return null;
    let regularSubtotal = 0;
    let totalSavings = 0;
    let grandTotal = 0;
    let itemCount = 0;
    let hasBlockingIssue = false;

    const groups = rawData.groups.map((group) => {
      let subtotal = 0;
      const items = group.items.map((item) => {
        const qty = qtyOverrides[item.cartItemId] ?? item.quantity;
        const lineTotal = item.effectivePrice * qty;
        regularSubtotal += item.regularPrice * qty;
        totalSavings += item.discountPerUnit * qty;
        subtotal += lineTotal;
        itemCount += qty;
        if (item.listingStatus !== 'active' || qty > item.quantityOnHand) {
          hasBlockingIssue = true;
        }
        return { ...item, quantity: qty, lineTotal };
      });
      grandTotal += subtotal;
      return { ...group, items, subtotal };
    });

    return {
      ...rawData,
      groups,
      regularSubtotal: Number(regularSubtotal.toFixed(2)),
      totalSavings: Number(totalSavings.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2)),
      itemCount,
      hasBlockingIssue,
    };
  }, [rawData, qtyOverrides]);

  return (
    <div className="pckal-view-enter max-w-4xl mx-auto px-4 lg:px-6 py-6">
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Shopping cart</h1>
        <DbBadge obj="Cart_Items" />
      </div>

      {cart.loading && !rawData ? (
        <SkeletonRows rows={5} cols={4} />
      ) : cart.error && !rawData ? (
        <ErrorState error={cart.error} onRetry={cart.refetch} />
      ) : !summary || summary.itemCount === 0 ? (
        <EmptyState
          title="Your cart is empty"
          hint="Browse the catalog and add components from any vendor."
          action={
            <Link
              to="/catalog"
              className="inline-flex items-center px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
            >
              Browse catalog
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
          {/* Vendor-grouped product column */}
          <div className="space-y-4">
            {summary.groups.map((group) => (
              <section
                key={group.vendorId}
                className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden"
              >
                <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="w-4 h-4 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
                    <Link
                      to={`/vendors/${group.vendorId}`}
                      className="text-sm font-semibold text-[var(--pckal-text-primary)] hover:text-[var(--pckal-accent-text)] truncate"
                    >
                      {group.vendorName}
                    </Link>
                    <Badge tone="slate">Suborder on checkout</Badge>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--pckal-text-muted)]">
                    {formatPHP(group.subtotal)}
                  </span>
                </div>
                <div className="divide-y divide-[var(--pckal-border-1)]">
                  {group.items.map((item) => (
                    <CartRow
                      key={item.cartItemId}
                      item={item}
                      onOptimisticQty={handleOptimisticQty}
                      onClearOverride={clearOverride}
                      onRefresh={cart.refetch}
                      onAnnounce={setLiveAnnouncement}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Sticky order summary column */}
          <aside className="lg:sticky lg:top-[calc(var(--pckal-header-h)+1rem)] bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Order summary</h2>
              <span className="text-[11px] text-[var(--pckal-text-muted)]">
                {summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-[var(--pckal-text-secondary)]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatPHP(summary.regularSubtotal)}</span>
              </div>
              {summary.totalSavings > 0 && (
                <div className="flex items-center justify-between text-[var(--pckal-emerald-text)] font-medium">
                  <span>Promo savings</span>
                  <span className="font-mono tabular-nums">−{formatPHP(summary.totalSavings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-[var(--pckal-text-muted)]">
                <span>Shipping</span>
                <span>Calculated per vendor</span>
              </div>
            </div>

            <div className="border-t border-dashed border-[var(--pckal-border-1)] pt-3 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-[var(--pckal-text-primary)]">Total</span>
              <span className="text-lg font-bold font-mono tabular-nums text-[var(--pckal-text-primary)]">
                {formatPHP(summary.grandTotal)}
              </span>
            </div>

            {summary.hasBlockingIssue && (
              <div
                role="alert"
                className="text-[11px] text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2"
              >
                Resolve inactive or out-of-stock items before proceeding to checkout.
              </div>
            )}

            <button
              type="button"
              disabled={summary.hasBlockingIssue}
              onClick={() => navigate('/checkout')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#9929EA] text-white text-sm font-semibold hover:bg-[#8a1fd4] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              <span>Proceed to checkout</span>
            </button>

            <div className="text-[11px] text-[var(--pckal-text-muted)] text-center">
              Split into {summary.groups.length} vendor suborder{summary.groups.length === 1 ? '' : 's'} at checkout.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
