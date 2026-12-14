/*
    File: frontend/src/pages/customer/OrdersPage.tsx
    Target Object(s): GET /api/orders
    Description: Customer order history page with order ID search, status filter pills, newest/oldest sorting, fn_calculate_order_total badge, and order summary cards linking to order details.
    Prerequisites: frontend/src/api/api-endpoints.ts ordersApi, StatusBadge.tsx, dto-mappers.ts
*/

import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ChevronRight, Package, Search } from 'lucide-react';
import { ordersApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateTime, formatPHP, paymentMethodLabel } from '../../api/dto-mappers';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import { getInputClassName } from '../../components/ui/FormField';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
] as const;

type StatusFilterKey = (typeof STATUS_FILTERS)[number]['key'];

export function OrdersPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') ?? 'all';
  const initialSort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const orders = useApi(() => ordersApi.list(), []);
  const list = orders.data ?? [];

  const [searchId, setSearchId] = useState(() => searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>(() =>
    STATUS_FILTERS.some((f) => f.key === initialStatus) ? (initialStatus as StatusFilterKey) : 'all',
  );
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>(initialSort);

  useEffect(() => {
    const next = new URLSearchParams();
    if (searchId.trim()) next.set('q', searchId.trim());
    if (statusFilter !== 'all') next.set('status', statusFilter);
    if (sortOrder !== 'newest') next.set('sort', sortOrder);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [searchId, statusFilter, sortOrder, searchParams, setSearchParams]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: list.length };
    for (const o of list) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [list]);

  const filtered = useMemo(() => {
    const term = searchId.trim().replace(/^#/, '');
    const next = list.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (term && !String(o.id).includes(term)) return false;
      return true;
    });
    next.sort((a, b) => {
      const diff = new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
      return sortOrder === 'newest' ? -diff : diff;
    });
    return next;
  }, [list, searchId, statusFilter, sortOrder]);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (searchId.trim()) {
      chips.push({ key: 'q', label: `Order #${searchId.trim().replace(/^#/, '')}`, onClear: () => setSearchId('') });
    }
    if (statusFilter !== 'all') {
      chips.push({ key: 'status', label: `Status: ${statusFilter}`, onClear: () => setStatusFilter('all') });
    }
    return chips;
  }, [searchId, statusFilter]);

  const clearFilters = () => {
    setSearchId('');
    setStatusFilter('all');
  };

  return (
    <div className="pckal-view-enter max-w-4xl mx-auto px-4 lg:px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">My orders</h1>
          <div className="text-xs text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>
              {orders.data
                ? `Showing ${filtered.length} of ${list.length} order${list.length === 1 ? '' : 's'}`
                : 'Order history and shipment progress'}
            </span>
            <DbBadge obj="Orders" />
            <DbBadge obj="fn_calculate_order_total" />
          </div>
        </div>
      </div>

      {/* Search, status pills & sort toolbar */}
      <div className="space-y-3 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search by Order ID"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Search Order ID (e.g. 104)"
              className={getInputClassName({ mono: true, className: '!pl-8 !py-1.5 !text-xs' })}
            />
          </div>
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)] self-start sm:self-auto"
          >
            <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter orders by status">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            const count = statusCounts[f.key] ?? 0;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(f.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>

        <ActiveFilterBar
          filters={activeFilters}
          onClearAll={clearFilters}
          showingCount={filtered.length}
          totalCount={list.length}
          itemLabel="orders"
        />
      </div>

      {orders.loading ? (
        <SkeletonRows rows={5} cols={4} />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : list.length === 0 ? (
        <EmptyState
          title="No orders yet"
          hint="Place your first order from the catalog."
          action={
            <Link
              to="/catalog"
              className="inline-flex items-center px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
            >
              Browse catalog
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching orders"
          hint="Try another order ID or switch the status filter."
          action={
            <button
              type="button"
              onClick={() => {
                setSearchId('');
                setStatusFilter('all');
              }}
              className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const paymentStatusKey = o.payment?.status === 'pending' ? 'pending_payment' : o.payment?.status;
            return (
              <Link
                key={o.id}
                to={`/orders/${o.id}`}
                state={{ backTo: `/orders${location.search}` }}
                className="block pckal-card-hover bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] hover:ring-[#9929EA]/50 p-4 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[var(--pckal-purple-soft-bg)] ring-1 ring-[var(--pckal-accent-border)] flex items-center justify-center flex-none">
                      <Package className="w-5 h-5 text-[var(--pckal-accent-text)]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[var(--pckal-text-primary)]">#{o.id}</span>
                        <StatusBadge status={o.status} />
                        {paymentStatusKey && <StatusBadge status={paymentStatusKey} />}
                      </div>
                      <div className="text-xs text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Placed {formatDateTime(o.orderDate)}</span>
                        <span>·</span>
                        <span>
                          {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}
                        </span>
                        {o.payment && (
                          <>
                            <span>·</span>
                            <span>{paymentMethodLabel(o.payment.method)}</span>
                          </>
                        )}
                        {o.completionDate && (
                          <>
                            <span>·</span>
                            <span>Completed {formatDate(o.completionDate)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-0">
                    <div className="text-left sm:text-right">
                      <div className="text-[10px] uppercase tracking-wide text-[var(--pckal-text-muted)]">Order total</div>
                      <div className="text-base font-bold font-mono tabular-nums text-[var(--pckal-text-primary)]">
                        {o.payment ? formatPHP(o.payment.amount) : '—'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--pckal-text-muted)] shrink-0" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
