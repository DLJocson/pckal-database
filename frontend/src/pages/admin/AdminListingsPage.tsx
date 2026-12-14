/*
    File: frontend/src/pages/admin/AdminListingsPage.tsx
    Target Object(s): GET /api/admin/listings, PATCH/DELETE /api/admin/listings/:vendorProductId
    Description: Admin platform-wide listing oversight (max-w-[1200px]) — DataTable with StockBadge, regular price formatting, vendor/status/search filters, edit modal for Vendor_Products fields with read-only Inventory snapshot, and delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.listings, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP, productDisplayName } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge, StockBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { getInputClassName, SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

interface ListingForm {
  vendorSku: string;
  price: string;
  status: 'active' | 'inactive' | 'discontinued';
}

const STATUS_FILTERS = ['all', 'active', 'inactive', 'discontinued'] as const;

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
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [search, setSearch] = useState('');

  const openEdit = (l: AdminListingDto) => {
    setEditing(l);
    const nextForm: ListingForm = {
      vendorSku: l.vendorSku,
      price: String(l.price),
      status: (['active', 'inactive', 'discontinued'].includes(l.status) ? l.status : 'active') as ListingForm['status'],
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
    if (!Number.isFinite(price) || price <= 0) nextFieldErrors.price = 'Price must be positive.';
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

  const allListings = listings.data ?? [];
  const vendors = useMemo(
    () => [...new Set(allListings.map((l) => l.vendorName))].sort(),
    [allListings],
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allListings.filter((l) => {
      if (vendorFilter && l.vendorName !== vendorFilter) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.productName.toLowerCase().includes(q) ||
        l.brand.toLowerCase().includes(q) ||
        l.vendorSku.toLowerCase().includes(q) ||
        l.vendorName.toLowerCase().includes(q)
      );
    });
  }, [allListings, vendorFilter, statusFilter, search]);

  const columns = useMemo<DataTableColumn<AdminListingDto>[]>(
    () => [
      {
        key: 'vendorName',
        header: 'Vendor',
        sortable: true,
        sortValue: (l) => l.vendorName,
        render: (l) => <span className="text-[var(--pckal-text-secondary)] font-medium">{l.vendorName}</span>,
      },
      {
        key: 'productName',
        header: 'Product',
        sortable: true,
        sortValue: (l) => `${l.brand} ${l.productName}`,
        render: (l) => (
          <div className="font-medium text-[var(--pckal-text-primary)]">
            {productDisplayName(l.brand, l.productName)}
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
        header: 'Regular price',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (l) => l.price,
        render: (l) => <span className="font-semibold text-[var(--pckal-gold-text)]">{formatPHP(l.price)}</span>,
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
        render: (l) => <StockBadge qty={l.quantityOnHand} threshold={l.lowStockThreshold} />,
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
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Listings</h1>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
          <span>Every vendor listing across the marketplace (regular catalog price and live inventory level).</span>
          <DbBadge obj="Vendor_Products" />
          <DbBadge obj="Inventory" />
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by vendor"
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className={getInputClassName({ className: '!w-auto !py-1.5 !text-xs' })}
          >
            <option value="">All vendors ({vendors.length})</option>
            {vendors.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter listings by status">
            {STATUS_FILTERS.map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium ring-1 capitalize transition-colors ${
                    active
                      ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                      : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative w-full md:w-64">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search listings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, SKU, vendor…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      {listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={listings.loading}
          caption="Marketplace listings"
          minWidthClass="min-w-[860px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(l) => l.vendorProductId}
          mobileCardRender={(l) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--pckal-text-primary)]">
                    {productDisplayName(l.brand, l.productName)}
                  </div>
                  <div className="text-[11px] text-[var(--pckal-text-muted)]">
                    {l.vendorName} · <span className="font-mono">{l.vendorSku}</span>
                  </div>
                </div>
                <StatusBadge status={l.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-[var(--pckal-gold-text)]">{formatPHP(l.price)}</span>
                <StockBadge qty={l.quantityOnHand} threshold={l.lowStockThreshold} />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(l)}
                  className="px-2.5 py-1 rounded bg-[#9929EA] text-white"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(l)}
                  className="px-2.5 py-1 rounded ring-1 ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)]"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
          empty={<EmptyState title="No matching listings" />}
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
                {editing.vendorName} · {productDisplayName(editing.brand, editing.productName)}
              </span>
              <DbBadge obj="Vendor_Products" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInputField
                label="Vendor SKU"
                required
                mono
                value={form.vendorSku}
                onChange={(e) => setForm({ ...form, vendorSku: e.target.value })}
                error={fieldErrors.vendorSku}
              />
              <TextInputField
                label="Regular price (₱)"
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
                containerClassName="sm:col-span-2"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="discontinued">Discontinued</option>
              </SelectField>
            </div>

            <div className="rounded-lg bg-[var(--pckal-surface-2)] ring-1 ring-[var(--pckal-border-1)] p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium text-[var(--pckal-text-secondary)]">Inventory snapshot (read-only)</div>
                <div className="text-[11px] text-[var(--pckal-text-muted)]">
                  Stock adjustments are audited through <span className="font-mono">sp_adjust_inventory</span> in the
                  Vendor workspace.
                </div>
              </div>
              <StockBadge qty={editing.quantityOnHand} threshold={editing.lowStockThreshold} />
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
            Delete listing <span className="font-mono">{deleting?.vendorSku}</span> ({deleting?.vendorName})? Referenced
            listings with order history or inventory transactions cannot be deleted.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
