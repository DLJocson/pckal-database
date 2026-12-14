/*
    File: frontend/src/pages/customer/OrdersPage.tsx
    Target Object(s): GET /api/orders
    Description: Customer order history list showing order number, date, item count, payment status, and derived overall status; links to order detail.
    Prerequisites: frontend/src/api/api-endpoints.ts ordersApi, StatusBadge component
*/

import { Link } from 'react-router-dom';
import { ordersApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';

export function OrdersPage() {
  const orders = useApi(() => ordersApi.list(), []);
  const list = orders.data ?? [];

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between gap-2 mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">My orders</h1>
        <DbBadge obj="Orders" />
      </div>

      {orders.loading ? (
        <SkeletonRows rows={6} cols={4} />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No orders yet"
          hint="Place your first order from the catalog."
          action={
            <Link to="/catalog" className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
              Browse catalog
            </Link>
          }
        />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Order</th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Items</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                  <th className="px-4 py-2.5 font-semibold">Payment</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((o) => (
                  <tr key={o.id} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <Link to={`/orders/${o.id}`} className="font-mono font-semibold text-[var(--pckal-accent-text)] hover:text-[var(--pckal-magenta-text)]">
                        #{o.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{formatDateTime(o.orderDate)}</td>
                    <td className="px-4 py-3 text-center font-mono">{o.itemCount}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{o.payment ? formatPHP(o.payment.amount) : '—'}</td>
                    <td className="px-4 py-3">
                      <div className="text-[var(--pckal-text-secondary)]">{paymentMethodLabel(o.payment?.method)}</div>
                      {o.payment && <StatusBadge status={o.payment.status} />}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                      <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">
                        {o.completionDate ? `Completed ${formatDate(o.completionDate)}` : 'In progress'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}