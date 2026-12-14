/*
    File: frontend/src/pages/customer/CartPage.tsx
    Target Object(s): GET /api/cart, PATCH /api/cart/items/:id, DELETE /api/cart/items/:id
    Description: Shopping cart page with items grouped by vendor, showing regular price, effective promo unit price, line subtotal, per-line available stock, quantity controls, and item removal.
    Prerequisites: frontend/src/api/api-endpoints.ts cartApi, formatPHP/lineSubtotal helpers
*/

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { cartApi } from '../../api/api-endpoints';
import { notifyCartChanged } from '../../api/api-client';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { showToast, toastError } from '../../components/ui/Toast';
import type { CartItemDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

function CartLine({
  item,
  refresh,
  onOptimisticQty,
}: {
  item: CartItemDto;
  refresh: () => void;
  onOptimisticQty: (cartItemId: number, nextQty: number, prevQty: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const promoActive = item.discountPerUnit > 0;
  const exceedsStock = item.quantity > item.quantityOnHand;
  const atMaxStock = item.quantityOnHand <= 0 || item.quantity >= item.quantityOnHand;

  const setQty = async (qty: number) => {
    if (qty < 1 || busy) return;
    const prevQty = item.quantity;
    onOptimisticQty(item.cartItemId, qty, prevQty);
    setBusy(true);
    try {
      await cartApi.updateItem(item.cartItemId, qty);
      notifyCartChanged();
      refresh();
    } catch (err) {
      onOptimisticQty(item.cartItemId, prevQty, qty);
      toastError(err, 'Could not update quantity.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await cartApi.removeItem(item.cartItemId);
      notifyCartChanged();
      refresh();
      showToast('success', 'Item removed from cart.');
    } catch (err) {
      toastError(err, 'Could not remove item.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr className="border-t border-[var(--pckal-border-1)]">
      <td className="px-3 py-3">
        <div className="text-sm font-medium text-[var(--pckal-text-primary)]">
          {item.brand} {item.productName}
        </div>
        <div className="font-mono text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{item.vendorSku}</div>
        {item.listingStatus !== 'active' && (
          <div className="text-[10px] text-[var(--pckal-danger-text)] mt-0.5">Listing is {item.listingStatus}</div>
        )}
      </td>
      <td className="px-3 py-3 text-center font-mono text-[11px] text-[var(--pckal-text-muted)]">{item.quantity}</td>
      <td className="px-3 py-3 text-right">
        <div className="font-mono text-xs">
          {promoActive ? (
            <>
              <span className="text-[var(--pckal-text-muted)] line-through mr-1.5">{formatPHP(item.regularPrice)}</span>
              <span className="text-[var(--pckal-gold-text)] font-semibold">{formatPHP(item.effectivePrice)}</span>
            </>
          ) : (
            <span>{formatPHP(item.regularPrice)}</span>
          )}
        </div>
        {promoActive && (
          <div className="text-[10px] text-[var(--pckal-gold-text)]">-{formatPHP(item.discountPerUnit)} off per unit</div>
        )}
      </td>
      <td className="px-3 py-3 text-right font-mono font-semibold text-[var(--pckal-text-primary)]">
        {formatPHP(item.lineTotal)}
      </td>
      <td className="px-3 py-3 text-center">
        <div className={`text-[11px] font-mono ${exceedsStock ? 'text-[var(--pckal-danger-text)]' : 'text-[var(--pckal-text-muted)]'}`}>
          {item.quantityOnHand}
        </div>
        {exceedsStock && <div className="text-[10px] text-[var(--pckal-danger-text)]">Insufficient stock</div>}
      </td>
      <td className="px-3 py-3 text-center">
        <div className="inline-flex items-center gap-1">
          <button
            onClick={() => setQty(item.quantity - 1)}
            disabled={busy || item.quantity <= 1}
            className="w-6 h-6 rounded bg-[var(--pckal-surface-2)] hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-primary)] disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="w-3 h-3 mx-auto" />
          </button>
          <span className="w-7 text-center font-mono text-xs">{item.quantity}</span>
          <button
            onClick={() => setQty(item.quantity + 1)}
            disabled={busy || atMaxStock}
            className="w-6 h-6 rounded bg-[var(--pckal-surface-2)] hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-primary)] disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="w-3 h-3 mx-auto" />
          </button>
        </div>
      </td>
      <td className="px-3 py-3 text-right">
        <button
          onClick={remove}
          disabled={busy}
          className="text-[var(--pckal-text-muted)] hover:text-[var(--pckal-danger-text)]"
          aria-label="Remove item"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );
}

export function CartPage() {
  const navigate = useNavigate();
  const cart = useApi(() => cartApi.get(), []);
  const [qtyOverrides, setQtyOverrides] = useState<Record<number, number>>({});
  const rawData = cart.data;

  const handleOptimisticQty = (cartItemId: number, nextQty: number) => {
    setQtyOverrides((prev) => ({ ...prev, [cartItemId]: nextQty }));
  };

  const syncCart = () => {
    cart.refetch();
  };

  const data = rawData
    ? (() => {
        let grandTotal = 0;
        let itemCount = 0;
        const groups = rawData.groups.map((group) => {
          let subtotal = 0;
          const items = group.items.map((item) => {
            const qty = qtyOverrides[item.cartItemId] ?? item.quantity;
            const lineTotal = item.effectivePrice * qty;
            subtotal += lineTotal;
            itemCount += qty;
            return { ...item, quantity: qty, lineTotal };
          });
          grandTotal += subtotal;
          return { ...group, items, subtotal };
        });
        return { ...rawData, groups, subtotal: grandTotal, grandTotal, itemCount };
      })()
    : null;

  const groups = data?.groups ?? [];

  return (
    <div className="pckal-view-enter max-w-6xl mx-auto px-4 lg:px-6 py-6">
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-5">
        Shopping cart
        <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
          <DbBadge obj="Shopping_Carts" />
          <DbBadge obj="Cart_Items" />
        </span>
      </h1>

      {cart.loading && !rawData ? (
        <SkeletonRows rows={5} cols={6} />
      ) : cart.error && !rawData ? (
        <ErrorState error={cart.error} onRetry={cart.refetch} />
      ) : !data || data.itemCount === 0 ? (
        <EmptyState
          title="Your cart is empty"
          hint="Browse the catalog and add components from any vendor."
          action={
            <Link to="/catalog" className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
              Browse catalog
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.vendorId} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--pckal-text-primary)]">{group.vendorName}</span>
                <span className="text-[11px] text-[var(--pckal-text-muted)] font-mono">
                  {group.items.length} item(s) · {formatPHP(group.subtotal)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs">
                  <thead>
                    <tr className="text-left text-[11px] text-[var(--pckal-text-muted)]">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 font-semibold text-center">Qty</th>
                      <th className="px-3 py-2 font-semibold text-right">Unit price</th>
                      <th className="px-3 py-2 font-semibold text-right">Subtotal</th>
                      <th className="px-3 py-2 font-semibold text-center">In stock</th>
                      <th className="px-3 py-2 font-semibold text-center">Edit</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => (
                      <CartLine
                        key={item.cartItemId}
                        item={item}
                        refresh={syncCart}
                        onOptimisticQty={handleOptimisticQty}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
            <div className="text-xs text-[var(--pckal-text-muted)]">
              <ShoppingCart className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              {data.itemCount} item(s) across {groups.length} vendor group(s)
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[11px] text-[var(--pckal-text-muted)]">Grand total</div>
                <div className="text-lg font-bold font-mono text-[var(--pckal-text-primary)]">{formatPHP(data.grandTotal)}</div>
                <div className="text-[10px] text-[var(--pckal-text-muted)]">Shipping computed at checkout.</div>
              </div>
              <button
                onClick={() => navigate('/checkout')}
                className="px-5 py-2.5 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
              >
                Proceed to checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}