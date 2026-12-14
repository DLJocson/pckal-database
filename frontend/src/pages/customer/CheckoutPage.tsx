/*
    File: frontend/src/pages/customer/CheckoutPage.tsx
    Target Object(s): GET /api/cart, GET /api/users/me (via AuthContext), POST /api/checkout
    Description: Checkout page showing the cart summary, a shipping-address field prefilled from the user profile, and payment-method selection (Credit / Debit Card, E-Wallet, Cash on Delivery). Submits to POST /api/checkout and renders the resulting order summary.
    Prerequisites: frontend/src/api/api-endpoints.ts cartApi/checkoutApi, PAYMENT_METHOD_LABELS
*/

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { cartApi, checkoutApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { ApiError, notifyCartChanged } from '../../api/api-client';
import type { CheckoutRequest, OrderSummaryDto, PaymentMethod } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

const PAYMENT_OPTIONS: { value: PaymentMethod; hint: string }[] = [
  { value: 'simulated_card', hint: 'Visa / Mastercard / debit — processed instantly' },
  { value: 'simulated_ewallet', hint: 'GCash / Maya style wallet' },
  { value: 'cash_on_delivery', hint: 'Pay the courier when your order arrives' },
];

export function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cart = useApi(() => cartApi.get(), []);
  const [address, setAddress] = useState(user?.address ?? '');
  const [addressTouched, setAddressTouched] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('simulated_card');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrderSummaryDto | null>(null);

  useEffect(() => {
    if (!addressTouched && user?.address) {
      setAddress(user.address);
    }
  }, [user?.address, addressTouched]);

  const data = cart.data;

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body: CheckoutRequest = {
        shippingAddress: address.trim(),
        paymentMethod,
        transactionReference: reference.trim() || null,
      };
      const summary = await checkoutApi.checkout(body);
      notifyCartChanged();
      setResult(summary);
      cart.refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Checkout failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="pckal-view-enter max-w-lg mx-auto px-4 lg:px-6 py-16 text-center">
        <CheckCircle2 className="w-14 h-14 text-[var(--pckal-emerald-text)] mx-auto mb-4" />
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)]">
          Order placed
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-2">
          Order <span className="font-mono font-semibold text-[var(--pckal-text-primary)]">#{result.orderId}</span> was
          created across {result.vendorCount} vendor suborder(s).
        </p>
        <div className="mt-6 bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 text-left text-xs space-y-1.5">
          <div className="flex justify-between items-center pb-1 border-b border-[var(--pckal-border-1)]">
            <span className="text-[var(--pckal-text-muted)] font-medium">Summary</span>
            <DbBadge obj="Orders" />
          </div>
          <div className="flex justify-between"><span className="text-[var(--pckal-text-muted)]">Items</span><span className="font-mono">{result.itemCount}</span></div>
          <div className="flex justify-between"><span className="text-[var(--pckal-text-muted)]">Grand total</span><span className="font-mono font-semibold">{formatPHP(result.grandTotal)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--pckal-text-muted)]">Status</span><span className="capitalize">{result.overallStatus.replace(/_/g, ' ')}</span></div>
        </div>
        <div className="flex items-center justify-center gap-3 mt-6">
          <Link to={`/orders/${result.orderId}`} className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
            View order
          </Link>
          <Link to="/catalog" className="px-4 py-2 rounded-md text-sm text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)]">
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pckal-view-enter max-w-4xl mx-auto px-4 lg:px-6 py-6">
      <Link to="/cart" className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to cart
      </Link>
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-5">
        Checkout
      </h1>

      {cart.loading ? (
        <SkeletonRows rows={5} cols={2} />
      ) : cart.error ? (
        <ErrorState error={cart.error} onRetry={cart.refetch} />
      ) : !data || data.itemCount === 0 ? (
        <EmptyState
          title="Nothing to check out"
          hint="Your cart is empty."
          action={
            <Link to="/catalog" className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
              Browse catalog
            </Link>
          }
        />
      ) : (
        <form onSubmit={handleSubmit} className="grid md:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="space-y-5">
            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Shipping address</div>
              <textarea
                required
                rows={3}
                value={address}
                onChange={(e) => {
                  setAddressTouched(true);
                  setAddress(e.target.value);
                }}
                placeholder="Street, barangay, city, province, postal code"
                className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]"
              />
              {!user?.address && (
                <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1.5">
                  Tip: save an address in your <Link to="/profile" className="text-[var(--pckal-accent-text)]">profile</Link> to prefill this.
                </div>
              )}
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Payment method</div>
              <div className="space-y-2">
                {PAYMENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                      paymentMethod === opt.value
                        ? 'border-[#9929EA] bg-[var(--pckal-purple-soft-bg)]'
                        : 'border-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.value}
                      checked={paymentMethod === opt.value}
                      onChange={() => setPaymentMethod(opt.value)}
                      className="mt-0.5 accent-[#9929EA]"
                    />
                    <span>
                      <span className="block text-sm font-medium text-[var(--pckal-text-primary)]">
                        {paymentMethodLabel(opt.value)}
                      </span>
                      <span className="block text-[11px] text-[var(--pckal-text-muted)]">{opt.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Transaction / reference number (optional)"
                className="mt-3 w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]"
              />
            </div>

            {error && (
              <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2" role="alert">
                {error}
              </div>
            )}
          </div>

          <aside className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 sticky top-[calc(var(--pckal-header-h)+1rem)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Order summary</div>
              <DbBadge obj="sp_checkout_cart" />
            </div>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto">
              {data.groups.flatMap((g) =>
                g.items.map((i) => (
                  <div key={i.cartItemId} className="flex justify-between gap-3">
                    <span className="text-[var(--pckal-text-muted)] truncate">
                      {i.quantity}× {i.brand} {i.productName}
                    </span>
                    <span className="font-mono flex-none">{formatPHP(i.lineTotal)}</span>
                  </div>
                )),
              )}
            </div>
            <div className="border-t border-[var(--pckal-border-1)] mt-3 pt-3 flex justify-between text-sm font-bold">
              <span>Total</span>
              <span className="font-mono">{formatPHP(data.grandTotal)}</span>
            </div>
            <button
              type="submit"
              disabled={busy || address.trim().length === 0}
              className="mt-4 w-full py-2.5 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4] disabled:opacity-50"
            >
              {busy ? 'Placing order…' : `Place order · ${formatPHP(data.grandTotal)}`}
            </button>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="mt-2 w-full py-2 rounded-md text-xs text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)]"
            >
              Return to cart
            </button>
          </aside>
        </form>
      )}
    </div>
  );
}