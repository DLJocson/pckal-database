/*
    File: frontend/src/pages/vendor/VendorPromotionsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/promotions
    Description: Vendor promotions CRUD (max-w-[1200px]) — filter pills with counts, discount-first table sorted by state & startDate, inactive-listing selection fix, disabled listing selector on edit, live promo price preview, and overlap trigger hints.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP, productDisplayName } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { VendorListingDto, VendorPromotionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { getInputClassName, SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

interface PromoForm {
  vendorProductId: number | null;
  type: 'fixed_amount' | 'percentage';
  value: string;
  startDate: string;
  endDate: string;
}

const STATE_RANK: Record<VendorPromotionDto['state'], number> = {
  active: 0,
  upcoming: 1,
  expired: 2,
};

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function VendorPromotionsPage() {
  const promos = useApi(() => vendorApi.promotions(), []);
  const listings = useApi(() => vendorApi.listListings(), []);
  const [editing, setEditing] = useState<VendorPromotionDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<VendorPromotionDto | null>(null);
  const [form, setForm] = useState<PromoForm>({
    vendorProductId: null,
    type: 'percentage',
    value: '10',
    startDate: todayIso(0),
    endDate: todayIso(7),
  });
  const [initialForm, setInitialForm] = useState<PromoForm>(form);
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | 'active' | 'upcoming' | 'expired'>('all');
  const [search, setSearch] = useState('');

  // Fix inactive-listing bug: keep the currently edited promotion's listing selectable even if inactive/discontinued.
  const selectableListings = useMemo(
    () =>
      (listings.data ?? []).filter(
        (l) => l.status === 'active' || (editing != null && l.vendorProductId === editing.vendorProductId),
      ),
    [listings.data, editing],
  );

  const listingMap = useMemo(() => {
    const map = new Map<number, VendorListingDto>();
    for (const l of listings.data ?? []) {
      map.set(l.vendorProductId, l);
    }
    return map;
  }, [listings.data]);

  const openCreate = () => {
    const defaults: PromoForm = {
      vendorProductId: null,
      type: 'percentage',
      value: '10',
      startDate: todayIso(0),
      endDate: todayIso(7),
    };
    setEditing(null);
    setForm(defaults);
    setInitialForm(defaults);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const openEdit = (p: VendorPromotionDto) => {
    setEditing(p);
    const nextForm: PromoForm = {
      vendorProductId: p.vendorProductId,
      type: p.type,
      value: String(p.value),
      startDate: p.startDate?.slice(0, 10) ?? '',
      endDate: p.endDate?.slice(0, 10) ?? '',
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const selectedListing = useMemo(
    () => (form.vendorProductId != null ? listingMap.get(form.vendorProductId) ?? null : null),
    [form.vendorProductId, listingMap],
  );

  const previewPromoPrice = useMemo(() => {
    if (!selectedListing) return null;
    const val = Number(form.value);
    if (!Number.isFinite(val) || val <= 0) return null;
    const discounted =
      form.type === 'percentage'
        ? selectedListing.price * (1 - val / 100)
        : selectedListing.price - val;
    return {
      regular: selectedListing.price,
      promo: Math.max(0, Number(discounted.toFixed(2))),
      exceedsRegular: form.type === 'fixed_amount' && val >= selectedListing.price,
    };
  }, [selectedListing, form.type, form.value]);

  const listingMeta = useCallback(
    (id: number) => {
      const l = listingMap.get(id);
      return l ? `${l.brand} · ${l.vendorSku}` : `Listing #${id}`;
    },
    [listingMap],
  );

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (form.vendorProductId == null) {
      nextFieldErrors.vendorProductId = 'Choose a listing to promote.';
    }
    const value = Number(form.value);
    if (!Number.isFinite(value) || value <= 0) {
      nextFieldErrors.value = 'Discount value must be greater than 0.';
    } else if (form.type === 'percentage' && value > 100) {
      nextFieldErrors.value = 'Percentage discounts cannot exceed 100%.';
    }
    if (!form.startDate) {
      nextFieldErrors.startDate = 'Start date is required.';
    }
    if (!form.endDate) {
      nextFieldErrors.endDate = 'End date is required.';
    } else if (form.startDate && form.endDate < form.startDate) {
      nextFieldErrors.endDate = 'End date must be on or after the start date.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await saveSubmit.run(async () => {
      try {
        const body = {
          vendorProductId: form.vendorProductId!,
          type: form.type,
          value,
          startDate: form.startDate,
          endDate: form.endDate,
        };
        if (editing) {
          await vendorApi.updatePromotion(editing.id, {
            type: body.type,
            value: body.value,
            startDate: body.startDate,
            endDate: body.endDate,
          });
          showToast('success', 'Promotion updated.');
        } else {
          await vendorApi.createPromotion(body);
          showToast('success', 'Promotion created.');
        }
        setCreating(false);
        promos.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not save promotion.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await vendorApi.deletePromotion(deleting.id);
        showToast('success', 'Promotion deleted.');
        setDeleting(null);
        promos.refetch();
      } catch (err) {
        toastError(err, 'Could not delete promotion.');
      }
    });
  };

  const allPromos = promos.data ?? [];

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: allPromos.length, active: 0, upcoming: 0, expired: 0 };
    for (const p of allPromos) {
      c[p.state] = (c[p.state] ?? 0) + 1;
    }
    return c;
  }, [allPromos]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...allPromos]
      .filter((p) => {
        if (filter !== 'all' && p.state !== filter) return false;
        if (!q) return true;
        const l = listingMap.get(p.vendorProductId);
        return (
          p.productName.toLowerCase().includes(q) ||
          Boolean(l && (l.vendorSku.toLowerCase().includes(q) || l.brand.toLowerCase().includes(q)))
        );
      })
      .sort((a, b) => {
        const rankDiff = (STATE_RANK[a.state] ?? 9) - (STATE_RANK[b.state] ?? 9);
        if (rankDiff !== 0) return rankDiff;
        return a.startDate.localeCompare(b.startDate);
      });
  }, [allPromos, filter, search, listingMap]);

  const columns = useMemo<DataTableColumn<VendorPromotionDto>[]>(
    () => [
      {
        key: 'value',
        header: 'Discount',
        sortable: true,
        sortValue: (p) => p.value,
        render: (p) => (
          <div>
            <span className="font-mono font-bold text-[var(--pckal-gold-text)]">
              {p.type === 'percentage' ? `${p.value}% OFF` : `${formatPHP(p.value)} OFF`}
            </span>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">
              {p.type === 'percentage' ? 'Percentage' : 'Fixed amount'}
            </div>
          </div>
        ),
      },
      {
        key: 'productName',
        header: 'Listing',
        sortable: true,
        sortValue: (p) => p.productName,
        render: (p) => {
          const l = listingMap.get(p.vendorProductId);
          return (
            <div>
              <div className="font-medium text-[var(--pckal-text-primary)]">{p.productName}</div>
              <div className="text-[10px] font-mono text-[var(--pckal-text-muted)]">
                {listingMeta(p.vendorProductId)}
                {l ? ` · Reg ${formatPHP(l.price)}` : ''}
              </div>
            </div>
          );
        },
      },
      {
        key: 'startDate',
        header: 'Window',
        sortable: true,
        sortValue: (p) => p.startDate,
        render: (p) => (
          <span className="text-[var(--pckal-text-muted)]">
            {formatDate(p.startDate)} → {formatDate(p.endDate)}
          </span>
        ),
      },
      {
        key: 'state',
        header: 'State',
        sortable: true,
        sortValue: (p) => STATE_RANK[p.state] ?? 9,
        render: (p) => <StatusBadge status={p.state} />,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (p) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(p)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Edit promotion for ${p.productName}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(p)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
              aria-label={`Delete promotion for ${p.productName}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [listingMap, listingMeta],
  );

  const activeFilters: ActiveFilterChip[] = [];
  if (filter !== 'all') {
    activeFilters.push({ key: 'state', label: `State: ${filter}`, onClear: () => setFilter('all') });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Promotions</h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Discounts applied automatically at checkout. Overlapping date windows per listing are blocked by DB triggers.</span>
            <DbBadge obj="vw_active_promotions" />
            <DbBadge obj="fn_calculate_promotional_price" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> New promotion
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter promotions by state">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'active', label: `Active (${counts.active})` },
              { key: 'upcoming', label: `Upcoming (${counts.upcoming})` },
              { key: 'expired', label: `Expired (${counts.expired})` },
            ] as const
          ).map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.key)}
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
            aria-label="Search promotions"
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
        showingCount={list.length}
        totalCount={allPromos.length}
        itemLabel="promotions"
        className="mb-4"
      />

      {promos.error ? (
        <ErrorState error={promos.error} onRetry={promos.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={list}
          loading={promos.loading}
          caption="Vendor promotions"
          minWidthClass="min-w-[820px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(p) => p.id}
          mobileCardRender={(p) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-[var(--pckal-gold-text)]">
                    {p.type === 'percentage' ? `${p.value}% OFF` : `${formatPHP(p.value)} OFF`}
                  </div>
                  <div className="font-medium text-[var(--pckal-text-primary)]">{p.productName}</div>
                  <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{listingMeta(p.vendorProductId)}</div>
                </div>
                <StatusBadge status={p.state} />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[var(--pckal-text-muted)]">
                  {formatDate(p.startDate)} → {formatDate(p.endDate)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="px-2.5 py-1 rounded bg-[#9929EA] text-white"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(p)}
                    className="px-2.5 py-1 rounded ring-1 ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}
          empty={
            <EmptyState
              title="No matching promotions"
              hint={allPromos.length ? 'Try another filter or search term.' : 'Create a promotion to discount one of your listings.'}
            />
          }
        />
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? 'Edit promotion' : 'New promotion'}
        dirty={isDirty}
        width="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
              Cancel
            </button>
            <SubmitButton form="promo-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create promotion'}
            </SubmitButton>
          </>
        }
      >
        <form id="promo-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--pckal-text-muted)]">
            <DbBadge obj="Promotions" />
            <DbBadge obj={editing ? 'trg_promotion_before_update' : 'trg_promotion_before_insert'} />
          </div>

          <SelectField
            label="Listing"
            required
            disabled={Boolean(editing)}
            value={form.vendorProductId ?? ''}
            onChange={(e) => setForm({ ...form, vendorProductId: e.target.value ? Number(e.target.value) : null })}
            hint={editing ? 'Listing cannot be reassigned when editing an existing promotion.' : undefined}
            error={fieldErrors.vendorProductId}
          >
            <option value="">Select a listing…</option>
            {selectableListings.map((l) => (
              <option key={l.vendorProductId} value={l.vendorProductId}>
                {productDisplayName(l.brand, l.productName)} — {l.vendorSku} ({formatPHP(l.price)})
                {l.status !== 'active' ? ` [${l.status}]` : ''}
              </option>
            ))}
          </SelectField>

          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Discount type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PromoForm['type'] })}
              error={fieldErrors.type}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed_amount">Fixed amount (₱)</option>
            </SelectField>
            <TextInputField
              label={form.type === 'percentage' ? 'Percent off (1–100)' : 'Amount off (₱)'}
              required
              type="number"
              min="0.01"
              max={form.type === 'percentage' ? '100' : undefined}
              step="0.01"
              mono
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              error={fieldErrors.value}
            />
          </div>

          {previewPromoPrice && (
            <div className="rounded-lg bg-[var(--pckal-emerald-bg)] ring-1 ring-[var(--pckal-emerald-ring)] px-3 py-2.5 text-xs flex items-center justify-between gap-2">
              <span className="text-[var(--pckal-emerald-text)] font-medium">
                {previewPromoPrice.exceedsRegular
                  ? 'Fixed discount meets/exceeds regular price (clamped to ₱0.00)'
                  : 'Estimated promotional price'}
              </span>
              <span className="font-mono tabular-nums">
                <span className="line-through text-[var(--pckal-text-muted)] mr-2">
                  {formatPHP(previewPromoPrice.regular)}
                </span>
                <span className="font-bold text-[var(--pckal-emerald-text)]">
                  {formatPHP(previewPromoPrice.promo)}
                </span>
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <TextInputField
              label="Start date"
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              error={fieldErrors.startDate}
            />
            <TextInputField
              label="End date"
              required
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              hint="Cannot overlap another promotion on the same listing."
              error={fieldErrors.endDate}
            />
          </div>
          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete promotion"
        message={
          <>
            Delete the promotion on <span className="font-medium">{deleting?.productName}</span>? The listing price
            reverts to regular immediately.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
