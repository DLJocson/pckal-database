/*
    File: frontend/src/pages/admin/AdminListingsPage.tsx
    Target Object(s): GET /api/admin/listings, PATCH/DELETE /api/admin/listings/:vendorProductId
    Description: Admin platform-wide listing oversight — every vendor listing with vendor, product, SKU, price, stock, and status; inline edit modal for SKU/price/status/stock/threshold and delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.listings, Modal.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { AdminListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

interface ListingForm {
  vendorSku: string;
  price: string;
  status: 'active' | 'inactive' | 'discontinued';
  quantityOnHand: string;
  lowStockThreshold: string;
}

export function AdminListingsPage() {
  const listings = useApi(() => adminApi.listings.list(), []);
  const [editing, setEditing] = useState<AdminListingDto | null>(null);
  const [deleting, setDeleting] = useState<AdminListingDto | null>(null);
  const [form, setForm] = useState<ListingForm | null>(null);
  const [initialForm, setInitialForm] = useState<ListingForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vendorFilter, setVendorFilter] = useState('');

  const openEdit = (l: AdminListingDto) => {
    setEditing(l);
    const nextForm: ListingForm = {
      vendorSku: l.vendorSku,
      price: String(l.price),
      status: (['active', 'inactive', 'discontinued'].includes(l.status) ? l.status : 'active') as ListingForm['status'],
      quantityOnHand: String(l.quantityOnHand),
      lowStockThreshold: String(l.lowStockThreshold),
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
  };

  const closeEdit = () => {
    setEditing(null);
    setForm(null);
    setInitialForm(null);
  };

  const isDirty = form != null && initialForm != null && JSON.stringify(form) !== JSON.stringify(initialForm);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!editing || !form) return;
    setError(null);
    const price = Number(form.price);
    const qty = Number(form.quantityOnHand);
    const threshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(price) || price <= 0) {
      setError('Price must be positive.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 0 || !Number.isInteger(threshold) || threshold < 0) {
      setError('Stock and threshold must be non-negative whole numbers.');
      return;
    }
    setBusy(true);
    try {
      await adminApi.listings.update(editing.vendorProductId, {
        vendorSku: form.vendorSku.trim(),
        price,
        status: form.status,
        quantityOnHand: qty,
        lowStockThreshold: threshold,
      });
      showToast('success', 'Listing updated.');
      closeEdit();
      listings.refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update listing.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminApi.listings.delete(deleting.vendorProductId);
      showToast('success', 'Listing deleted.');
      setDeleting(null);
      listings.refetch();
    } catch (err) {
      toastError(err, 'Could not delete listing.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none';

  const vendors = useMemo(
    () => [...new Set((listings.data ?? []).map((l) => l.vendorName))].sort(),
    [listings.data],
  );
  const rows = useMemo(
    () => (listings.data ?? []).filter((l) => !vendorFilter || l.vendorName === vendorFilter),
    [listings.data, vendorFilter],
  );

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Listings
          <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
            <DbBadge obj="Vendor_Products" />
            <DbBadge obj="Inventory" />
          </span>
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Every vendor listing across the marketplace.</p>
      </div>

      <div className="mb-4">
        <select
          value={vendorFilter}
          onChange={(e) => setVendorFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none"
        >
          <option value="">All vendors</option>
          {vendors.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
      </div>

      {listings.loading ? (
        <SkeletonRows rows={8} cols={7} />
      ) : listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState title="No listings" />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Vendor</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Price</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Stock</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.vendorProductId} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3 text-[var(--pckal-text-secondary)]">{l.vendorName}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{l.brand} {l.productName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--pckal-text-muted)]">{l.vendorSku}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{formatPHP(l.price)}</td>
                    <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                    <td className="px-4 py-3 text-center font-mono">{l.quantityOnHand}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(l)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]" aria-label="Edit listing">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(l)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]" aria-label="Delete listing">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={editing !== null && form !== null}
        onClose={closeEdit}
        title={
          editing ? (
            <>
              Edit listing — {editing.vendorSku} <DbBadge obj="Vendor_Products" />{' '}
              <DbBadge obj="Inventory" />
            </>
          ) : (
            <>
              Edit listing <DbBadge obj="Vendor_Products" /> <DbBadge obj="Inventory" />
            </>
          )
        }
        dirty={isDirty}
        width="max-w-lg"
        footer={
          <>
            <button type="button" onClick={closeEdit} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="admin-listing-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </>
        }
      >
        {editing && form && (
          <form id="admin-listing-form" onSubmit={handleSubmit} className="space-y-3.5">
            <div className="text-xs text-[var(--pckal-text-muted)]">
              {editing.vendorName} · {editing.brand} {editing.productName}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Vendor SKU</label>
                <input value={form.vendorSku} onChange={(e) => setForm({ ...form, vendorSku: e.target.value })} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Price (₱)</label>
                <input type="number" min="0.01" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ListingForm['status'] })} className={inputCls}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="discontinued">Discontinued</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Stock on hand</label>
                <input type="number" min="0" step="1" value={form.quantityOnHand} onChange={(e) => setForm({ ...form, quantityOnHand: e.target.value })} className={`${inputCls} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Low-stock threshold</label>
                <input type="number" min="0" step="1" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className={`${inputCls} font-mono`} />
              </div>
            </div>
            {error && <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>}
          </form>
        )}
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={
          <>
            Delete listing <DbBadge obj="Vendor_Products" />
          </>
        }
        width="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setDeleting(null)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="button" onClick={handleDelete} disabled={busy} className="px-4 py-1.5 rounded-md bg-[var(--pckal-danger-text)] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-sm text-[var(--pckal-text-secondary)]">
          Delete listing <span className="font-mono">{deleting?.vendorSku}</span> ({deleting?.vendorName})? Historical orders are preserved.
        </p>
      </Modal>
    </div>
  );
}