/*
    File: frontend/src/pages/vendor/VendorInventoryPage.tsx
    Target Object(s): GET /api/vendor/inventory, GET /api/vendor/inventory/:id/transactions, POST /api/vendor/inventory/:id/adjust
    Description: Vendor inventory page — stock table (SKU, on-hand, threshold, listing status, last updated) with an adjust modal (restock / adjustment / return + signed quantity + reason) and a per-listing transaction-history modal backed by sp_adjust_inventory.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, Modal.tsx, StatusBadge.tsx
*/

import { useState, type FormEvent } from 'react';
import { History, PackagePlus } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDateTime } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { InventoryRowDto, InventoryTransactionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

function TransactionsModal({ row, onClose }: { row: InventoryRowDto | null; onClose: () => void }) {
  const txns = useApi(
    () => (row ? vendorApi.inventoryTransactions(row.vendorProductId) : Promise.resolve([])),
    [row?.vendorProductId],
  );
  const list: InventoryTransactionDto[] = txns.data ?? [];

  return (
    <Modal
      open={row !== null}
      onClose={onClose}
      title={
        row ? (
          <>
            Stock history — {row.vendorSku} <DbBadge obj="Inventory_Transactions" />
          </>
        ) : (
          ''
        )
      }
      width="max-w-2xl"
    >
      {txns.loading ? (
        <SkeletonRows rows={4} cols={4} />
      ) : txns.error ? (
        <ErrorState error={txns.error} onRetry={txns.refetch} />
      ) : list.length === 0 ? (
        <div className="text-sm text-[var(--pckal-text-muted)] py-6 text-center">No inventory transactions recorded.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-xs">
            <thead>
              <tr className="text-left text-[11px] text-[var(--pckal-text-muted)]">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Type</th>
                <th className="py-2 pr-3 font-semibold text-right">Change</th>
                <th className="py-2 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.id} className="border-t border-[var(--pckal-border-1)]">
                  <td className="py-2 pr-3 text-[var(--pckal-text-muted)]">{formatDateTime(t.transactionDate)}</td>
                  <td className="py-2 pr-3"><StatusBadge status={t.transactionType} /></td>
                  <td className={`py-2 pr-3 text-right font-mono font-semibold ${t.quantityChange >= 0 ? 'text-[var(--pckal-emerald-text)]' : 'text-[var(--pckal-danger-text)]'}`}>
                    {t.quantityChange > 0 ? `+${t.quantityChange}` : t.quantityChange}
                  </td>
                  <td className="py-2 text-[var(--pckal-text-muted)]">{t.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openAdjust = (row: InventoryRowDto) => {
    setAdjusting(row);
    setTxnType('restock');
    setQtyChange('');
    setReason('');
    setError(null);
  };

  const handleAdjust = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!adjusting) return;
    const change = Number(qtyChange);
    if (!Number.isInteger(change) || change === 0) {
      setError('Enter a non-zero whole-number quantity change.');
      return;
    }
    if (adjusting.quantityOnHand + change < 0) {
      setError(`Resulting stock cannot go below 0 (current on hand: ${adjusting.quantityOnHand}).`);
      return;
    }
    setError(null);
    setBusy(true);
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
      setError(err instanceof ApiError ? err.message : 'Adjustment rejected by the database.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none';

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Inventory
          <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
            <DbBadge obj="Inventory" />
            <DbBadge obj="Inventory_Transactions" />
            <DbBadge obj="vw_low_stock_inventory" />
            <DbBadge obj="sp_adjust_inventory" />
            <DbBadge obj="trg_inventory_transaction_after_insert" />
          </span>
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Stock levels across your listings. Adjustments are recorded in the transaction log.
        </p>
      </div>

      {inventory.loading ? (
        <SkeletonRows rows={6} cols={5} />
      ) : inventory.error ? (
        <ErrorState error={inventory.error} onRetry={inventory.refetch} />
      ) : (inventory.data ?? []).length === 0 ? (
        <EmptyState title="No inventory rows" hint="Create listings first — inventory rows appear automatically." />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold text-right">On hand</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Threshold</th>
                  <th className="px-4 py-2.5 font-semibold">Listing</th>
                  <th className="px-4 py-2.5 font-semibold">Updated</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(inventory.data ?? []).map((row) => {
                  const low = row.quantityOnHand <= row.lowStockThreshold;
                  return (
                    <tr key={row.vendorProductId} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--pckal-text-primary)]">{row.brand} {row.productName}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[var(--pckal-text-muted)]">{row.vendorSku}</td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold ${low ? 'text-[var(--pckal-amber-text)]' : 'text-[var(--pckal-text-primary)]'}`}>
                        {row.quantityOnHand}
                        {row.quantityOnHand <= 0 && <span className="text-[var(--pckal-danger-text)]"> · out</span>}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-[var(--pckal-text-muted)]">{row.lowStockThreshold}</td>
                      <td className="px-4 py-3"><StatusBadge status={row.listingStatus} /></td>
                      <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{row.updatedAt ? formatDateTime(row.updatedAt) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => openAdjust(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[#9929EA] text-white hover:bg-[#8a1fd4]"
                          >
                            <PackagePlus className="w-3 h-3" /> Adjust
                          </button>
                          <button
                            onClick={() => setHistoryFor(row)}
                            className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
                            aria-label="Transaction history"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={adjusting !== null}
        onClose={() => setAdjusting(null)}
        title={
          adjusting ? (
            <>
              Adjust stock — {adjusting.vendorSku} <DbBadge obj="sp_adjust_inventory" />{' '}
              <DbBadge obj="trg_inventory_transaction_after_insert" />{' '}
              <DbBadge obj="Inventory_Transactions" />
            </>
          ) : (
            ''
          )
        }
        dirty={qtyChange.length > 0 || reason.length > 0}
        width="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setAdjusting(null)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="adjust-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Applying…' : 'Apply adjustment'}
            </button>
          </>
        }
      >
        {adjusting && (
          <form id="adjust-form" onSubmit={handleAdjust} className="space-y-3.5">
            <div className="text-xs text-[var(--pckal-text-muted)]">
              Current on hand: <span className="font-mono font-semibold text-[var(--pckal-text-primary)]">{adjusting.quantityOnHand}</span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Transaction type</label>
              <select value={txnType} onChange={(e) => setTxnType(e.target.value as typeof txnType)} className={inputCls}>
                <option value="restock">Restock (incoming shipment)</option>
                <option value="return">Return (customer return)</option>
                <option value="adjustment">Manual adjustment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Quantity change *</label>
              <input
                required
                type="number"
                step="1"
                value={qtyChange}
                onChange={(e) => setQtyChange(e.target.value)}
                className={`${inputCls} font-mono`}
                placeholder="e.g. 25 or -3"
              />
              <div className="text-[10px] text-[var(--pckal-text-muted)] mt-1">Positive to add stock, negative to remove. Resulting stock cannot go below zero.</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Reason</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="e.g. Supplier delivery PO-123" />
            </div>
            {error && <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>}
          </form>
        )}
      </Modal>

      <TransactionsModal row={historyFor} onClose={() => setHistoryFor(null)} />
    </div>
  );
}