/*
    File: frontend/src/pages/admin/AdminOrdersPage.tsx
    Target Object(s): GET /api/admin/orders, GET /api/admin/orders/:id
    Description: Admin platform order oversight (max-w-[1200px]) — DataTable of every customer order with customer, vendor split, item count, order/payment status, and amount; status chips + search filters; row click opens a detail modal breaking the order into vendor suborders with items and shipment tracking.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.orders, DataTable.tsx, Modal.tsx, StatusBadge.tsx
*/

import { useMemo, useState } from 'react';
import { Package, Search } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { AdminOrderDetailDto, AdminOrderListItemDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { getInputClassName } from '../../components/ui/FormField';

const ORDER_STATUSES = ['all', 'pending', 'processing', 'completed', 'cancelled'] as const;
type OrderStatusFilter = (typeof ORDER_STATUSES)[number];

function paymentLabel(p: AdminOrderListItemDto['payment']): string {
  if (!p) return '—';
  return p.status === 'pending' ? 'pending_payment' : p.status;
}

export function AdminOrdersPage() {
  const orders = useApi(() => adminApi.orders.list(), []);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const detail = useApi<AdminOrderDetailDto | null>(
    () => (selectedId == null ? Promise.resolve(null) : adminApi.orders.get(selectedId)),
    [selectedId],
  );

  const allOrders = orders.data ?? [];

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allOrders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(o.id) === q ||
        o.id.toString().includes(q.replace(/^#/, '')) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerUsername.toLowerCase().includes(q) ||
        (o.vendors ?? '').toLowerCase().includes(q)
      );
    });
  }, [allOrders, statusFilter, search]);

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

  const columns = useMemo<DataTableColumn<AdminOrderListItemDto>[]>(
    () => [
      {
        key: 'id',
        header: 'Order',
        sortable: true,
        sortValue: (o) => o.id,
        render: (o) => (
          <div>
            <div className="font-mono font-semibold text-[var(--pckal-text-primary)]">#{o.id}</div>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">{formatDate(o.orderDate)}</div>
          </div>
        ),
      },
      {
        key: 'customerName',
        header: 'Customer',
        sortable: true,
        sortValue: (o) => o.customerName,
        render: (o) => (
          <div>
            <div className="text-[var(--pckal-text-secondary)]">{o.customerName}</div>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">@{o.customerUsername}</div>
          </div>
        ),
      },
      {
        key: 'vendors',
        header: 'Vendors',
        sortable: true,
        sortValue: (o) => o.vendorCount,
        render: (o) => (
          <div>
            <div className="font-mono tabular-nums text-[var(--pckal-text-secondary)]">
              {o.vendorCount} {o.vendorCount === 1 ? 'store' : 'stores'}
            </div>
            <div className="text-[10px] text-[var(--pckal-text-muted)] max-w-[220px] truncate">{o.vendors ?? '—'}</div>
          </div>
        ),
      },
      {
        key: 'itemCount',
        header: 'Items',
        align: 'center',
        numeric: true,
        sortable: true,
        sortValue: (o) => o.itemCount,
        render: (o) => o.itemCount,
      },
      {
        key: 'status',
        header: 'Order status',
        sortable: true,
        sortValue: (o) => o.status,
        render: (o) => <StatusBadge status={o.status} />,
      },
      {
        key: 'payment',
        header: 'Payment',
        sortable: true,
        sortValue: (o) => o.payment?.status ?? '',
        render: (o) =>
          o.payment ? (
            <div className="space-y-0.5">
              <StatusBadge status={paymentLabel(o.payment)} />
              <div className="text-[10px] text-[var(--pckal-text-muted)] font-mono">
                {o.payment.method.replace('simulated_', '')}
                {o.payment.reference ? ` · ${o.payment.reference}` : ''}
              </div>
            </div>
          ) : (
            <span className="text-[var(--pckal-text-muted)]">—</span>
          ),
      },
      {
        key: 'amount',
        header: 'Amount',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (o) => o.payment?.amount ?? 0,
        render: (o) =>
          o.payment ? (
            <span className="font-mono tabular-nums font-semibold">{formatPHP(o.payment.amount)}</span>
          ) : (
            <span className="text-[var(--pckal-text-muted)]">—</span>
          ),
      },
    ],
    [],
  );

  const d = detail.data;

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Orders</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Every customer purchase and its vendor suborders, payments, and shipments.</span>
          <DbBadge obj="Orders" />
          <DbBadge obj="Vendor_Orders" />
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter orders by status">
          {ORDER_STATUSES.map((s) => {
            const active = statusFilter === s;
            const count = s === 'all' ? allOrders.length : allOrders.filter((o) => o.status === s).length;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 capitalize transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {s} ({count})
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search orders"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #, customer, or store…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredOrders.length}
        totalCount={allOrders.length}
        itemLabel="orders"
        className="mb-4"
      />

      {orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredOrders}
          loading={orders.loading}
          caption="Platform orders"
          minWidthClass="min-w-[860px]"
          pageSize={15}
          rowKey={(o) => o.id}
          onRowClick={(o) => setSelectedId(o.id)}
          empty={<EmptyState title="No orders" hint="Customer orders will appear here once checkout runs." />}
        />
      )}

      <Modal
        open={selectedId != null}
        onClose={() => setSelectedId(null)}
        title={d ? `Order #${d.id} — ${d.customerName}` : `Order #${selectedId ?? ''}`}
        width="max-w-2xl"
      >
        {detail.loading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : detail.error ? (
          <ErrorState error={detail.error} onRetry={detail.refetch} />
        ) : d ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--pckal-text-muted)]">Customer</div>
                <div className="font-medium text-[var(--pckal-text-primary)]">{d.customerName}</div>
                <div className="text-[10px] text-[var(--pckal-text-muted)]">@{d.customerUsername}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--pckal-text-muted)]">Placed</div>
                <div className="font-medium text-[var(--pckal-text-primary)]">{formatDate(d.orderDate)}</div>
                {d.completionDate && (
                  <div className="text-[10px] text-[var(--pckal-text-muted)]">Completed {formatDate(d.completionDate)}</div>
                )}
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--pckal-text-muted)]">Payment</div>
                {d.payment ? (
                  <>
                    <StatusBadge status={d.payment.status === 'pending' ? 'pending_payment' : d.payment.status} />
                    <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">
                      {d.payment.method.replace('simulated_', '')}
                      {d.payment.reference ? ` · ${d.payment.reference}` : ''}
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--pckal-text-muted)]">—</span>
                )}
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--pckal-text-muted)]">Total</div>
                <div className="font-mono font-bold text-[var(--pckal-gold-text)]">{formatPHP(d.grandTotal)}</div>
                <div className="text-[10px] text-[var(--pckal-text-muted)]">
                  <StatusBadge status={d.overallStatus} />
                </div>
              </div>
            </div>

            <div className="rounded-md ring-1 ring-[var(--pckal-border-1)] bg-[var(--pckal-surface-2)] px-3 py-2 text-[var(--pckal-text-secondary)]">
              {d.shippingAddress}
            </div>

            <div className="space-y-3">
              {d.vendorOrders.map((vo) => (
                <div key={vo.vendorOrderId} className="rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
                  <div className="px-3 py-2 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="w-3.5 h-3.5 text-[var(--pckal-text-muted)]" aria-hidden="true" />
                      <span className="font-semibold text-[var(--pckal-text-primary)]">{vo.vendorName}</span>
                      <span className="font-mono text-[10px] text-[var(--pckal-text-muted)]">suborder #{vo.vendorOrderId}</span>
                    </div>
                    <StatusBadge status={vo.status} />
                  </div>
                  <table className="w-full text-[11px]">
                    <tbody>
                      {vo.items.map((item) => (
                        <tr key={item.orderItemId} className="border-t border-[var(--pckal-border-1)]">
                          <td className="px-3 py-1.5">
                            <div className="text-[var(--pckal-text-primary)]">{item.productName}</div>
                            <div className="text-[10px] text-[var(--pckal-text-muted)] font-mono">{item.vendorSku}</div>
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums text-[var(--pckal-text-muted)]">
                            {item.quantity} × {formatPHP(item.unitPrice)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono tabular-nums font-semibold">
                            {formatPHP(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {vo.shipment && (
                    <div className="px-3 py-2 border-t border-[var(--pckal-border-1)] text-[10px] text-[var(--pckal-text-muted)] flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        Shipment: <StatusBadge status={vo.shipment.status} />
                      </span>
                      {vo.shipment.carrierName && <span>Carrier: {vo.shipment.carrierName}</span>}
                      {vo.shipment.trackingNumber && <span className="font-mono">{vo.shipment.trackingNumber}</span>}
                      {vo.shipment.shippedAt && <span>Shipped {formatDate(vo.shipment.shippedAt)}</span>}
                      {vo.shipment.deliveredAt && <span>Delivered {formatDate(vo.shipment.deliveredAt)}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
