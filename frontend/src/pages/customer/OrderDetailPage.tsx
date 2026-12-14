/*
    File: frontend/src/pages/customer/OrderDetailPage.tsx
    Target Object(s): GET /api/orders/:id, POST /api/order-items/:id/reviews
    Description: Narrower prototype-style order detail page with separate shipping & payment sections, per-vendor suborder OrderStatusStepper, compact item rows with promo savings, shipment footer with Awaiting Vendor Pickup fallback, and verified-buyer review modal.
    Prerequisites: frontend/src/components/domain/OrderStatusStepper.tsx, Modal.tsx, RatingStars.tsx; /api/orders/:id, /api/order-items/:id/reviews
*/

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Info, MapPin, Store, Truck } from 'lucide-react';
import { ordersApi, reviewsApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { OrderStatusStepper } from '../../components/domain/OrderStatusStepper';
import { RatingStars } from '../../components/domain/RatingStars';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, OrderDetailSkeleton } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import type { CreateReviewRequest, OrderItemDto, ReviewDto, UpdateReviewRequest } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { FormField, SubmitButton, TextareaField, useFormSubmit } from '../../components/ui/FormField';

function ReviewModal({
  item,
  existing,
  open,
  onClose,
  onSubmitted,
}: {
  item: OrderItemDto;
  existing?: ReviewDto | null;
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [productRating, setProductRating] = useState(0);
  const [sellerRating, setSellerRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setProductRating(existing?.productRating ?? 0);
      setSellerRating(existing?.sellerRating ?? 0);
      setReviewText(existing?.comment ?? '');
      setError(null);
      setFieldErrors({});
    }
  }, [item.orderItemId, existing?.id, open]);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    if (productRating < 1) {
      setFieldErrors({ productRating: 'Please rate the product (1 to 5 stars).' });
      setError('Please rate the product.');
      return;
    }
    await run(async () => {
      try {
        if (existing) {
          const body: UpdateReviewRequest = {
            productRating,
            sellerRating: sellerRating > 0 ? sellerRating : null,
            reviewText: reviewText.trim() || null,
          };
          await reviewsApi.update(existing.id, body);
          showToast('success', 'Review updated.');
        } else {
          const body: CreateReviewRequest = {
            productRating,
            sellerRating: sellerRating > 0 ? sellerRating : productRating,
            reviewText: reviewText.trim() || null,
          };
          await reviewsApi.create(item.orderItemId, body);
          showToast('success', 'Review submitted.');
        }
        onSubmitted();
        onClose();
      } catch (err) {
        const parsed = extractApiFormErrors(err, existing ? 'Could not update review.' : 'Could not submit review.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? `Edit review — ${item.productName}` : `Review ${item.productName}`}
      dirty={
        existing
          ? productRating !== existing.productRating ||
            sellerRating !== (existing.sellerRating ?? 0) ||
            reviewText !== (existing.comment ?? '')
          : reviewText.length > 0 || productRating > 0 || sellerRating > 0
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
            Cancel
          </button>
          <SubmitButton form="review-form" pending={busy} pendingLabel={existing ? 'Saving…' : 'Submitting…'}>
            {existing ? 'Save changes' : 'Submit review'}
          </SubmitButton>
        </>
      }
    >
      <div className="mb-3 flex items-center gap-1.5">
        <DbBadge obj="Reviews" />
      </div>
      <form id="review-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Product rating" required error={fieldErrors.productRating}>
          {({ id, describedBy, invalid }) => (
            <RatingStars
              id={id}
              value={productRating}
              size={22}
              onChange={(val) => {
                setProductRating(val);
                if (fieldErrors.productRating) {
                  setFieldErrors((prev) => ({ ...prev, productRating: '' }));
                }
              }}
              label="Product rating"
              ariaDescribedBy={describedBy}
              ariaInvalid={invalid}
            />
          )}
        </FormField>
        <FormField label="Seller rating" hint="Defaults to product rating if left unselected.">
          {({ id, describedBy }) => (
            <RatingStars
              id={id}
              value={sellerRating}
              size={22}
              onChange={setSellerRating}
              label="Seller rating"
              ariaDescribedBy={describedBy}
            />
          )}
        </FormField>
        <TextareaField
          label="Comment"
          rows={3}
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="Share your experience with this item and seller…"
          error={fieldErrors.reviewText}
        />
        <FormErrorSummary error={error} />
      </form>
    </Modal>
  );
}

function CompactOrderItemRow({
  item,
  paymentSucceeded,
  suborderCompleted,
  onReview,
  onEditReview,
}: {
  item: OrderItemDto;
  paymentSucceeded: boolean;
  suborderCompleted: boolean;
  onReview: (item: OrderItemDto) => void;
  onEditReview: (item: OrderItemDto) => void;
}) {
  const hasPromo = item.discountPerUnit > 0;
  return (
    <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-[var(--pckal-text-primary)]">{item.productName}</div>
        <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-mono">{item.vendorSku}</span>
          <span>·</span>
          <span className="font-mono tabular-nums">
            {item.quantity} × {formatPHP(item.unitPrice)}
          </span>
          {hasPromo && (
            <span className="text-[var(--pckal-emerald-text)] font-mono tabular-nums font-medium">
              (−{formatPHP(item.discountPerUnit)}/unit promo)
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-4">
        <div className="font-mono tabular-nums text-sm font-semibold text-[var(--pckal-text-primary)]">
          {formatPHP(item.lineTotal)}
        </div>

        <div className="text-right min-w-[120px]">
          {item.review ? (
            <div className="text-[11px] space-y-0.5">
              <div className="inline-flex items-center justify-end gap-1.5">
                <span className="text-[10px] text-[var(--pckal-text-muted)]">Product</span>
                <RatingStars value={item.review.productRating} size={11} label="Product rating" />
              </div>
              {item.review.sellerRating != null && (
                <div className="inline-flex items-center justify-end gap-1.5">
                  <span className="text-[10px] text-[var(--pckal-text-muted)]">Seller</span>
                  <RatingStars value={item.review.sellerRating} size={11} label="Seller rating" />
                </div>
              )}
              <div className="text-[10px] text-[var(--pckal-text-muted)]">
                Reviewed {formatDate(item.review.createdAt)}
              </div>
              <button
                type="button"
                onClick={() => onEditReview(item)}
                className="text-[10px] font-medium text-[var(--pckal-accent-text)] hover:underline"
              >
                Edit review
              </button>
            </div>
          ) : item.reviewable ? (
            <button
              type="button"
              onClick={() => onReview(item)}
              className="text-xs px-2.5 py-1 rounded-md bg-[#9929EA] text-white font-medium hover:bg-[#8a1fd4]"
            >
              Write review
            </button>
          ) : suborderCompleted && !paymentSucceeded ? (
            <span className="text-[10px] text-[var(--pckal-amber-text)]">Awaiting payment</span>
          ) : (
            <span className="text-[10px] text-[var(--pckal-text-muted)]">Not reviewable yet</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);
  const validId = Number.isInteger(orderId) && orderId > 0;
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = (location.state as { backTo?: string } | null)?.backTo || '/orders';
  const order = useApi(
    () => (validId ? ordersApi.get(orderId) : Promise.reject(new Error('Invalid order ID'))),
    [orderId, validId],
  );
  const [reviewItem, setReviewItem] = useState<OrderItemDto | null>(null);
  const [editItem, setEditItem] = useState<OrderItemDto | null>(null);

  const o = order.data;

  if (order.loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6">
        <OrderDetailSkeleton />
      </div>
    );
  }
  if (order.error || !o) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={order.error ?? new Error('Order not found')} onRetry={validId ? order.refetch : undefined} />
      </div>
    );
  }

  const paymentSucceeded = o.payment?.status === 'succeeded';
  const paymentStatusKey = o.payment?.status === 'pending' ? 'pending_payment' : o.payment?.status;

  return (
    <div className="pckal-view-enter max-w-3xl mx-auto px-4 lg:px-6 py-6">
      <button
        type="button"
        onClick={() => navigate(backTo)}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to orders
      </button>

      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] font-mono">Order #{o.id}</h1>
            <DbBadge obj="Orders" />
          </div>
          <div className="text-xs text-[var(--pckal-text-muted)] mt-1">
            Placed {formatDateTime(o.orderDate)}
            {o.completionDate && ` · Completed ${formatDate(o.completionDate)}`}
          </div>
        </div>
        <OrderStatusStepper status={o.overallStatus} ariaLabel="Overall order progress" />
      </div>

      {/* Separate Shipping and Payment sections */}
      <div className="grid sm:grid-cols-2 gap-4 mb-5">
        <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pckal-text-secondary)] mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-[var(--pckal-accent-text)]" aria-hidden="true" />
            <span>Shipping destination</span>
          </div>
          <p className="text-xs text-[var(--pckal-text-primary)] leading-relaxed">{o.shippingAddress}</p>
        </section>

        <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pckal-text-secondary)]">
              <CreditCard className="w-3.5 h-3.5 text-[var(--pckal-accent-text)]" aria-hidden="true" />
              <span>Payment</span>
            </div>
            {paymentStatusKey && <StatusBadge status={paymentStatusKey} />}
          </div>
          {o.payment ? (
            <div className="text-xs space-y-1">
              <div className="font-medium text-[var(--pckal-text-primary)]">{paymentMethodLabel(o.payment.method)}</div>
              <div className="flex flex-wrap items-center gap-2 text-[var(--pckal-text-muted)]">
                <span className="font-mono tabular-nums font-semibold text-[var(--pckal-text-primary)]">
                  {formatPHP(o.payment.amount)}
                </span>
                {o.payment.reference && <span className="font-mono">· ref {o.payment.reference}</span>}
              </div>
              {o.payment.paidAt && (
                <div className="text-[11px] text-[var(--pckal-text-muted)]">Paid {formatDateTime(o.payment.paidAt)}</div>
              )}
            </div>
          ) : (
            <div className="text-xs text-[var(--pckal-text-muted)]">No payment record attached.</div>
          )}
        </section>
      </div>

      {!paymentSucceeded && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2 rounded-lg bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-3.5 py-2.5 text-xs"
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Reviews become available after the order payment is confirmed and the suborder completes.</span>
        </div>
      )}

      {/* Vendor Suborders */}
      <div className="space-y-5">
        {o.vendorOrders.map((vo) => {
          const hasTracking = Boolean(vo.shipment?.carrierName || vo.shipment?.trackingNumber);
          return (
            <section
              key={vo.vendorOrderId}
              className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden"
            >
              <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--pckal-text-primary)]">
                  <Store className="w-4 h-4 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
                  <Link to={`/vendors/${vo.vendorId}`} className="hover:text-[var(--pckal-accent-text)]">
                    {vo.vendorName}
                  </Link>
                  <span className="font-mono text-[10px] text-[var(--pckal-text-muted)] font-normal">
                    suborder #{vo.vendorOrderId}
                  </span>
                </div>
                <StatusBadge status={vo.status} />
              </div>

              {/* Per-suborder shipment progress */}
              <div className="px-4 py-2.5 border-b border-[var(--pckal-border-1)] flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--pckal-text-muted)]">
                  Shipment progress
                </span>
                <OrderStatusStepper status={vo.status} ariaLabel={`${vo.vendorName} shipment progress`} />
              </div>

              {/* Compact ordered products list */}
              <div className="divide-y divide-[var(--pckal-border-1)]">
                {vo.items.map((item) => (
                  <CompactOrderItemRow
                    key={item.orderItemId}
                    item={item}
                    paymentSucceeded={paymentSucceeded}
                    suborderCompleted={vo.status === 'completed'}
                    onReview={setReviewItem}
                    onEditReview={setEditItem}
                  />
                ))}
              </div>

              {/* Shipment footer */}
              <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-t border-[var(--pckal-border-1)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--pckal-text-muted)]">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck className="w-3.5 h-3.5 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
                  {vo.shipment ? (
                    <>
                      <StatusBadge status={vo.shipment.status} />
                      {hasTracking ? (
                        <span>
                          {vo.shipment.carrierName ?? 'Carrier'} ·{' '}
                          <span className="font-mono text-[var(--pckal-text-primary)]">
                            {vo.shipment.trackingNumber ?? 'Pending tracking #'}
                          </span>
                        </span>
                      ) : (
                        <span>Awaiting vendor pickup</span>
                      )}
                      {vo.shipment.shippedAt && <span>· Shipped {formatDateTime(vo.shipment.shippedAt)}</span>}
                      {vo.shipment.deliveredAt && <span>· Delivered {formatDateTime(vo.shipment.deliveredAt)}</span>}
                    </>
                  ) : (
                    <span>Awaiting vendor pickup</span>
                  )}
                </div>
                <DbBadge obj="Shipments" />
              </div>
            </section>
          );
        })}
      </div>

      {/* Order Total Summary */}
      {o.grandTotal != null && (
        <div className="mt-5 bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--pckal-text-muted)]">
            <span>Calculated order total</span>
            <DbBadge obj="fn_calculate_order_total" />
          </div>
          <span className="text-lg font-bold font-mono tabular-nums text-[var(--pckal-text-primary)]">
            {formatPHP(o.grandTotal)}
          </span>
        </div>
      )}

      {reviewItem && (
        <ReviewModal
          item={reviewItem}
          open={reviewItem !== null}
          onClose={() => setReviewItem(null)}
          onSubmitted={order.refetch}
        />
      )}

      {editItem?.review && (
        <ReviewModal
          item={editItem}
          existing={editItem.review}
          open={editItem !== null}
          onClose={() => setEditItem(null)}
          onSubmitted={order.refetch}
        />
      )}
    </div>
  );
}
