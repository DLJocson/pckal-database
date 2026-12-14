/*
    File: frontend/src/pages/vendor/VendorListingsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/listings, GET /api/products (product picker)
    Description: Vendor listings management — table of all listings (SKU, price, status, stock, threshold) plus create/edit modal (product select, vendor SKU, price, status, initial stock) and delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi/catalogApi, Modal.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { catalogApi, vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP, formatDate } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { VendorListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

interface ListingForm {
  productId: number | null;
  vendorSku: string;
  price: string;
  status: 'active' | 'inactive' | 'discontinued';
  quantityOnHand: string;
  lowStockThreshold: string;
}

const EMPTY_FORM: ListingForm = {
  productId: null,
  vendorSku: '',
  price: '',
  status: 'active',
  quantityOnHand: '0',
  lowStockThreshold: '5',
};

export function VendorListingsPage() {
  const listings = useApi(() => vendorApi.listListings(), []);
  const products = useApi(() => catalogApi.products({ limit: 100 }), []);
  const [editing, setEditing] = useState<VendorListingDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<VendorListingDto | null>(null);
  const [form, setForm] = useState<ListingForm>(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState<ListingForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productOptions = useMemo(() => {
    const existing = new Set((listings.data ?? []).map((l) => l.productId));
    return (products.data?.items ?? []).filter((p) => !existing.has(p.id) || editing?.productId === p.id);
  }, [products.data, listings.data, editing]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setError(null);
    setCreating(true);
  };

  const openEdit = (l: VendorListingDto) => {
    setEditing(l);
    const nextForm: ListingForm = {
      productId: l.productId,
      vendorSku: l.vendorSku,
      price: String(l.price),
      status: (['active', 'inactive', 'discontinued'].includes(l.status) ? l.status : 'active') as ListingForm['status'],
      quantityOnHand: String(l.quantityOnHand),
      lowStockThreshold: String(l.lowStockThreshold),
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
    setCreating(true);
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    if (form.productId == null) {
      setError('Choose a product to list.');
      return;
    }
    const price = Number(form.price);
    const qty = Number(form.quantityOnHand);
    const threshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(price) || price <= 0) {
      setError('Price must be a positive number.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 0 || !Number.isInteger(threshold) || threshold < 0) {
      setError('Stock and threshold must be non-negative whole numbers.');
      return;
    }
    setBusy(true);
    try {
      const body = {
        productId: form.productId,
        vendorSku: form.vendorSku.trim(),
        price,
        status: form.status,
        quantityOnHand: qty,
        lowStockThreshold: threshold,
      };
      if (editing) {
        await vendorApi.updateListing(editing.vendorProductId, body);
        showToast('success', 'Listing updated.');
      } else {
        await vendorApi.createListing(body);
        showToast('success', 'Listing created.');
      }
      setCreating(false);
      listings.refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save listing.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await vendorApi.deleteListing(deleting.vendorProductId);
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

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Listings
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Vendor_Products" />
              <DbBadge obj="Inventory" />
              <DbBadge obj="vw_vendor_listing_pricing" />
            </span>
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Products you sell on the marketplace.</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" /> New listing
        </button>
      </div>

      {listings.loading ? (
        <SkeletonRows rows={6} cols={6} />
      ) : listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : (listings.data ?? []).length === 0 ? (
        <EmptyState
          title="No listings yet"
          hint="Create your first listing to start selling."
          action={
            <button onClick={openCreate} className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium">
              New listing
            </button>
          }
        />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">Vendor SKU</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Price</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Stock</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Threshold</th>
                  <th className="px-4 py-2.5 font-semibold">Listed</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(listings.data ?? []).map((l) => (
                  <tr key={l.vendorProductId} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{l.brand} {l.productName}</div>
                      <div className="text-[10px] text-[var(--pckal-text-muted)]">{l.categoryName}{l.variant ? ` · ${l.variant}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--pckal-text-muted)]">{l.vendorSku}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{formatPHP(l.price)}</td>
                    <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                    <td className="px-4 py-3 text-center font-mono">{l.quantityOnHand}</td>
                    <td className="px-4 py-3 text-center font-mono text-[var(--pckal-text-muted)]">{l.lowStockThreshold}</td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{formatDate(l.listedAt)}</td>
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
        open={creating}
        onClose={() => setCreating(false)}
        title={
          <>
            {editing ? `Edit listing — ${editing.vendorSku}` : 'New listing'}{' '}
            <DbBadge obj="Vendor_Products" /> <DbBadge obj="Inventory" />
          </>
        }
        dirty={isDirty}
        width="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="listing-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create listing'}
            </button>
          </>
        }
      >
        <form id="listing-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Product *</label>
            <select
              required
              value={form.productId ?? ''}
              onChange={(e) => setForm({ ...form, productId: e.target.value ? Number(e.target.value) : null })}
              disabled={Boolean(editing)}
              className={inputCls}
            >
              <option value="">Select a product…</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.name}{p.variant ? ` (${p.variant})` : ''}
                </option>
              ))}
            </select>
            {editing && <div className="text-[10px] text-[var(--pckal-text-muted)] mt-1">Product cannot be changed after creation.</div>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Vendor SKU *</label>
              <input required value={form.vendorSku} onChange={(e) => setForm({ ...form, vendorSku: e.target.value })} className={`${inputCls} font-mono`} placeholder="e.g. VND-RTX4090-01" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Price (₱) *</label>
              <input required type="number" min="0.01" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={`${inputCls} font-mono`} placeholder="0.00" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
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
          Delete listing <span className="font-mono">{deleting?.vendorSku}</span> ({deleting?.brand} {deleting?.productName})?
          This removes the listing from the marketplace. Historical orders are preserved.
        </p>
      </Modal>
    </div>
  );
}