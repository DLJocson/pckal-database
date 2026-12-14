/*
    File: frontend/src/pages/vendor/VendorFulfillmentPage.tsx
    Target Object(s): GET /api/vendor/orders, POST /api/vendor/orders/:id/status, GET /api/vendor/orders/:id/shipments
    Description: Vendor fulfillment page listing incoming suborders with their items, current status, and shipment tracking. Status transitions go through sp_update_vendor_order_status; transitioning to 'shipped' requires non-empty carrierName and trackingNumber.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, Modal.tsx, OrderStatusStepper.tsx
*/

import { useEffect, useState, type FormEvent } from 'react';
import { Truck } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDateTime, formatPHP } from '../../api/dto-mappers';
import { OrderStatusStepper } from '../../components/domain/OrderStatusStepper';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import type { VendorOrderDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

const NEXT_STATUSES: Record<string, { value: string; label: string }[]> = {
  pending: [
    { value: 'processing', label: 'Mark as processing' },
    { value: 'cancelled', label: 'Cancel suborder' },
  ],
  processing: [
    { value: 'shipped', label: 'Mark as shipped' },
    { value: 'cancelled', label: 'Cancel suborder' },
  ],
  shipped: [{ value: 'completed', label: 'Mark as completed' }],
};

function FulfillmentModal({
  order,
  onClose,
  onUpdated,
}: {
  order: VendorOrderDto | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [status, setStatus] = useState('');
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setStatus('');
    setCarrierName('');
    setTrackingNumber('');
    setError(null);
    setFieldErrors({});
  }, [order?.vendorOrderId]);

  const shipments = useApi(
    () => (order ? vendorApi.shipments(order.vendorOrderId) : Promise.resolve([])),
    [order?.vendorOrderId],
  );

  if (!order) return null;

  const options = NEXT_STATUSES[order.status] ?? [];
  const needsTracking = status === 'shipped';

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (!status) {
      nextFieldErrors.status = 'Choose a status transition.';
    }
    if (needsTracking) {
      if (!carrierName.trim()) nextFieldErrors.carrierName = 'Carrier name is required when marking as shipped.';
      if (!trackingNumber.trim()) nextFieldErrors.trackingNumber = 'Tracking number is required when marking as shipped.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await run(async () => {
      try {
        await vendorApi.updateOrderStatus(order.vendorOrderId, {
          status: status as 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled',
          carrierName: needsTracking ? carrierName.trim() : null,
          trackingNumber: needsTracking ? trackingNumber.trim() : null,
        });
        showToast('success', `Suborder #${order.vendorOrderId} → ${status.replace(/_/g, ' ')}.`);
        onUpdated();
        onClose();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Status update failed.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  return (
    <Modal
      open={order !== null}
      onClose={onClose}
      title={`Fulfill suborder #${order.vendorOrderId}`}
      dirty={status.length > 0 || carrierName.length > 0 || trackingNumber.length > 0}
      width="max-w-xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Close</button>
          {options.length > 0 && (
            <SubmitButton form="fulfill-form" pending={busy} pendingLabel="Updating…">
              Apply transition
            </SubmitButton>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <StatusBadge status={order.status} />
          <OrderStatusStepper status={order.status} />
        </div>

        <div>
          <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-1.5">Items</div>
          <table className="w-full text-xs">
            <tbody>
              {order.items.map((i) => (
                <tr key={i.orderItemId} className="border-t border-[var(--pckal-border-1)] first:border-0">
                  <td className="py-1.5 pr-3">{i.productName}</td>
                  <td className="py-1.5 pr-3 text-center font-mono">×{i.quantity}</td>
                  <td className="py-1.5 text-right font-mono">{formatPHP(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {order.shipment && (
          <div className="bg-[var(--pckal-surface-2)] rounded-md p-3 text-xs space-y-1">
            <div className="font-semibold text-[var(--pckal-text-secondary)] flex items-center gap-2">
              <span>Shipment</span>
              <DbBadge obj="Shipments" />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--pckal-text-muted)]">
              <span>Status: <StatusBadge status={order.shipment.status} /></span>
              {order.shipment.carrierName && <span>Carrier: {order.shipment.carrierName}</span>}
              {order.shipment.trackingNumber && <span className="font-mono">Track: {order.shipment.trackingNumber}</span>}
              {order.shipment.shippedAt && <span>Shipped {formatDateTime(order.shipment.shippedAt)}</span>}
              {order.shipment.deliveredAt && <span>Delivered {formatDateTime(order.shipment.deliveredAt)}</span>}
            </div>
          </div>
        )}

        {options.length > 0 && (
          <form id="fulfill-form" onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--pckal-border-1)] pt-4">
            <SelectField
              label="Transition to"
              required
              labelAction={<DbBadge obj="sp_update_vendor_order_status" />}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              error={fieldErrors.status}
            >
              <option value="">Select…</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </SelectField>
            {needsTracking && (
              <div className="grid grid-cols-2 gap-3">
                <TextInputField
                  label="Carrier name"
                  required
                  value={carrierName}
                  onChange={(e) => setCarrierName(e.target.value)}
                  placeholder="e.g. J&T Express"
                  error={fieldErrors.carrierName}
                />
                <TextInputField
                  label="Tracking number"
                  required
                  mono
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. PH123456789"
                  error={fieldErrors.trackingNumber}
                />
              </div>
            )}
            <FormErrorSummary error={error} />
          </form>
        )}

        {(shipments.data ?? []).length > 0 && (
          <div>
            <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-1.5">Shipment records</div>
            <div className="space-y-1.5">
              {(shipments.data ?? []).map((s, idx) => {
                const rec = s as Record<string, unknown>;
                return (
                  <div key={idx} className="text-[11px] bg-[var(--pckal-surface-2)] rounded px-2.5 py-1.5 flex flex-wrap gap-x-3 text-[var(--pckal-text-muted)]">
                    <StatusBadge status={String(rec.status ?? rec.shipment_status ?? 'pending')} />
                    {rec.carrier_name != null || rec.carrierName != null ? <span>Carrier: {String(rec.carrier_name ?? rec.carrierName)}</span> : null}
                    {rec.tracking_number != null || rec.trackingNumber != null ? <span className="font-mono">{String(rec.tracking_number ?? rec.trackingNumber)}</span> : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function VendorFulfillmentPage() {
  const orders = useApi(() => vendorApi.orders(), []);
  const [selected, setSelected] = useState<VendorOrderDto | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const list = (orders.data ?? []).filter((o) => statusFilter === 'all' || o.status === statusFilter);
  const counts = (orders.data ?? []).reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Order fulfillment
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Process, ship, and complete customer suborders.</span>
          <DbBadge obj="Vendor_Orders" />
        </p>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {['all', 'pending', 'processing', 'shipped', 'completed', 'cancelled'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ring-1 capitalize ${
              statusFilter === s
                ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]'
            }`}
          >
            {s === 'all' ? `All (${orders.data?.length ?? 0})` : `${s} (${counts[s] ?? 0})`}
          </button>
        ))}
      </div>

      {orders.loading ? (
        <SkeletonRows rows={5} cols={4} />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : list.length === 0 ? (
        <EmptyState title="No suborders" hint="Suborders appear here when customers check out items from your store." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((o) => (
            <div key={o.vendorOrderId} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--pckal-text-primary)] font-mono">Suborder #{o.vendorOrderId}</span>
                <StatusBadge status={o.status} />
              </div>
              <div className="p-4">
                <div className="space-y-1.5 mb-3">
                  {o.items.map((i) => (
                    <div key={i.orderItemId} className="flex justify-between text-xs">
                      <span className="text-[var(--pckal-text-secondary)] truncate pr-3">
                        {i.quantity}× {i.productName}
                      </span>
                      <span className="font-mono text-[var(--pckal-text-muted)] flex-none">{formatPHP(i.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                {o.shipment?.trackingNumber && (
                  <div className="text-[11px] text-[var(--pckal-text-muted)] mb-3 inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5" />
                    {o.shipment.carrierName} · <span className="font-mono">{o.shipment.trackingNumber}</span>
                  </div>
                )}
                <button
                  onClick={() => setSelected(o)}
                  className="w-full py-2 rounded-md bg-[#9929EA] text-white text-xs font-medium hover:bg-[#8a1fd4]"
                >
                  Manage fulfillment
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <FulfillmentModal
        order={selected}
        onClose={() => setSelected(null)}
        onUpdated={orders.refetch}
      />
    </div>
  );
}