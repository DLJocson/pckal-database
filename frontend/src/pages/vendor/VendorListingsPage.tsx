/*
    File: frontend/src/pages/vendor/VendorListingsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/listings, GET /api/products (product picker)
    Description: Vendor listings management (max-w-[1200px]) — search/status filters, StockBadge, quick Activate/Deactivate toggle, inline price & threshold editing, create/edit modal, and delete confirmation reflecting 409 LISTING_IN_USE behavior.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi/catalogApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Power, Search, Trash2, X } from 'lucide-react';
import { catalogApi, vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP, productDisplayName } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge, StockBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { VendorListingDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { getInputClassName, SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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

const STATUS_FILTERS = ['all', 'active', 'inactive', 'discontinued'] as const;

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

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Inline price & threshold editor state
  const [inlineId, setInlineId] = useState<number | null>(null);
  const [inlinePrice, setInlinePrice] = useState('');
  const [inlineThreshold, setInlineThreshold] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [inlineBusy, setInlineBusy] = useState(false);

  const productOptions = useMemo(() => {
    const existing = new Set((listings.data ?? []).map((l) => l.productId));
    return (products.data?.items ?? []).filter((p) => !existing.has(p.id) || editing?.productId === p.id);
  }, [products.data, listings.data, editing]);

  const hasEditingProductInOptions = useMemo(
    () => !editing || productOptions.some((p) => p.id === editing.productId),
    [editing, productOptions],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: listings.data?.length ?? 0 };
    for (const l of listings.data ?? []) {
      counts[l.status] = (counts[l.status] ?? 0) + 1;
    }
    return counts;
  }, [listings.data]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (listings.data ?? []).filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.productName.toLowerCase().includes(q) ||
        l.brand.toLowerCase().includes(q) ||
        l.vendorSku.toLowerCase().includes(q) ||
        l.categoryName.toLowerCase().includes(q)
      );
    });
  }, [listings.data, statusFilter, search]);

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

  const startInlineEdit = (l: VendorListingDto) => {
    setInlineId(l.vendorProductId);
    setInlinePrice(String(l.price));
    setInlineThreshold(String(l.lowStockThreshold));
    setInlineError(null);
  };

  const cancelInlineEdit = () => {
    setInlineId(null);
    setInlineError(null);
  };

  const saveInlineEdit = async (l: VendorListingDto) => {
    if (inlineBusy) return;
    const price = Number(inlinePrice);
    const threshold = Number(inlineThreshold);
    if (!Number.isFinite(price) || price <= 0) {
      setInlineError('Price must be > 0');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      setInlineError('Threshold must be >= 0 integer');
      return;
    }
    setInlineError(null);
    setInlineBusy(true);
    try {
      await vendorApi.updateListing(l.vendorProductId, { price, lowStockThreshold: threshold });
      showToast('success', `Updated ${l.vendorSku} pricing & threshold.`);
      setInlineId(null);
      listings.refetch();
    } catch (err) {
      const parsed = extractApiFormErrors(err, 'Could not update listing.');
      setInlineError(parsed.summary);
      toastError(err, 'Could not update listing.');
    } finally {
      setInlineBusy(false);
    }
  };

  const toggleListingStatus = async (l: VendorListingDto) => {
    if (togglingId === l.vendorProductId) return;
    const nextStatus = l.status === 'active' ? 'inactive' : 'active';
    setTogglingId(l.vendorProductId);
    try {
      await vendorApi.updateListing(l.vendorProductId, { status: nextStatus });
      showToast('success', `${l.vendorSku} is now ${nextStatus}.`);
      listings.refetch();
    } catch (err) {
      toastError(err, 'Could not change listing status.');
    } finally {
      setTogglingId(null);
    }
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
              {productDisplayName(l.brand, l.productName)}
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
        header: 'Price & Threshold',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (l) => l.price,
        render: (l) =>
          inlineId === l.vendorProductId ? (
            <div className="inline-flex flex-col items-end gap-1">
              <div className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  aria-label={`Inline price for ${l.vendorSku}`}
                  value={inlinePrice}
                  onChange={(e) => setInlinePrice(e.target.value)}
                  className="w-24 px-2 py-1 text-xs rounded border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] font-mono text-right focus:border-[#9929EA] outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  aria-label={`Inline low-stock threshold for ${l.vendorSku}`}
                  value={inlineThreshold}
                  onChange={(e) => setInlineThreshold(e.target.value)}
                  className="w-16 px-2 py-1 text-xs rounded border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] font-mono text-right focus:border-[#9929EA] outline-none"
                />
                <button
                  type="button"
                  disabled={inlineBusy}
                  onClick={() => saveInlineEdit(l)}
                  aria-label={`Save inline price and threshold for ${l.vendorSku}`}
                  className="p-1 rounded bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={inlineBusy}
                  onClick={cancelInlineEdit}
                  aria-label="Cancel inline edit"
                  className="p-1 rounded ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-muted)] hover:bg-[var(--pckal-hover)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {inlineError && <span className="text-[10px] text-[var(--pckal-danger-text)]">{inlineError}</span>}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2">
              <div>
                <div className="font-semibold text-[var(--pckal-gold-text)]">{formatPHP(l.price)}</div>
                <div className="text-[10px] text-[var(--pckal-text-muted)]">threshold: {l.lowStockThreshold}</div>
              </div>
              <button
                type="button"
                onClick={() => startInlineEdit(l)}
                title="Quick-edit price & threshold"
                aria-label={`Quick-edit price and threshold for ${l.vendorSku}`}
                className="p-1 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          ),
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
        render: (l) => {
          const isActive = l.status === 'active';
          const isToggling = togglingId === l.vendorProductId;
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={isToggling}
                onClick={() => toggleListingStatus(l)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ring-1 transition-colors disabled:opacity-45 ${
                  isActive
                    ? 'ring-[var(--pckal-border-2)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]'
                    : 'ring-[var(--pckal-emerald-ring)] bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)]'
                }`}
              >
                <Power className="w-3 h-3" aria-hidden="true" />
                <span>{isToggling ? 'Saving…' : isActive ? 'Deactivate' : 'Activate'}</span>
              </button>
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
          );
        },
      },
    ],
    [inlineId, inlinePrice, inlineThreshold, inlineError, inlineBusy, togglingId],
  );

  const activeFilters: ActiveFilterChip[] = [];
  if (statusFilter !== 'all') {
    activeFilters.push({ key: 'status', label: `Status: ${statusFilter}`, onClear: () => setStatusFilter('all') });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setStatusFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Listings</h1>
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
          <Plus className="w-4 h-4" aria-hidden="true" /> New listing
        </button>
      </div>

      {/* Filter & search toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter listings by status">
          {STATUS_FILTERS.map((s) => {
            const active = statusFilter === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 capitalize transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {s} ({statusCounts[s] ?? 0})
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
            aria-label="Search listings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, SKU, category…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredRows.length}
        totalCount={listings.data?.length ?? 0}
        itemLabel="listings"
        className="mb-4"
      />

      {listings.error ? (
        <ErrorState error={listings.error} onRetry={listings.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredRows}
          loading={listings.loading}
          caption="Vendor listings"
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
                  <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{l.vendorSku}</div>
                </div>
                <StatusBadge status={l.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[var(--pckal-gold-text)]">{formatPHP(l.price)}</span>
                <StockBadge qty={l.quantityOnHand} threshold={l.lowStockThreshold} />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => toggleListingStatus(l)}
                  className="px-2.5 py-1 rounded text-[11px] ring-1 ring-[var(--pckal-border-2)]"
                >
                  {l.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(l)}
                  className="px-2.5 py-1 rounded text-[11px] bg-[#9929EA] text-white"
                >
                  Edit
                </button>
              </div>
            </div>
          )}
          empty={
            <EmptyState
              title="No listings match"
              hint={listings.data?.length ? 'Try clearing your search or status filter.' : 'Create your first listing to start selling.'}
              action={
                !listings.data?.length ? (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium"
                  >
                    New listing
                  </button>
                ) : undefined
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
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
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
            {editing && !hasEditingProductInOptions && (
              <option value={editing.productId}>
                {productDisplayName(editing.brand, editing.productName)}
                {editing.variant ? ` (${editing.variant})` : ''}
              </option>
            )}
            {productOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {productDisplayName(p.brand, p.name)}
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
            Delete listing <span className="font-mono">{deleting?.vendorSku}</span> (
            {deleting ? productDisplayName(deleting.brand, deleting.productName) : ''})? Listings already referenced by
            orders, inventory transactions, or promotions cannot be deleted — set status to{' '}
            <span className="font-mono">inactive</span> or <span className="font-mono">discontinued</span> instead.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
