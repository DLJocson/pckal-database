/*
    File: frontend/src/pages/admin/AdminListingsPage.tsx
    Target Object(s): GET /api/admin/listings, PATCH/DELETE /api/admin/listings/:vendorProductId
    Description: Admin platform-wide listing oversight — DataTable of vendor listings with edit modal using shared form primitives and ConfirmModal delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.listings, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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
    setFieldErrors({});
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
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (!form.vendorSku.trim()) nextFieldErrors.vendorSku = 'Vendor SKU is required.';
    const price = Number(form.price);
    const qty = Number(form.quantityOnHand);
    const threshold = Number(form.lowStockThreshold);
    if (!Number.isFinite(price) || price <= 0) nextFieldErrors.price = 'Price must be positive.';
    if (!Number.isInteger(qty) || qty < 0) nextFieldErrors.quantityOnHand = 'Stock must be a non-negative whole number.';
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
        const parsed = extractApiFormErrors(err, 'Could not update listing.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await adminApi.listings.delete(deleting.vendorProductId);
        showToast('success', 'Listing deleted.');
        setDeleting(null);
        listings.refetch();
      } catch (err) {
        toastError(err, 'Could not delete listing.');
      }
    });
  };

  const vendors = useMemo(
    () => [...new Set((listings.data ?? []).map((l) => l.vendorName))].sort(),
    [listings.data],
  );
  const rows = useMemo(
    () => (listings.data ?? []).filter((l) => !vendorFilter || l.vendorName === vendorFilter),
    [listings.data, vendorFilter],
  );

  const columns = useMemo<DataTableColumn<AdminListingDto>[]>(
    () => [
      {
        key: 'vendorName',
        header: 'Vendor',
        sortable: true,
        sortValue: (l) => l.vendorName,
        render: (l) => <span className="text-[var(--pckal-text-secondary)]">{l.vendorName}</span>,
      },
      {
        key: 'productName',
        header: 'Product',
        sortable: true,
        sortValue: (l) => `${l.brand} ${l.productName}`,
        render: (l) => (
          <div className="font-medium text-[var(--pckal-text-primary)]">
            {l.brand} {l.productName}
          </div>
        ),
      },
      {
        key: 'vendorSku',
        header: 'SKU',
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
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (l) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(l)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Edit listing ${l.vendorSku}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(l)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
              aria-label={`Delete listing ${l.vendorSku}`}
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
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
          Listings
        </h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Every vendor listing across the marketplace.</span>
          <DbBadge obj="Vendor_Products" />
        </p>
      </div>

      <div className="mb-4">
        <select
          aria-label="Filter by vendor"
          value={vendorFilter}
          onChange={(e) => setVendorFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none"
        >
          <option value="">All vendors</option>
          {vendors.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={listings.loading}
          caption="Marketplace listings"
          minWidthClass="min-w-[960px]"
          stickyLastColumn
          rowKey={(l) => l.vendorProductId}
          empty={<EmptyState title="No listings" />}
        />
      )}

      <Modal
        open={editing !== null && form !== null}
        onClose={closeEdit}
        title={editing ? `Edit listing — ${editing.vendorSku}` : 'Edit listing'}
        dirty={isDirty}
        width="max-w-lg"
        footer={
          <>
            <button type="button" onClick={closeEdit} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
              Cancel
            </button>
            <SubmitButton form="admin-listing-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              Save changes
            </SubmitButton>
          </>
        }
      >
        {editing && form && (
          <form id="admin-listing-form" onSubmit={handleSubmit} className="space-y-3.5">
            <div className="text-xs text-[var(--pckal-text-muted)] flex flex-wrap items-center gap-2">
              <span>
                {editing.vendorName} · {editing.brand} {editing.productName}
              </span>
              <DbBadge obj="Vendor_Products" />
              <DbBadge obj="Inventory" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TextInputField
                label="Vendor SKU"
                required
                mono
                value={form.vendorSku}
                onChange={(e) => setForm({ ...form, vendorSku: e.target.value })}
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
                error={fieldErrors.price}
              />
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
        )}
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete listing"
        message={
          <>
            Delete listing <span className="font-mono">{deleting?.vendorSku}</span> ({deleting?.vendorName})? Historical
            orders are preserved.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
