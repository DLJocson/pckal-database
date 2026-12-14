/*
    File: frontend/src/pages/vendor/VendorListingsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/listings, GET /api/products (product picker)
    Description: Vendor listings management — DataTable of all listings (SKU, price, status, stock, threshold) plus create/edit modal using shared form primitives and delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi/catalogApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { catalogApi, vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP, formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { VendorListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const productOptions = useMemo(() => {
    const existing = new Set((listings.data ?? []).map((l) => l.productId));
    return (products.data?.items ?? []).filter((p) => !existing.has(p.id) || editing?.productId === p.id);
  }, [products.data, listings.data, editing]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setError(null);
    setFieldErrors({});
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
    setFieldErrors({});
    setCreating(true);
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (form.productId == null) {
      nextFieldErrors.productId = 'Choose a product to list.';
    }
    if (!form.vendorSku.trim()) {
      nextFieldErrors.vendorSku = 'Vendor SKU is required.';
    }
    const price = Number(form.price);
    const qty = Number(form.quantityOnHand);
    const threshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(price) || price <= 0) {
      nextFieldErrors.price = 'Price must be a positive number.';
    }
    if (!Number.isInteger(qty) || qty < 0) {
      nextFieldErrors.quantityOnHand = 'Stock must be a non-negative whole number.';
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      nextFieldErrors.lowStockThreshold = 'Threshold must be a non-negative whole number.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await saveSubmit.run(async () => {
      try {
        const body = {
          productId: form.productId!,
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
        const parsed = extractApiFormErrors(err, 'Could not save listing.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await vendorApi.deleteListing(deleting.vendorProductId);
        showToast('success', 'Listing deleted.');
        setDeleting(null);
        listings.refetch();
      } catch (err) {
        toastError(err, 'Could not delete listing.');
      }
    });
  };

  const columns = useMemo<DataTableColumn<VendorListingDto>[]>(
    () => [
      {
        key: 'product',
        header: 'Product',
        sortable: true,
        sortValue: (l) => `${l.brand} ${l.productName}`,
        render: (l) => (
          <div>
            <div className="font-medium text-[var(--pckal-text-primary)]">
              {l.brand} {l.productName}
            </div>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">
              {l.categoryName}
              {l.variant ? ` · ${l.variant}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'vendorSku',
        header: 'Vendor SKU',
        sortable: true,
        sortValue: (l) => l.vendorSku,
        render: (l) => <span className="font-mono text-[var(--pckal-text-muted)]">{l.vendorSku}</span>,
      },
      {
        key: 'price',
        header: 'Price',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (l) => l.price,
        render: (l) => <span className="font-semibold">{formatPHP(l.price)}</span>,
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (l) => l.status,
        render: (l) => <StatusBadge status={l.status} />,
      },
      {
        key: 'quantityOnHand',
        header: 'Stock',
        align: 'center',
        numeric: true,
        sortable: true,
        sortValue: (l) => l.quantityOnHand,
        render: (l) => l.quantityOnHand,
      },
      {
        key: 'lowStockThreshold',
        header: 'Threshold',
        align: 'center',
        numeric: true,
        render: (l) => <span className="text-[var(--pckal-text-muted)]">{l.lowStockThreshold}</span>,
      },
      {
        key: 'listedAt',
        header: 'Listed',
        sortable: true,
        sortValue: (l) => l.listedAt,
        render: (l) => <span className="text-[var(--pckal-text-muted)]">{formatDate(l.listedAt)}</span>,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (l) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(l)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Edit ${l.vendorSku}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(l)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
              aria-label={`Delete ${l.vendorSku}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Listings
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Products you sell on the marketplace.</span>
            <DbBadge obj="vw_vendor_listing_pricing" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" /> New listing
        </button>
      </div>

      {listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={listings.data ?? []}
          loading={listings.loading}
          caption="Vendor listings"
          minWidthClass="min-w-[860px]"
          stickyLastColumn
          rowKey={(l) => l.vendorProductId}
          empty={
            <EmptyState
              title="No listings yet"
              hint="Create your first listing to start selling."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium"
                >
                  New listing
                </button>
              }
            />
          }
        />
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? `Edit listing — ${editing.vendorSku}` : 'New listing'}
        dirty={isDirty}
        width="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
              Cancel
            </button>
            <SubmitButton form="listing-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create listing'}
            </SubmitButton>
          </>
        }
      >
        <form id="listing-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
            <DbBadge obj="Vendor_Products" />
            <DbBadge obj="Inventory" />
          </div>
          <SelectField
            label="Product"
            required
            value={form.productId ?? ''}
            onChange={(e) => setForm({ ...form, productId: e.target.value ? Number(e.target.value) : null })}
            disabled={Boolean(editing)}
            hint={editing ? 'Product cannot be changed after creation.' : undefined}
            error={fieldErrors.productId}
          >
            <option value="">Select a product…</option>
            {productOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} {p.name}
                {p.variant ? ` (${p.variant})` : ''}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <TextInputField
              label="Vendor SKU"
              required
              mono
              value={form.vendorSku}
              onChange={(e) => setForm({ ...form, vendorSku: e.target.value })}
              placeholder="e.g. VND-RTX4090-01"
              error={fieldErrors.vendorSku}
            />
            <TextInputField
              label="Price (₱)"
              required
              type="number"
              min="0.01"
              step="0.01"
              mono
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="0.00"
              error={fieldErrors.price}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <SelectField
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ListingForm['status'] })}
              error={fieldErrors.status}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="discontinued">Discontinued</option>
            </SelectField>
            <TextInputField
              label="Stock on hand"
              type="number"
              min="0"
              step="1"
              mono
              value={form.quantityOnHand}
              onChange={(e) => setForm({ ...form, quantityOnHand: e.target.value })}
              error={fieldErrors.quantityOnHand}
            />
            <TextInputField
              label="Low-stock threshold"
              type="number"
              min="0"
              step="1"
              mono
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
              error={fieldErrors.lowStockThreshold}
            />
          </div>
          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete listing"
        message={
          <>
            Delete listing <span className="font-mono">{deleting?.vendorSku}</span> ({deleting?.brand}{' '}
            {deleting?.productName})? This removes the listing from the marketplace. Historical orders are preserved.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
