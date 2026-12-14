/*
    File: frontend/src/pages/vendor/VendorInventoryPage.tsx
    Target Object(s): GET /api/vendor/inventory, GET /api/vendor/inventory/:id/transactions, POST /api/vendor/inventory/:id/adjust
    Description: Vendor inventory management (max-w-[1200px]) — amber low-stock warning banner, All/Low Stock/Out of Stock filter pills with counts, StockBadge rows, Adjust Inventory modal with live resulting-stock preview & sp_adjust_inventory sign rules, and paginated ledger modal.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, History, PackagePlus, Search } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDateTime, productDisplayName } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge, StockBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import type { InventoryRowDto, InventoryTransactionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { getInputClassName, SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

function TransactionsModal({ row, onClose }: { row: InventoryRowDto | null; onClose: () => void }) {
  const txns = useApi(
    () => (row ? vendorApi.inventoryTransactions(row.vendorProductId) : Promise.resolve([])),
    [row?.vendorProductId],
  );
  const list: InventoryTransactionDto[] = txns.data ?? [];

  const columns = useMemo<DataTableColumn<InventoryTransactionDto>[]>(
    () => [
      {
        key: 'transactionDate',
        header: 'Date',
        render: (t) => <span className="text-[var(--pckal-text-muted)]">{formatDateTime(t.transactionDate)}</span>,
      },
      {
        key: 'transactionType',
        header: 'Type',
        render: (t) => <StatusBadge status={t.transactionType} />,
      },
      {
        key: 'quantityChange',
        header: 'Change',
        align: 'right',
        numeric: true,
        render: (t) => (
          <span
            className={`font-semibold ${
              t.quantityChange >= 0 ? 'text-[var(--pckal-emerald-text)]' : 'text-[var(--pckal-danger-text)]'
            }`}
          >
            {t.quantityChange > 0 ? `+${t.quantityChange}` : t.quantityChange}
          </span>
        ),
      },
      {
        key: 'balanceAfter',
        header: 'Balance',
        align: 'right',
        numeric: true,
        render: (t) => (
          <span className="font-mono tabular-nums text-[var(--pckal-text-secondary)]">
            {t.balanceAfter != null ? t.balanceAfter : '—'}
          </span>
        ),
      },
      {
        key: 'reason',
        header: 'Reason',
        align: 'left',
        render: (t) => <span className="text-[var(--pckal-text-muted)] whitespace-normal">{t.reason ?? '—'}</span>,
      },
    ],
    [],
  );

  return (
    <Modal
      open={row !== null}
      onClose={onClose}
      title={row ? `Stock history — ${row.vendorSku}` : 'Stock history'}
      width="max-w-2xl"
    >
      <div className="mb-3 flex items-center gap-2 text-[11px] text-[var(--pckal-text-muted)]">
        <span>Audited inventory movements</span>
        <DbBadge obj="Inventory_Transactions" />
      </div>
      {txns.error ? (
        <ErrorState error={txns.error} onRetry={txns.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={list}
          loading={txns.loading}
          loadingRows={4}
          pageSize={15}
          caption="Inventory transactions"
          minWidthClass="min-w-[540px]"
          rowKey={(t) => t.id}
          empty={
            <div className="text-sm text-[var(--pckal-text-muted)] py-6 text-center">
              No inventory transactions recorded.
            </div>
          }
        />
      )}
    </Modal>
  );
}

type StockFilter = 'all' | 'low' | 'out';

export function VendorInventoryPage() {
  const inventory = useApi(() => vendorApi.inventory(), []);
  const [adjusting, setAdjusting] = useState<InventoryRowDto | null>(null);
  const [historyFor, setHistoryFor] = useState<InventoryRowDto | null>(null);
  const [txnType, setTxnType] = useState<'restock' | 'adjustment' | 'return'>('restock');
  const [qtyChange, setQtyChange] = useState('');
  const [reason, setReason] = useState('');
  const { pending: busy, run } = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');

  const allRows = inventory.data ?? [];
  const lowCount = useMemo(
    () => allRows.filter((r) => r.quantityOnHand > 0 && r.quantityOnHand <= r.lowStockThreshold).length,
    [allRows],
  );
  const outCount = useMemo(() => allRows.filter((r) => r.quantityOnHand <= 0).length, [allRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (stockFilter === 'low' && !(r.quantityOnHand > 0 && r.quantityOnHand <= r.lowStockThreshold)) return false;
      if (stockFilter === 'out' && r.quantityOnHand > 0) return false;
      if (!q) return true;
      return (
        r.productName.toLowerCase().includes(q) ||
        r.brand.toLowerCase().includes(q) ||
        r.vendorSku.toLowerCase().includes(q)
      );
    });
  }, [allRows, stockFilter, search]);

  const openAdjust = (row: InventoryRowDto) => {
    setAdjusting(row);
    setTxnType('restock');
    setQtyChange('');
    setReason('');
    setError(null);
    setFieldErrors({});
  };

  const parsedChange = qtyChange.trim() === '' ? null : Number(qtyChange);
  const hasValidInt = parsedChange !== null && Number.isInteger(parsedChange);
  const resultingStock = adjusting && hasValidInt ? adjusting.quantityOnHand + parsedChange : null;
  const requiresPositive = txnType === 'restock' || txnType === 'return';

  const handleAdjust = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!adjusting) return;
    setError(null);
    setFieldErrors({});
    const change = Number(qtyChange);
    if (!Number.isInteger(change) || change === 0) {
      const msg = 'Enter a non-zero whole-number quantity change.';
      setFieldErrors({ quantityChange: msg });
      setError(msg);
      return;
    }
    if (requiresPositive && change <= 0) {
      const msg = `${txnType === 'restock' ? 'Restock' : 'Return'} transactions require a positive quantity (> 0).`;
      setFieldErrors({ quantityChange: msg });
      setError(msg);
      return;
    }
    if (adjusting.quantityOnHand + change < 0) {
      const msg = `Resulting stock cannot go below 0 (current on hand: ${adjusting.quantityOnHand}).`;
      setFieldErrors({ quantityChange: msg });
      setError(msg);
      return;
    }

    await run(async () => {
      try {
        await vendorApi.adjustInventory(adjusting.vendorProductId, {
          transactionType: txnType,
          quantityChange: change,
          reason: reason.trim() || undefined,
        });
        showToast('success', 'Inventory adjusted.');
        setAdjusting(null);
        inventory.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Adjustment rejected by the database.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const columns = useMemo<DataTableColumn<InventoryRowDto>[]>(
    () => [
      {
        key: 'product',
        header: 'Product',
        sortable: true,
        sortValue: (row) => `${row.brand} ${row.productName}`,
        render: (row) => (
          <div className="font-medium text-[var(--pckal-text-primary)]">
            {productDisplayName(row.brand, row.productName)}
          </div>
        ),
      },
      {
        key: 'vendorSku',
        header: 'SKU',
        sortable: true,
        sortValue: (row) => row.vendorSku,
        render: (row) => <span className="font-mono text-[var(--pckal-text-muted)]">{row.vendorSku}</span>,
      },
      {
        key: 'quantityOnHand',
        header: 'Stock level',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (row) => row.quantityOnHand,
        render: (row) => <StockBadge qty={row.quantityOnHand} threshold={row.lowStockThreshold} />,
      },
      {
        key: 'lowStockThreshold',
        header: 'Threshold',
        align: 'center',
        numeric: true,
        render: (row) => <span className="text-[var(--pckal-text-muted)]">{row.lowStockThreshold}</span>,
      },
      {
        key: 'listingStatus',
        header: 'Listing',
        sortable: true,
        sortValue: (row) => row.listingStatus,
        render: (row) => <StatusBadge status={row.listingStatus} />,
      },
      {
        key: 'updatedAt',
        header: 'Updated',
        sortable: true,
        sortValue: (row) => row.updatedAt,
        render: (row) => (
          <span className="text-[var(--pckal-text-muted)]">{row.updatedAt ? formatDateTime(row.updatedAt) : '—'}</span>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openAdjust(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#9929EA] text-white hover:bg-[#8a1fd4]"
            >
              <PackagePlus className="w-3 h-3" aria-hidden="true" /> Adjust
            </button>
            <button
              type="button"
              onClick={() => setHistoryFor(row)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Transaction history for ${row.vendorSku}`}
            >
              <History className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  const activeFilters: ActiveFilterChip[] = [];
  if (stockFilter !== 'all') {
    activeFilters.push({
      key: 'stock',
      label: stockFilter === 'low' ? 'Low Stock' : 'Out of Stock',
      onClear: () => setStockFilter('all'),
    });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setStockFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Inventory</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Stock levels across your listings. Adjustments are logged via <span className="font-mono text-xs">sp_adjust_inventory</span>.
        </p>
      </div>

      {/* Amber low-stock warning banner */}
      {!inventory.loading && (lowCount > 0 || outCount > 0) && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-4 py-3 text-xs"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {outCount > 0 && `${outCount} out-of-stock`}
              {outCount > 0 && lowCount > 0 && ' and '}
              {lowCount > 0 && `${lowCount} low-stock`} listing{outCount + lowCount === 1 ? '' : 's'} need attention.
            </span>
          </div>
          <DbBadge obj="vw_low_stock_inventory" />
        </div>
      )}

      {/* Filter pills & search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter inventory by stock alert">
          {(
            [
              { key: 'all', label: `All (${allRows.length})` },
              { key: 'low', label: `Low Stock (${lowCount})` },
              { key: 'out', label: `Out of Stock (${outCount})` },
            ] as const
          ).map((f) => {
            const active = stockFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStockFilter(f.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search inventory"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or SKU…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredRows.length}
        totalCount={allRows.length}
        itemLabel="inventory rows"
        className="mb-4"
      />

      {inventory.error ? (
        <ErrorState error={inventory.error} onRetry={inventory.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredRows}
          loading={inventory.loading}
          caption="Vendor inventory"
          minWidthClass="min-w-[820px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(row) => row.vendorProductId}
          mobileCardRender={(row) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--pckal-text-primary)]">
                    {productDisplayName(row.brand, row.productName)}
                  </div>
                  <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">
                    {row.vendorSku} · threshold {row.lowStockThreshold}
                  </div>
                </div>
                <StatusBadge status={row.listingStatus} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <StockBadge qty={row.quantityOnHand} threshold={row.lowStockThreshold} />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openAdjust(row)}
                    className="px-2.5 py-1 rounded bg-[#9929EA] text-white font-medium"
                  >
                    Adjust
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFor(row)}
                    className="p-1.5 rounded ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-muted)]"
                    aria-label={`Transaction history for ${row.vendorSku}`}
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
          empty={
            <EmptyState
              title="No matching inventory rows"
              hint={allRows.length ? 'Try another filter or search query.' : 'Create listings first — inventory rows appear automatically.'}
            />
          }
        />
      )}

      <Modal
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting ? `Adjust stock — ${adjusting.vendorSku}` : 'Adjust stock'}
        dirty={qtyChange.length > 0 || reason.length > 0}
        width="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAdjusting(null)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
              Cancel
            </button>
            <SubmitButton form="adjust-form" pending={busy} pendingLabel="Applying…">
              Apply adjustment
            </SubmitButton>
          </>
        }
      >
        {adjusting && (
          <form id="adjust-form" onSubmit={handleAdjust} className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
              <DbBadge obj="sp_adjust_inventory" />
              <DbBadge obj="trg_inventory_transaction_after_insert" />
            </div>

            {/* Current & live resulting stock preview */}
            <div className="rounded-lg bg-[var(--pckal-surface-2)] ring-1 ring-[var(--pckal-border-1)] p-3 flex items-center justify-between text-xs">
              <div>
                <div className="text-[11px] text-[var(--pckal-text-muted)]">Current stock</div>
                <div className="font-mono tabular-nums text-sm font-bold text-[var(--pckal-text-primary)]">
                  {adjusting.quantityOnHand}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[var(--pckal-text-muted)]">Resulting stock</div>
                {resultingStock === null ? (
                  <div className="font-mono text-sm text-[var(--pckal-text-muted)]">—</div>
                ) : (
                  <div
                    className={`font-mono tabular-nums text-sm font-bold ${
                      resultingStock < 0 || (requiresPositive && parsedChange! <= 0) || parsedChange === 0
                        ? 'text-[var(--pckal-danger-text)]'
                        : parsedChange! > 0
                          ? 'text-[var(--pckal-emerald-text)]'
                          : 'text-[var(--pckal-amber-text)]'
                    }`}
                  >
                    {resultingStock}
                  </div>
                )}
              </div>
            </div>

            <SelectField
              label="Transaction type"
              value={txnType}
              onChange={(e) => {
                setTxnType(e.target.value as typeof txnType);
                setFieldErrors((prev) => ({ ...prev, quantityChange: '' }));
              }}
              error={fieldErrors.transactionType}
            >
              <option value="restock">Restock (incoming shipment, +)</option>
              <option value="return">Return (customer return, +)</option>
              <option value="adjustment">Manual adjustment (+ or −)</option>
            </SelectField>

            <TextInputField
              label="Quantity change"
              required
              type="number"
              min={requiresPositive ? 1 : undefined}
              step="1"
              mono
              value={qtyChange}
              onChange={(e) => {
                setQtyChange(e.target.value);
                if (fieldErrors.quantityChange) {
                  setFieldErrors((prev) => ({ ...prev, quantityChange: '' }));
                }
              }}
              placeholder={requiresPositive ? 'e.g. 25' : 'e.g. 10 or -3'}
              hint={
                requiresPositive
                  ? 'Must be a positive whole number (> 0).'
                  : 'Positive to add stock, negative to remove. Resulting stock cannot go below 0.'
              }
              error={fieldErrors.quantityChange}
            />

            <TextInputField
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Supplier delivery PO-123"
              error={fieldErrors.reason}
            />
            <FormErrorSummary error={error} />
          </form>
        )}
      </Modal>

      <TransactionsModal row={historyFor} onClose={() => setHistoryFor(null)} />
    </div>
  );
}
