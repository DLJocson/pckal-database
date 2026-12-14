/*
    File: frontend/src/pages/customer/OrdersPage.tsx
    Target Object(s): GET /api/orders
    Description: Customer order history list showing order number, date, item count, payment status, and derived overall status; links to order detail.
    Prerequisites: frontend/src/api/api-endpoints.ts ordersApi, DataTable.tsx, StatusBadge.tsx
*/

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ordersApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import type { OrderListItemDto } from '../../types/api.types';

export function OrdersPage() {
  const orders = useApi(() => ordersApi.list(), []);
  const list = orders.data ?? [];

  const columns = useMemo<DataTableColumn<OrderListItemDto>[]>(
    () => [
      {
        key: 'id',
        header: 'Order',
        sortable: true,
        sortValue: (o) => o.id,
        render: (o) => (
          <Link
            to={`/orders/${o.id}`}
            className="font-mono font-semibold text-[var(--pckal-accent-text)] hover:text-[var(--pckal-magenta-text)]"
          >
            #{o.id}
          </Link>
        ),
      },
      {
        key: 'orderDate',
        header: 'Date',
        sortable: true,
        sortValue: (o) => o.orderDate,
        render: (o) => <span className="text-[var(--pckal-text-muted)]">{formatDateTime(o.orderDate)}</span>,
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
        key: 'total',
        header: 'Total',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (o) => o.payment?.amount ?? 0,
        render: (o) => <span className="font-semibold">{o.payment ? formatPHP(o.payment.amount) : '—'}</span>,
      },
      {
        key: 'payment',
        header: 'Payment',
        render: (o) => (
          <div className="space-y-1">
            <div className="text-[var(--pckal-text-secondary)]">{paymentMethodLabel(o.payment?.method)}</div>
            {o.payment && <StatusBadge status={o.payment.status} />}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        align: 'left',
        sortable: true,
        sortValue: (o) => o.status,
        render: (o) => (
          <div>
            <StatusBadge status={o.status} />
            <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5 whitespace-normal">
              {o.completionDate ? `Completed ${formatDate(o.completionDate)}` : 'In progress'}
            </div>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between gap-2 mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">My orders</h1>
        <DbBadge obj="Orders" />
      </div>

      {orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={list}
          loading={orders.loading}
          caption="Customer orders"
          minWidthClass="min-w-[720px]"
          rowKey={(o) => o.id}
          empty={
            <EmptyState
              title="No orders yet"
              hint="Place your first order from the catalog."
              action={
                <Link to="/catalog" className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
                  Browse catalog
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
}
