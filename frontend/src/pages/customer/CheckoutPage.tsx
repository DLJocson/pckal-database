/*
    File: frontend/src/pages/customer/CheckoutPage.tsx
    Target Object(s): GET /api/cart, GET /api/users/me (via AuthContext), POST /api/checkout
    Description: Two-column checkout page with shipping address prefill, payment-method selection (Card, E-Wallet, COD) with conditional transaction reference / COD notice, stock & listing guards, and sticky order summary.
    Prerequisites: frontend/src/api/api-endpoints.ts cartApi/checkoutApi, PAYMENT_METHOD_LABELS
*/

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Banknote, CheckCircle2, CreditCard, Info, Wallet, type LucideIcon } from 'lucide-react';
import { cartApi, checkoutApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatPHP, paymentMethodLabel, productDisplayName } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { notifyCartChanged } from '../../api/api-client';
import type { CheckoutRequest, OrderSummaryDto, PaymentMethod } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SubmitButton, TextareaField, TextInputField, useFormSubmit } from '../../components/ui/FormField';

const PAYMENT_OPTIONS: { value: PaymentMethod; hint: string; icon: LucideIcon; refPlaceholder?: string }[] = [
  {
    value: 'simulated_card',
    hint: 'Visa / Mastercard / debit — settled immediately at checkout',
    icon: CreditCard,
    refPlaceholder: 'CARD-TXN-XXXXX',
  },
  {
    value: 'simulated_ewallet',
    hint: 'GCash / Maya style wallet — settled immediately at checkout',
    icon: Wallet,
    refPlaceholder: 'GCASH-REF-XXXXXX',
  },
  {
    value: 'cash_on_delivery',
    hint: 'Pay the courier when your order arrives',
    icon: Banknote,
  },
];

export function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cart = useApi(() => cartApi.get(), []);
  const [address, setAddress] = useState(user?.address ?? '');
  const [addressTouched, setAddressTouched] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('simulated_card');
  const [reference, setReference] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<OrderSummaryDto | null>(null);

  useEffect(() => {
    if (!addressTouched && user) {
      setAddress(user.address ?? '');
    }
  }, [user, addressTouched]);

  const data = cart.data;

  const cartChecks = useMemo(() => {
    if (!data) {
      return { regularSubtotal: 0, totalSavings: 0, issues: [] as string[] };
    }
    let regularSubtotal = 0;
    let totalSavings = 0;
    const issues: string[] = [];
    for (const g of data.groups) {
      for (const item of g.items) {
        regularSubtotal += item.regularPrice * item.quantity;
        totalSavings += item.discountPerUnit * item.quantity;
        const name = productDisplayName(item.brand, item.productName);
        if (item.listingStatus !== 'active') {
          issues.push(`${name} (${item.vendorSku}) is ${item.listingStatus}.`);
        } else if (item.quantity > item.quantityOnHand) {
          issues.push(`${name} (${item.vendorSku}) requests ${item.quantity}, only ${item.quantityOnHand} in stock.`);
        }
      }
    }
    return {
      regularSubtotal: Number(regularSubtotal.toFixed(2)),
      totalSavings: Number(totalSavings.toFixed(2)),
      issues,
    };
  }, [data]);

  const selectedOption = PAYMENT_OPTIONS.find((o) => o.value === paymentMethod) ?? PAYMENT_OPTIONS[0];
  const isCod = paymentMethod === 'cash_on_delivery';
  const hasCartBlockingIssues = cartChecks.issues.length > 0;

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    if (hasCartBlockingIssues) {
      setError('Resolve cart stock or listing issues before placing this order.');
      return;
    }
    if (!address.trim()) {
      setFieldErrors({ shippingAddress: 'Shipping address is required.' });
      setError('Please enter a shipping address.');
      return;
    }
    await run(async () => {
      try {
        const body: CheckoutRequest = {
          shippingAddress: address.trim(),
          paymentMethod,
          transactionReference: isCod ? null : reference.trim() || null,
        };
        const summary = await checkoutApi.checkout(body);
        notifyCartChanged();
        setResult(summary);
        cart.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Checkout failed. Please try again.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  if (result) {
    return (
      <div className="pckal-view-enter max-w-lg mx-auto px-4 lg:px-6 py-16 text-center">
        <CheckCircle2 className="w-14 h-14 text-[var(--pckal-emerald-text)] mx-auto mb-4" aria-hidden="true" />
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)]">Order placed</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-2">
          Order <span className="font-mono font-semibold text-[var(--pckal-text-primary)]">#{result.orderId}</span> was
          created across {result.vendorCount} vendor suborder{result.vendorCount === 1 ? '' : 's'}.
        </p>
        <div className="mt-6 bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 text-left text-xs space-y-2">
          <div className="flex justify-between items-center pb-2 border-b border-[var(--pckal-border-1)]">
            <span className="text-[var(--pckal-text-muted)] font-medium">Summary</span>
            <DbBadge obj="Orders" />
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--pckal-text-muted)]">Items</span>
            <span className="font-mono tabular-nums">{result.itemCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--pckal-text-muted)]">Grand total</span>
            <span className="font-mono tabular-nums font-semibold">{formatPHP(result.grandTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--pckal-text-muted)]">Status</span>
            <span className="capitalize">{result.overallStatus.replace(/_/g, ' ')}</span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3 mt-6">
          <Link
            to={`/orders/${result.orderId}`}
            className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
          >
            View order
          </Link>
          <Link
            to="/catalog"
            className="px-4 py-2 rounded-md text-sm text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
          >
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pckal-view-enter max-w-4xl mx-auto px-4 lg:px-6 py-6">
      <Link
        to="/cart"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to cart
      </Link>
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-5">Checkout</h1>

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
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
          <div className="space-y-5">
            {hasCartBlockingIssues && (
              <div
                role="alert"
                className="bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)] rounded-lg p-4 text-xs space-y-1.5"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Cart validation warnings</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5">
                  {cartChecks.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
                <div className="pt-1">
                  <Link to="/cart" className="underline font-semibold">
                    Return to cart to update items →
                  </Link>
                </div>
              </div>
            )}

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <TextareaField
                label="Shipping address"
                required
                rows={3}
                value={address}
                onChange={(e) => {
                  setAddressTouched(true);
                  setAddress(e.target.value);
                }}
                placeholder="Street, barangay, city, province, postal code"
                error={fieldErrors.shippingAddress}
                hint={
                  !user?.address ? (
                    <span>
                      Tip: save a default address in your{' '}
                      <Link to="/profile" className="text-[var(--pckal-accent-text)] hover:underline">
                        profile
                      </Link>{' '}
                      to prefill this.
                    </span>
                  ) : undefined
                }
              />
            </div>

            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2.5">Payment method</div>
              <div className="space-y-2.5">
                {PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = paymentMethod === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-all ring-1 ${
                        active
                          ? 'ring-2 ring-[#9929EA]/70 bg-[var(--pckal-purple-soft-bg)]/55'
                          : 'ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={opt.value}
                        checked={active}
                        onChange={() => {
                          setPaymentMethod(opt.value);
                          setFieldErrors((prev) => ({ ...prev, transactionReference: '' }));
                        }}
                        className="mt-1 accent-[#9929EA]"
                      />
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center flex-none ${
                          active
                            ? 'bg-[#9929EA] text-white'
                            : 'bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-sm font-medium text-[var(--pckal-text-primary)]">
                            {paymentMethodLabel(opt.value)}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{opt.value}</span>
                        </div>
                        <span className="block text-[11px] text-[var(--pckal-text-muted)] mt-0.5">{opt.hint}</span>
                      </div>
                    </label>
                  );
                })}
              </div>

              {isCod ? (
                <div className="mt-3.5 flex items-start gap-2 rounded-md bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-3 py-2.5 text-xs">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Payment is recorded as <span className="font-mono font-semibold">pending</span> until the vendor marks
                    the order completed.
                  </span>
                </div>
              ) : (
                <TextInputField
                  label="Transaction / reference number (optional)"
                  mono
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={selectedOption.refPlaceholder ?? 'e.g. TXN-123456'}
                  error={fieldErrors.transactionReference}
                  containerClassName="mt-3.5"
                />
              )}
            </div>

            <FormErrorSummary error={error} />
          </div>

          <aside className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 lg:sticky lg:top-[calc(var(--pckal-header-h)+1rem)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Order summary</div>
              <DbBadge obj="sp_checkout_cart" />
            </div>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto pr-0.5">
              {data.groups.flatMap((g) =>
                g.items.map((i) => (
                  <div key={i.cartItemId} className="flex justify-between gap-3">
                    <span className="text-[var(--pckal-text-muted)] truncate">
                      {i.quantity}× {productDisplayName(i.brand, i.productName)}
                    </span>
                    <span className="font-mono tabular-nums flex-none">{formatPHP(i.lineTotal)}</span>
                  </div>
                )),
              )}
            </div>

            <div className="border-t border-dashed border-[var(--pckal-border-1)] mt-3 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--pckal-text-secondary)]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatPHP(cartChecks.regularSubtotal)}</span>
              </div>
              {cartChecks.totalSavings > 0 && (
                <div className="flex justify-between text-[var(--pckal-emerald-text)] font-medium">
                  <span>Promo savings</span>
                  <span className="font-mono tabular-nums">−{formatPHP(cartChecks.totalSavings)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-[var(--pckal-border-1)] mt-3 pt-3 flex justify-between items-baseline text-sm font-bold">
              <span>Total</span>
              <span className="font-mono tabular-nums text-base">{formatPHP(data.grandTotal)}</span>
            </div>

            <SubmitButton
              pending={busy}
              pendingLabel="Placing order…"
              disabled={address.trim().length === 0 || hasCartBlockingIssues}
              size="md"
              className="mt-4 w-full"
            >
              {`Place order · ${formatPHP(data.grandTotal)}`}
            </SubmitButton>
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
