/*
    File: frontend/src/pages/vendor/VendorPromotionsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/promotions
    Description: Vendor promotions CRUD — DataTable with state filters, create/edit modal using shared form primitives, and delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { VendorListingDto, VendorPromotionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

interface PromoForm {
  vendorProductId: number | null;
  type: 'fixed_amount' | 'percentage';
  value: string;
  startDate: string;
  endDate: string;
}

const EMPTY: PromoForm = { vendorProductId: null, type: 'percentage', value: '', startDate: '', endDate: '' };

export function VendorPromotionsPage() {
  const promos = useApi(() => vendorApi.promotions(), []);
  const listings = useApi(() => vendorApi.listListings(), []);
  const [editing, setEditing] = useState<VendorPromotionDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<VendorPromotionDto | null>(null);
  const [form, setForm] = useState<PromoForm>(EMPTY);
  const [initialForm, setInitialForm] = useState<PromoForm>(EMPTY);
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | 'active' | 'upcoming' | 'expired'>('all');

  const activeListings = useMemo(
    () => (listings.data ?? []).filter((l) => l.status === 'active'),
    [listings.data],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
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

  const listingLabel = useCallback(
    (id: number) => {
      const l = (listings.data ?? []).find((x) => x.vendorProductId === id) as VendorListingDto | undefined;
      return l ? `${l.brand} ${l.productName} (${l.vendorSku})` : `Listing #${id}`;
    },
    [listings.data],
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
      nextFieldErrors.value = 'Value must be a positive number.';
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
          await vendorApi.updatePromotion(editing.id, body);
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

  const list = useMemo(
    () => (promos.data ?? []).filter((p) => filter === 'all' || p.state === filter),
    [promos.data, filter],
  );

  const columns = useMemo<DataTableColumn<VendorPromotionDto>[]>(
    () => [
      {
        key: 'productName',
        header: 'Listing',
        sortable: true,
        sortValue: (p) => p.productName,
        render: (p) => (
          <div>
            <div className="font-medium text-[var(--pckal-text-primary)]">{p.productName}</div>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">{listingLabel(p.vendorProductId)}</div>
          </div>
        ),
      },
      {
        key: 'value',
        header: 'Discount',
        align: 'right',
        numeric: true,
        sortable: true,
        sortValue: (p) => p.value,
        render: (p) => (
          <span className="font-semibold text-[var(--pckal-gold-text)]">
            {p.type === 'percentage' ? `${p.value}%` : formatPHP(p.value)}
          </span>
        ),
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
        sortValue: (p) => p.state,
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
    [listingLabel],
  );

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Promotions
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Discounts that apply automatically at checkout.</span>
            <DbBadge obj="vw_active_promotions" />
            <DbBadge obj="fn_calculate_promotional_price" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" /> New promotion
        </button>
      </div>

      <div className="flex items-center gap-2 mb-4">
        {(['all', 'active', 'upcoming', 'expired'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ring-1 capitalize ${
              filter === s
                ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {promos.error ? (
        <ErrorState error={promos.error} onRetry={promos.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={list}
          loading={promos.loading}
          caption="Vendor promotions"
          minWidthClass="min-w-[860px]"
          stickyLastColumn
          rowKey={(p) => p.id}
          empty={<EmptyState title="No promotions" hint="Create a promotion to discount one of your listings." />}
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
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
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
            value={form.vendorProductId ?? ''}
            onChange={(e) => setForm({ ...form, vendorProductId: e.target.value ? Number(e.target.value) : null })}
            error={fieldErrors.vendorProductId}
          >
            <option value="">Select a listing…</option>
            {activeListings.map((l) => (
              <option key={l.vendorProductId} value={l.vendorProductId}>
                {l.brand} {l.productName} — {l.vendorSku} ({formatPHP(l.price)})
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
