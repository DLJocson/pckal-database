/*
    File: frontend/src/pages/vendor/VendorFulfillmentPage.tsx
    Target Object(s): GET /api/vendor/orders, POST /api/vendor/orders/:id/status, GET/PATCH /api/vendor/orders/:id/shipments
    Description: Vendor fulfillment page (max-w-[1200px]) — inline shipment tracking + Edit Tracking modal (typed ShipmentDto), immediate-next action buttons, valid skip-forward transitions, cancel confirmation with stock-restoration notice, and status filters.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, dto-mappers.ts normalizeShipment, Modal.tsx, OrderStatusStepper.tsx
*/

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Pencil, Search, Truck, XCircle } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, normalizeShipment } from '../../api/dto-mappers';
import { OrderStatusStepper } from '../../components/domain/OrderStatusStepper';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { VendorOrderDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { getInputClassName, SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

type SuborderStatus = 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled';

const FORWARD_TRANSITIONS: Record<string, { value: SuborderStatus; label: string }[]> = {
  pending: [
    { value: 'processing', label: 'Mark as processing' },
    { value: 'shipped', label: 'Skip to shipped' },
    { value: 'completed', label: 'Skip to completed' },
    { value: 'cancelled', label: 'Cancel suborder' },
  ],
  processing: [
    { value: 'shipped', label: 'Mark as shipped' },
    { value: 'completed', label: 'Skip to completed' },
    { value: 'cancelled', label: 'Cancel suborder' },
  ],
  shipped: [{ value: 'completed', label: 'Mark as completed' }],
};

const IMMEDIATE_NEXT: Record<string, { status: SuborderStatus; label: string }> = {
  pending: { status: 'processing', label: 'Start processing' },
  processing: { status: 'shipped', label: 'Ship order' },
  shipped: { status: 'completed', label: 'Mark completed' },
};

function EditTrackingModal({
  order,
  onClose,
  onUpdated,
}: {
  order: VendorOrderDto | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setCarrierName(order?.shipment?.carrierName ?? '');
    setTrackingNumber(order?.shipment?.trackingNumber ?? '');
    setError(null);
    setFieldErrors({});
  }, [order?.vendorOrderId, order?.shipment?.carrierName, order?.shipment?.trackingNumber]);

  const shipmentId = order?.shipment?.shipmentId;
  const isDirty =
    order != null &&
    (carrierName !== (order.shipment?.carrierName ?? '') ||
      trackingNumber !== (order.shipment?.trackingNumber ?? ''));

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!order || !shipmentId) return;
    setError(null);
    setFieldErrors({});
    if (!carrierName.trim() || !trackingNumber.trim()) {
      const next: Record<string, string> = {};
      if (!carrierName.trim()) next.carrierName = 'Carrier name is required.';
      if (!trackingNumber.trim()) next.trackingNumber = 'Tracking number is required.';
      setFieldErrors(next);
      setError('Both carrier name and tracking number are required.');
      return;
    }

    await run(async () => {
      try {
        await vendorApi.updateShipment(order.vendorOrderId, shipmentId, {
          carrierName: carrierName.trim(),
          trackingNumber: trackingNumber.trim(),
        });
        showToast('success', `Tracking updated for suborder #${order.vendorOrderId}.`);
        onUpdated();
        onClose();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not update shipment tracking.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  return (
    <Modal
      open={order !== null && shipmentId != null}
      onClose={onClose}
      title={order ? `Edit tracking — Suborder #${order.vendorOrderId}` : 'Edit tracking'}
      dirty={isDirty}
      width="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
            Cancel
          </button>
          <SubmitButton form="edit-tracking-form" pending={busy} pendingLabel="Saving…">
            Save tracking
          </SubmitButton>
        </>
      }
    >
      {order && (
        <form id="edit-tracking-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center gap-2 text-xs text-[var(--pckal-text-muted)]">
            <span>Shipment #{shipmentId}</span>
            <DbBadge obj="Shipments" />
          </div>
          <TextInputField
            label="Carrier name"
            required
            value={carrierName}
            onChange={(e) => setCarrierName(e.target.value)}
            placeholder="e.g. LBC Express, J&T Express"
            error={fieldErrors.carrierName}
          />
          <TextInputField
            label="Tracking number"
            required
            mono
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="e.g. LBC-2026-998877"
            error={fieldErrors.trackingNumber}
          />
          <FormErrorSummary error={error} />
        </form>
      )}
    </Modal>
  );
}

function FulfillmentModal({
  order,
  initialStatus,
  onClose,
  onUpdated,
}: {
  order: VendorOrderDto | null;
  initialStatus: string;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setStatus(initialStatus);
    setCarrierName(order?.shipment?.carrierName ?? '');
    setTrackingNumber(order?.shipment?.trackingNumber ?? '');
    setError(null);
    setFieldErrors({});
  }, [order?.vendorOrderId, initialStatus]);

  const shipments = useApi(
    () => (order ? vendorApi.shipments(order.vendorOrderId) : Promise.resolve([])),
    [order?.vendorOrderId],
  );

  const normalizedShipments = useMemo(
    () => (shipments.data ?? []).map(normalizeShipment),
    [shipments.data],
  );

  const options = order ? FORWARD_TRANSITIONS[order.status] ?? [] : [];
  const needsTracking = status === 'shipped';

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!order) return;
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
          status: status as SuborderStatus,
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
      title={order ? `Fulfill suborder #${order.vendorOrderId}` : 'Fulfill suborder'}
      dirty={
        order !== null &&
        (status !== initialStatus ||
          carrierName !== (order.shipment?.carrierName ?? '') ||
          trackingNumber !== (order.shipment?.trackingNumber ?? ''))
      }
      width="max-w-xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
            Close
          </button>
          {order && options.length > 0 && (
            <SubmitButton form="fulfill-form" pending={busy} pendingLabel="Updating…">
              Apply transition
            </SubmitButton>
          )}
        </>
      }
    >
      {order && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <OrderStatusStepper status={order.status} />
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-1.5">Items</div>
            <table className="dashboard-table w-full text-xs">
              <caption className="sr-only">Suborder #{order.vendorOrderId} items</caption>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.orderItemId}>
                    <td className="py-1.5 pr-3 !text-left">{i.productName}</td>
                    <td className="py-1.5 pr-3 text-center font-mono tabular-nums">×{i.quantity}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{formatPHP(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Typed ShipmentDto records */}
          <div>
            <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-1.5 flex items-center gap-2">
              <span>Shipment records</span>
              <DbBadge obj="Shipments" />
            </div>
            {shipments.loading ? (
              <SkeletonRows rows={2} cols={2} />
            ) : shipments.error ? (
              <ErrorState error={shipments.error} onRetry={shipments.refetch} />
            ) : normalizedShipments.length === 0 ? (
              <div className="text-xs text-[var(--pckal-text-muted)] bg-[var(--pckal-surface-2)] rounded-md p-3">
                Awaiting vendor pickup — no shipment record created yet.
              </div>
            ) : (
              <div className="space-y-2">
                {normalizedShipments.map((s) => (
                  <div
                    key={s.shipmentId}
                    className="text-xs bg-[var(--pckal-surface-2)] rounded-md p-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--pckal-text-muted)]"
                  >
                    <StatusBadge status={s.status} />
                    <span>{s.carrierName ? `Carrier: ${s.carrierName}` : 'No carrier yet'}</span>
                    {s.trackingNumber && <span className="font-mono text-[var(--pckal-text-primary)]">{s.trackingNumber}</span>}
                    {s.shippedAt && <span>Shipped {formatDateTime(s.shippedAt)}</span>}
                    {s.deliveredAt && <span>Delivered {formatDateTime(s.deliveredAt)}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {options.length > 0 && (
            <form id="fulfill-form" onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--pckal-border-1)] pt-4">
              <SelectField
                label="Transition to"
                required
                labelAction={<DbBadge obj="sp_update_vendor_order_status" />}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setFieldErrors({});
                }}
                error={fieldErrors.status}
              >
                <option value="">Select…</option>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>

              {status === 'cancelled' && (
                <div className="rounded-md bg-[var(--pckal-rose-bg)] text-[var(--pckal-danger-text)] ring-1 ring-[var(--pckal-rose-ring)] px-3 py-2 text-xs">
                  Cancelling restores all item quantities back to <span className="font-mono">Inventory</span> via{' '}
                  <span className="font-mono">Inventory_Transactions</span> and cannot be undone.
                </div>
              )}

              {needsTracking && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        </div>
      )}
    </Modal>
  );
}

export function VendorFulfillmentPage() {
  const orders = useApi(() => vendorApi.orders(), []);
  const [selected, setSelected] = useState<{ order: VendorOrderDto; initialStatus: string } | null>(null);
  const [editingTracking, setEditingTracking] = useState<VendorOrderDto | null>(null);
  const [cancelling, setCancelling] = useState<VendorOrderDto | null>(null);
  const [quickBusyId, setQuickBusyId] = useState<number | null>(null);
  const cancelSubmit = useFormSubmit();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const allOrders = orders.data ?? [];

  const counts = useMemo(
    () =>
      allOrders.reduce<Record<string, number>>((acc, o) => {
        acc[o.status] = (acc[o.status] ?? 0) + 1;
        return acc;
      }, {}),
    [allOrders],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allOrders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      const inId = String(o.vendorOrderId).includes(q.replace(/^#/, ''));
      const inItems = o.items.some(
        (i) => i.productName.toLowerCase().includes(q) || i.vendorSku.toLowerCase().includes(q),
      );
      const inTrack =
        o.shipment?.trackingNumber?.toLowerCase().includes(q) ||
        o.shipment?.carrierName?.toLowerCase().includes(q);
      return inId || inItems || Boolean(inTrack);
    });
  }, [allOrders, statusFilter, search]);

  const handleImmediateNext = async (o: VendorOrderDto) => {
    const next = IMMEDIATE_NEXT[o.status];
    if (!next) return;
    if (next.status === 'shipped') {
      // Shipped strictly requires non-empty carrierName + trackingNumber.
      setSelected({ order: o, initialStatus: 'shipped' });
      return;
    }
    if (quickBusyId === o.vendorOrderId) return;
    setQuickBusyId(o.vendorOrderId);
    try {
      await vendorApi.updateOrderStatus(o.vendorOrderId, { status: next.status });
      showToast('success', `Suborder #${o.vendorOrderId} → ${next.status}.`);
      orders.refetch();
    } catch (err) {
      toastError(err, 'Could not advance suborder status.');
    } finally {
      setQuickBusyId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelling) return;
    await cancelSubmit.run(async () => {
      try {
        await vendorApi.updateOrderStatus(cancelling.vendorOrderId, { status: 'cancelled' });
        showToast('success', `Suborder #${cancelling.vendorOrderId} cancelled and stock restored.`);
        setCancelling(null);
        orders.refetch();
      } catch (err) {
        toastError(err, 'Could not cancel suborder.');
      }
    });
  };

  const activeFilters: ActiveFilterChip[] = [];
  if (statusFilter !== 'all') {
    activeFilters.push({ key: 'status', label: `Status: ${statusFilter}`, onClear: () => setStatusFilter('all') });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setStatusFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Order fulfillment</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Process, ship, and complete customer suborders.</span>
          <DbBadge obj="Vendor_Orders" />
          <DbBadge obj="sp_update_vendor_order_status" />
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter suborders by status">
          {['all', 'pending', 'processing', 'shipped', 'completed', 'cancelled'].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={statusFilter === s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded-full text-xs font-medium ring-1 capitalize transition-colors ${
                statusFilter === s
                  ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                  : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
              }`}
            >
              {s === 'all' ? `All (${allOrders.length})` : `${s} (${counts[s] ?? 0})`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search suborders"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #, product, SKU, tracking…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filtered.length}
        totalCount={allOrders.length}
        itemLabel="suborders"
        className="mb-4"
      />

      {orders.loading ? (
        <SkeletonRows rows={5} cols={4} />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No suborders match"
          hint={
            allOrders.length
              ? 'Try another search term or status filter.'
              : 'Suborders appear here when customers check out items from your store.'
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((o) => {
            const suborderTotal = o.items.reduce((sum, i) => sum + i.lineTotal, 0);
            const next = IMMEDIATE_NEXT[o.status];
            const canCancel = o.status === 'pending' || o.status === 'processing';
            const hasTracking = Boolean(o.shipment?.carrierName || o.shipment?.trackingNumber);
            return (
              <div
                key={o.vendorOrderId}
                className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden flex flex-col"
              >
                <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--pckal-text-primary)] font-mono">
                      Suborder #{o.vendorOrderId}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[var(--pckal-gold-text)]">
                      {formatPHP(suborderTotal)}
                    </span>
                  </div>
                  <StatusBadge status={o.status} />
                </div>

                {(o.orderId != null || o.customerName || o.paymentStatus || o.orderDate) && (
                  <div className="px-4 py-1.5 bg-[var(--pckal-surface-1)] border-b border-[var(--pckal-border-1)] text-[11px] text-[var(--pckal-text-muted)] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    {o.orderId != null && <span>Order <span className="font-mono text-[var(--pckal-text-secondary)]">#{o.orderId}</span></span>}
                    {o.orderDate && <span>· {formatDate(o.orderDate)}</span>}
                    {o.customerName && <span>· {o.customerName}</span>}
                    {o.paymentStatus && <span>· Payment: {o.paymentStatus.replace(/_/g, ' ')}</span>}
                    {o.paymentMethod && <span>· {o.paymentMethod.replace(/_/g, ' ')}</span>}
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="space-y-1.5">
                    {o.items.map((i) => (
                      <div key={i.orderItemId} className="flex justify-between text-xs gap-3">
                        <span className="text-[var(--pckal-text-secondary)] truncate">
                          <span className="font-mono text-[var(--pckal-text-muted)]">{i.quantity}×</span> {i.productName}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--pckal-text-muted)] flex-none">
                          {formatPHP(i.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Inline shipment information */}
                  <div className="rounded-md bg-[var(--pckal-surface-2)] ring-1 ring-[var(--pckal-border-1)] px-3 py-2 text-[11px] text-[var(--pckal-text-muted)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <Truck className="w-3.5 h-3.5 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
                      {o.shipment ? (
                        <>
                          <StatusBadge status={o.shipment.status} />
                          {hasTracking ? (
                            <span className="truncate">
                              {o.shipment.carrierName ?? 'Carrier'} ·{' '}
                              <span className="font-mono text-[var(--pckal-text-primary)]">
                                {o.shipment.trackingNumber ?? '—'}
                              </span>
                            </span>
                          ) : (
                            <span>Awaiting vendor pickup</span>
                          )}
                        </>
                      ) : (
                        <span>Awaiting vendor pickup</span>
                      )}
                    </div>
                    {o.shipment && o.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => setEditingTracking(o)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pckal-accent-text)] hover:underline shrink-0"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Edit tracking</span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1" />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {next && (
                      <button
                        type="button"
                        disabled={quickBusyId === o.vendorOrderId}
                        onClick={() => handleImmediateNext(o)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#9929EA] text-white text-xs font-semibold hover:bg-[#8a1fd4] disabled:opacity-50"
                      >
                        <span>{quickBusyId === o.vendorOrderId ? 'Updating…' : next.label}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelected({ order: o, initialStatus: '' })}
                      className={`${
                        next ? '' : 'flex-1 '
                      }py-2 px-3 rounded-md text-xs font-medium ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]`}
                    >
                      {next ? 'Options' : 'View details'}
                    </button>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancelling(o)}
                        aria-label={`Cancel suborder #${o.vendorOrderId}`}
                        className="p-2 rounded-md ring-1 ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-rose-bg)]"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FulfillmentModal
        order={selected?.order ?? null}
        initialStatus={selected?.initialStatus ?? ''}
        onClose={() => setSelected(null)}
        onUpdated={orders.refetch}
      />

      <EditTrackingModal
        order={editingTracking}
        onClose={() => setEditingTracking(null)}
        onUpdated={orders.refetch}
      />

      <ConfirmModal
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={handleConfirmCancel}
        title={`Cancel suborder #${cancelling?.vendorOrderId ?? ''}`}
        message="Cancelling this suborder marks its shipment cancelled and automatically inserts return transactions in Inventory_Transactions to restore stock. This cannot be undone."
        confirmLabel="Cancel suborder"
        busy={cancelSubmit.pending}
      />
    </div>
  );
}
