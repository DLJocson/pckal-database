/*
    File: frontend/src/pages/customer/OrderDetailPage.tsx
    Target Object(s): GET /api/orders/:id, POST /api/order-items/:id/reviews
    Description: Order detail page rendering derived overall status stepper, per-vendor suborders with items, payment summary, primary shipment tracking (carrier/tracking/timestamps), and the verified-buyer review modal gated by orderItem.reviewable.
    Prerequisites: frontend/src/components/domain/OrderStatusStepper.tsx, Modal.tsx, RatingStars.tsx; /api/orders/:id, /api/order-items/:id/reviews
*/

import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Truck } from 'lucide-react';
import { ordersApi, reviewsApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { OrderStatusStepper } from '../../components/domain/OrderStatusStepper';
import { RatingStars } from '../../components/domain/RatingStars';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { CreateReviewRequest, OrderItemDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

function ReviewModal({
  item,
  open,
  onClose,
  onSubmitted,
}: {
  item: OrderItemDto;
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [productRating, setProductRating] = useState(0);
  const [sellerRating, setSellerRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProductRating(0);
      setSellerRating(0);
      setReviewText('');
      setError(null);
    }
  }, [item.orderItemId, open]);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (productRating < 1) {
      setError('Please rate the product.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const body: CreateReviewRequest = {
        productRating,
        sellerRating: sellerRating > 0 ? sellerRating : productRating,
        reviewText: reviewText.trim() || null,
      };
      await reviewsApi.create(item.orderItemId, body);
      showToast('success', 'Review submitted.');
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit review.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          Review {item.productName} <DbBadge obj="Reviews" />
        </>
      }
      dirty={reviewText.length > 0 || productRating > 0 || sellerRating > 0}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
            Cancel
          </button>
          <button
            type="submit"
            form="review-form"
            disabled={busy}
            className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50"
          >
            {busy ? 'Submitting…' : 'Submit review'}
          </button>
        </>
      }
    >
      <div className="mb-3 flex gap-1.5"><DbBadge obj="Reviews" /><DbBadge obj="fn_calculate_order_total" /></div>
      <form id="review-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="text-xs font-medium text-[var(--pckal-text-secondary)] mb-1.5">Product rating *</div>
          <RatingStars value={productRating} size={22} onChange={setProductRating} label="Product rating" />
        </div>
        <div>
          <div className="text-xs font-medium text-[var(--pckal-text-secondary)] mb-1.5">
            Seller rating <span className="text-[var(--pckal-text-muted)]">(defaults to product rating)</span>
          </div>
          <RatingStars value={sellerRating} size={22} onChange={setSellerRating} label="Seller rating" />
        </div>
        <div>
          <div className="text-xs font-medium text-[var(--pckal-text-secondary)] mb-1.5">Comment</div>
          <textarea
            rows={3}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Share your experience with this item and seller…"
            className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]"
          />
        </div>
        {error && (
          <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>
        )}
      </form>
    </Modal>
  );
}

function OrderItemRow({ item, onReview }: { item: OrderItemDto; onReview: (item: OrderItemDto) => void }) {
  return (
    <tr className="border-t border-[var(--pckal-border-1)]">
      <td className="px-3 py-2.5">
        <div className="font-medium text-[var(--pckal-text-primary)]">{item.productName}</div>
        <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{item.vendorSku}</div>
      </td>
      <td className="px-3 py-2.5 text-center font-mono">{item.quantity}</td>
      <td className="px-3 py-2.5 text-right font-mono">{formatPHP(item.unitPrice)}</td>
      <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatPHP(item.lineTotal)}</td>
      <td className="px-3 py-2.5 text-right">
        {item.review ? (
          <div className="text-[11px]">
            <RatingStars value={item.review.productRating} size={11} />
            {item.review.sellerRating != null && <RatingStars value={item.review.sellerRating} size={11} />}
            <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">Reviewed {formatDate(item.review.createdAt)}</div>
          </div>
        ) : item.reviewable ? (
          <button
            onClick={() => onReview(item)}
            className="text-[11px] px-2.5 py-1 rounded-md bg-[#9929EA] text-white font-medium hover:bg-[#8a1fd4]"
          >
            Write review
          </button>
        ) : (
          <span className="text-[10px] text-[var(--pckal-text-muted)]">—</span>
        )}
      </td>
    </tr>
  );
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);
  const navigate = useNavigate();
  const order = useApi(() => ordersApi.get(orderId), [orderId]);
  const [reviewItem, setReviewItem] = useState<OrderItemDto | null>(null);

  const o = order.data;

  if (order.loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <SkeletonRows rows={8} cols={3} />
      </div>
    );
  }
  if (order.error || !o) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
        <ErrorState error={order.error ?? new Error('Order not found')} onRetry={order.refetch} />
      </div>
    );
  }

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <button
        onClick={() => navigate('/orders')}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to orders
      </button>

      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] font-mono">
            Order #{o.id}
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle font-sans">
              <DbBadge obj="Orders" />
              <DbBadge obj="Vendor_Orders" />
              <DbBadge obj="Shipments" />
            </span>
          </h1>
          <div className="text-xs text-[var(--pckal-text-muted)] mt-1">
            Placed {formatDateTime(o.orderDate)} · Ship to: {o.shippingAddress}
            {o.completionDate && ` · Completed ${formatDate(o.completionDate)}`}
          </div>
        </div>
        <OrderStatusStepper status={o.overallStatus} />
      </div>

      {o.payment && (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-[var(--pckal-text-muted)]">Payment: </span>
            <span className="font-medium text-[var(--pckal-text-primary)]">{paymentMethodLabel(o.payment.method)}</span>
            {o.payment.reference && <span className="font-mono text-[var(--pckal-text-muted)]"> · ref {o.payment.reference}</span>}
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold">{formatPHP(o.payment.amount)}</span>
            <StatusBadge status={o.payment.status} />
            {o.payment.paidAt && <span className="text-[var(--pckal-text-muted)]">{formatDateTime(o.payment.paidAt)}</span>}
          </div>
        </div>
      )}

      <div className="space-y-5">
        {o.vendorOrders.map((vo) => (
          <div key={vo.vendorOrderId} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between flex-wrap gap-2">
              <div className="text-sm font-semibold text-[var(--pckal-text-primary)]">
                {vo.vendorName} <span className="font-mono text-[10px] text-[var(--pckal-text-muted)] font-normal">suborder #{vo.vendorOrderId}</span>
              </div>
              <div className="flex items-center gap-2">
                {vo.shipment?.trackingNumber && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--pckal-text-muted)]">
                    <Truck className="w-3.5 h-3.5" />
                    {vo.shipment.carrierName ?? 'Carrier'} · <span className="font-mono">{vo.shipment.trackingNumber}</span>
                  </span>
                )}
                <StatusBadge status={vo.status} />
              </div>
            </div>
            {vo.shipment && (
              <div className="px-4 py-2 border-b border-[var(--pckal-border-1)] text-[11px] text-[var(--pckal-text-muted)] flex flex-wrap gap-x-5 gap-y-1">
                <span>Shipment: <StatusBadge status={vo.shipment.status} /></span>
                {vo.shipment.shippedAt && <span>Shipped {formatDateTime(vo.shipment.shippedAt)}</span>}
                {vo.shipment.deliveredAt && <span>Delivered {formatDateTime(vo.shipment.deliveredAt)}</span>}
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-xs">
                <thead>
                  <tr className="text-left text-[11px] text-[var(--pckal-text-muted)]">
                    <th className="px-3 py-2 font-semibold">Item</th>
                    <th className="px-3 py-2 font-semibold text-center">Qty</th>
                    <th className="px-3 py-2 font-semibold text-right">Unit</th>
                    <th className="px-3 py-2 font-semibold text-right">Total</th>
                    <th className="px-3 py-2 font-semibold text-right">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {vo.items.map((item) => (
                    <OrderItemRow key={item.orderItemId} item={item} onReview={setReviewItem} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {o.grandTotal != null && (
        <div className="mt-5 flex justify-end">
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] px-4 py-3 text-sm">
            <span className="text-[var(--pckal-text-muted)] text-xs">Order total </span>
            <span className="font-bold font-mono">{formatPHP(o.grandTotal)}</span>
          </div>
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
    </div>
  );
}