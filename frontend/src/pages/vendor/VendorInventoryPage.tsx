/*
    File: frontend/src/pages/vendor/VendorInventoryPage.tsx
    Target Object(s): GET /api/vendor/inventory, GET /api/vendor/inventory/:id/transactions, POST /api/vendor/inventory/:id/adjust
    Description: Vendor inventory page — DataTable of stock levels (SKU, on-hand, threshold, listing status, last updated) with an adjust modal using shared form primitives and a per-listing transaction-history modal backed by sp_adjust_inventory.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { History, PackagePlus } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDateTime } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import type { InventoryRowDto, InventoryTransactionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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
      title={row ? `Stock history — ${row.vendorSku}` : ''}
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
          caption="Inventory transactions"
          minWidthClass="min-w-[560px]"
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

  const openAdjust = (row: InventoryRowDto) => {
    setAdjusting(row);
    setTxnType('restock');
    setQtyChange('');
    setReason('');
    setError(null);
    setFieldErrors({});
  };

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
            {row.brand} {row.productName}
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
        header: 'On hand',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (row) => row.quantityOnHand,
        render: (row) => {
          const low = row.quantityOnHand <= row.lowStockThreshold;
          return (
            <span className={`font-semibold ${low ? 'text-[var(--pckal-amber-text)]' : 'text-[var(--pckal-text-primary)]'}`}>
              {row.quantityOnHand}
              {row.quantityOnHand <= 0 && <span className="text-[var(--pckal-danger-text)]"> · out</span>}
            </span>
          );
        },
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
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#9929EA] text-white hover:bg-[#8a1fd4]"
            >
              <PackagePlus className="w-3 h-3" /> Adjust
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

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Inventory
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Stock levels across your listings. Adjustments are recorded in the transaction log.</span>
          <DbBadge obj="Inventory" />
          <DbBadge obj="vw_low_stock_inventory" />
        </p>
      </div>

      {inventory.error ? (
        <ErrorState error={inventory.error} onRetry={inventory.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={inventory.data ?? []}
          loading={inventory.loading}
          caption="Vendor inventory"
          minWidthClass="min-w-[820px]"
          stickyLastColumn
          rowKey={(row) => row.vendorProductId}
          empty={<EmptyState title="No inventory rows" hint="Create listings first — inventory rows appear automatically." />}
        />
      )}

      <Modal
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={adjusting ? `Adjust stock — ${adjusting.vendorSku}` : ''}
        dirty={qtyChange.length > 0 || reason.length > 0}
        width="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setAdjusting(null)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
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
            <div className="text-xs text-[var(--pckal-text-muted)]">
              Current on hand:{' '}
              <span className="font-mono font-semibold text-[var(--pckal-text-primary)]">{adjusting.quantityOnHand}</span>
            </div>
            <SelectField
              label="Transaction type"
              value={txnType}
              onChange={(e) => setTxnType(e.target.value as typeof txnType)}
              error={fieldErrors.transactionType}
            >
              <option value="restock">Restock (incoming shipment)</option>
              <option value="return">Return (customer return)</option>
              <option value="adjustment">Manual adjustment</option>
            </SelectField>
            <TextInputField
              label="Quantity change"
              required
              type="number"
              step="1"
              mono
              value={qtyChange}
              onChange={(e) => setQtyChange(e.target.value)}
              placeholder="e.g. 25 or -3"
              hint="Positive to add stock, negative to remove. Resulting stock cannot go below zero."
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
