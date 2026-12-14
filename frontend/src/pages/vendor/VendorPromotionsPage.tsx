/*
    File: frontend/src/pages/vendor/VendorPromotionsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/vendor/promotions
    Description: Vendor promotions CRUD — create/edit modal targeting a vendor listing (vendorProductId) with fixed_amount or percentage type, value, and date window; list shows active/upcoming/expired state badges.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, Modal.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatPHP } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { VendorListingDto, VendorPromotionDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    setCreating(true);
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const listingLabel = (id: number) => {
    const l = (listings.data ?? []).find((x) => x.vendorProductId === id) as VendorListingDto | undefined;
    return l ? `${l.brand} ${l.productName} (${l.vendorSku})` : `Listing #${id}`;
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    if (form.vendorProductId == null) {
      setError('Choose a listing to promote.');
      return;
    }
    const value = Number(form.value);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Value must be a positive number.');
      return;
    }
    if (form.type === 'percentage' && value > 100) {
      setError('Percentage discounts cannot exceed 100%.');
      return;
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setError('End date must be on or after the start date.');
      return;
    }
    setBusy(true);
    try {
      const body = {
        vendorProductId: form.vendorProductId,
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
      setError(err instanceof ApiError ? err.message : 'Could not save promotion.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await vendorApi.deletePromotion(deleting.id);
      showToast('success', 'Promotion deleted.');
      setDeleting(null);
      promos.refetch();
    } catch (err) {
      toastError(err, 'Could not delete promotion.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none';

  const list = (promos.data ?? []).filter((p) => filter === 'all' || p.state === filter);

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Promotions
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Promotions" />
              <DbBadge obj="vw_active_promotions" />
              <DbBadge obj="trg_promotion_before_insert" />
              <DbBadge obj="trg_promotion_before_update" />
              <DbBadge obj="fn_calculate_promotional_price" />
            </span>
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Discounts that apply automatically at checkout.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]">
          <Plus className="w-4 h-4" /> New promotion
        </button>
      </div>

      <div className="flex items-center gap-2 mb-4">
        {(['all', 'active', 'upcoming', 'expired'] as const).map((s) => (
          <button
            key={s}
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

      {promos.loading ? (
        <SkeletonRows rows={5} cols={5} />
      ) : promos.error ? (
        <ErrorState error={promos.error} onRetry={promos.refetch} />
      ) : list.length === 0 ? (
        <EmptyState title="No promotions" hint="Create a promotion to discount one of your listings." />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Listing</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Discount</th>
                  <th className="px-4 py-2.5 font-semibold">Window</th>
                  <th className="px-4 py-2.5 font-semibold">State</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{p.productName}</div>
                      <div className="text-[10px] text-[var(--pckal-text-muted)]">{listingLabel(p.vendorProductId)}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--pckal-gold-text)]">
                      {p.type === 'percentage' ? `${p.value}%` : formatPHP(p.value)}
                    </td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">
                      {formatDate(p.startDate)} → {formatDate(p.endDate)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={p.state} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]" aria-label="Edit promotion">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(p)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]" aria-label="Delete promotion">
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
            {editing ? 'Edit promotion' : 'New promotion'} <DbBadge obj="Promotions" />{' '}
            <DbBadge obj="trg_promotion_before_insert" /> <DbBadge obj="trg_promotion_before_update" />{' '}
            <DbBadge obj="fn_calculate_promotional_price" />
          </>
        }
        dirty={isDirty}
        width="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="promo-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create promotion'}
            </button>
          </>
        }
      >
        <form id="promo-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Listing *</label>
            <select
              required
              value={form.vendorProductId ?? ''}
              onChange={(e) => setForm({ ...form, vendorProductId: e.target.value ? Number(e.target.value) : null })}
              className={inputCls}
            >
              <option value="">Select a listing…</option>
              {activeListings.map((l) => (
                <option key={l.vendorProductId} value={l.vendorProductId}>
                  {l.brand} {l.productName} — {l.vendorSku} ({formatPHP(l.price)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Discount type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as PromoForm['type'] })} className={inputCls}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed_amount">Fixed amount (₱)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">
                {form.type === 'percentage' ? 'Percent off (1–100)' : 'Amount off (₱)'}
              </label>
              <input
                required
                type="number"
                min="0.01"
                max={form.type === 'percentage' ? '100' : undefined}
                step="0.01"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Start date *</label>
              <input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">End date *</label>
              <input required type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputCls} />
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
            Delete promotion <DbBadge obj="Promotions" />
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
          Delete the promotion on <span className="font-medium">{deleting?.productName}</span>? The listing price reverts to regular immediately.
        </p>
      </Modal>
    </div>
  );
}