/*
    File: frontend/src/pages/admin/AdminVendorsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/vendors, GET /api/admin/users (owner picker)
    Description: Admin vendor management — table of stores with owner, status, and listing count; create/edit modal linking a vendor record to a user account plus storefront fields; delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.vendors/users, Modal.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { AdminVendorDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

interface VendorForm {
  userId: number | null;
  storeName: string;
  description: string;
  address: string;
  phone: string;
  status: 'active' | 'suspended' | 'deactivated';
}

const EMPTY: VendorForm = { userId: null, storeName: '', description: '', address: '', phone: '', status: 'active' };

export function AdminVendorsPage() {
  const vendors = useApi(() => adminApi.vendors.list(), []);
  const users = useApi(() => adminApi.users.list(), []);
  const [editing, setEditing] = useState<AdminVendorDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminVendorDto | null>(null);
  const [form, setForm] = useState<VendorForm>(EMPTY);
  const [initialForm, setInitialForm] = useState<VendorForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const vendorUserIds = useMemo(() => new Set((vendors.data ?? []).map((v) => v.userId)), [vendors.data]);
  const eligibleUsers = useMemo(
    () => (users.data ?? []).filter((u) => !vendorUserIds.has(u.id) || editing?.userId === u.id),
    [users.data, vendorUserIds, editing],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setError(null);
    setCreating(true);
  };

  const openEdit = (v: AdminVendorDto) => {
    setEditing(v);
    const nextForm: VendorForm = {
      userId: v.userId,
      storeName: v.storeName,
      description: v.description ?? '',
      address: v.address ?? '',
      phone: v.phone ?? '',
      status: (['active', 'suspended', 'deactivated'].includes(v.status) ? v.status : 'active') as VendorForm['status'],
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
    setCreating(true);
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    if (form.userId == null) {
      setError('Choose an owner account.');
      return;
    }
    if (!form.storeName.trim()) {
      setError('Store name is required.');
      return;
    }
    setBusy(true);
    try {
      const body = {
        storeName: form.storeName.trim(),
        description: form.description.trim() || null,
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        status: form.status,
      };
      if (editing) {
        await adminApi.vendors.update(editing.id, body);
        showToast('success', 'Vendor updated.');
      } else {
        await adminApi.vendors.create({ userId: form.userId, ...body });
        showToast('success', 'Vendor created.');
      }
      setCreating(false);
      vendors.refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save vendor.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminApi.vendors.delete(deleting.id);
      showToast('success', 'Vendor deleted.');
      setDeleting(null);
      vendors.refetch();
    } catch (err) {
      toastError(err, 'Could not delete vendor.');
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
            Vendors
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Vendors" />
              <DbBadge obj="Users" />
            </span>
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Storefront accounts and their status.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]">
          <Plus className="w-4 h-4" /> New vendor
        </button>
      </div>

      {vendors.loading ? (
        <SkeletonRows rows={6} cols={6} />
      ) : vendors.error ? (
        <ErrorState error={vendors.error} onRetry={vendors.refetch} />
      ) : (vendors.data ?? []).length === 0 ? (
        <EmptyState title="No vendors" hint="Create a vendor record linked to a user account." />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Store</th>
                  <th className="px-4 py-2.5 font-semibold">Owner</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Listings</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Created</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(vendors.data ?? []).map((v) => (
                  <tr key={v.id} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{v.storeName}</div>
                      <div className="text-[10px] text-[var(--pckal-text-muted)] truncate max-w-[220px]">{v.description ?? v.address ?? ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[var(--pckal-text-secondary)]">{v.ownerUsername}</div>
                      <div className="text-[10px] text-[var(--pckal-text-muted)]">{v.ownerEmail}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono">{v.listingCount}</td>
                    <td className="px-4 py-3"><StatusBadge status={v.status} /></td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{formatDate(v.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(v)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]" aria-label="Edit vendor">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(v)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]" aria-label="Delete vendor">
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
            {editing ? `Edit vendor — ${editing.storeName}` : 'New vendor'} <DbBadge obj="Vendors" />
          </>
        }
        dirty={isDirty}
        width="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="vendor-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create vendor'}
            </button>
          </>
        }
      >
        <form id="vendor-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Owner account *</label>
            <select
              required
              value={form.userId ?? ''}
              onChange={(e) => setForm({ ...form, userId: e.target.value ? Number(e.target.value) : null })}
              disabled={Boolean(editing)}
              className={inputCls}
            >
              <option value="">Select a user…</option>
              {eligibleUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} (@{u.username})
                </option>
              ))}
            </select>
            {editing && <div className="text-[10px] text-[var(--pckal-text-muted)] mt-1">Owner cannot be changed after creation.</div>}
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Store name *</label>
            <input required value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as VendorForm['status'] })} className={inputCls}>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </div>
          {error && <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>}
        </form>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={
          <>
            Delete vendor <DbBadge obj="Vendors" />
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
          Delete vendor <span className="font-medium">{deleting?.storeName}</span>? Associated listings and orders may block deletion.
        </p>
      </Modal>
    </div>
  );
}