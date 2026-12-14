/*
    File: frontend/src/pages/admin/AdminVendorsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/vendors, GET /api/admin/users (owner picker)
    Description: Admin vendor management (max-w-[1200px]) — DataTable of stores with quick Suspend/Activate actions, owner association guidance, listing counts, search/status filters, and safe delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.vendors/users, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Info, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminVendorDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import {
  getInputClassName,
  SelectField,
  SubmitButton,
  TextareaField,
  TextInputField,
  useFormSubmit,
} from '../../components/ui/FormField';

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
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'deactivated'>('all');
  const [search, setSearch] = useState('');
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const vendorUserIds = useMemo(() => new Set((vendors.data ?? []).map((v) => v.userId)), [vendors.data]);
  const eligibleUsers = useMemo(
    () => (users.data ?? []).filter((u) => !vendorUserIds.has(u.id) || editing?.userId === u.id),
    [users.data, vendorUserIds, editing],
  );
  const selectedOwner = useMemo(
    () => (users.data ?? []).find((u) => u.id === form.userId) ?? null,
    [users.data, form.userId],
  );

  const allVendors = vendors.data ?? [];

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allVendors.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.storeName.toLowerCase().includes(q) ||
        v.ownerUsername.toLowerCase().includes(q) ||
        v.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [allVendors, statusFilter, search]);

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

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setError(null);
    setFieldErrors({});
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
    setFieldErrors({});
    setCreating(true);
  };

  const handleQuickStatus = async (v: AdminVendorDto) => {
    if (togglingId === v.id) return;
    const nextStatus = v.status === 'active' ? 'suspended' : 'active';
    setTogglingId(v.id);
    try {
      await adminApi.vendors.update(v.id, { status: nextStatus });
      showToast('success', `${v.storeName} is now ${nextStatus}.`);
      vendors.refetch();
    } catch (err) {
      toastError(err, 'Could not update vendor status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (form.userId == null) {
      nextFieldErrors.userId = 'Choose an owner account.';
    }
    if (!form.storeName.trim()) {
      nextFieldErrors.storeName = 'Store name is required.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await saveSubmit.run(async () => {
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
          await adminApi.vendors.create({ userId: form.userId!, ...body });
          showToast('success', 'Vendor created.');
        }
        setCreating(false);
        vendors.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not save vendor.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await adminApi.vendors.delete(deleting.id);
        showToast('success', 'Vendor deleted.');
        setDeleting(null);
        vendors.refetch();
      } catch (err) {
        toastError(err, 'Could not delete vendor.');
      }
    });
  };

  const columns = useMemo<DataTableColumn<AdminVendorDto>[]>(
    () => [
      {
        key: 'storeName',
        header: 'Store',
        sortable: true,
        sortValue: (v) => v.storeName,
        render: (v) => (
          <div>
            <div className="font-medium text-[var(--pckal-text-primary)]">{v.storeName}</div>
            <div className="text-[10px] text-[var(--pckal-text-muted)] truncate max-w-[220px]">
              {v.description ?? v.address ?? ''}
            </div>
          </div>
        ),
      },
      {
        key: 'ownerUsername',
        header: 'Owner',
        sortable: true,
        sortValue: (v) => v.ownerUsername,
        render: (v) => (
          <div>
            <div className="text-[var(--pckal-text-secondary)]">@{v.ownerUsername}</div>
            <div className="text-[10px] text-[var(--pckal-text-muted)]">{v.ownerEmail}</div>
          </div>
        ),
      },
      {
        key: 'listingCount',
        header: 'Listings',
        align: 'center',
        numeric: true,
        sortable: true,
        sortValue: (v) => v.listingCount,
        render: (v) => v.listingCount,
      },
      {
        key: 'avgSellerRating',
        header: 'Seller rating',
        align: 'center',
        numeric: true,
        sortable: true,
        sortValue: (v) => v.avgSellerRating ?? -1,
        render: (v) =>
          v.avgSellerRating != null ? (
            <span className="font-mono tabular-nums text-[var(--pckal-text-secondary)]">
              {v.avgSellerRating.toFixed(1)}
              <span className="text-[10px] text-[var(--pckal-text-muted)]"> ({v.sellerRatingCount ?? 0})</span>
            </span>
          ) : (
            <span className="text-[var(--pckal-text-muted)]">—</span>
          ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (v) => v.status,
        render: (v) => <StatusBadge status={v.status} />,
      },
      {
        key: 'createdAt',
        header: 'Created',
        sortable: true,
        sortValue: (v) => v.createdAt,
        render: (v) => <span className="text-[var(--pckal-text-muted)]">{formatDate(v.createdAt)}</span>,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (v) => {
          const busy = togglingId === v.id;
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickStatus(v)}
                className={`px-2 py-1 rounded text-[11px] font-medium ring-1 transition-colors disabled:opacity-45 ${
                  v.status === 'active'
                    ? 'ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-rose-bg)]'
                    : 'ring-[var(--pckal-emerald-ring)] bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)]'
                }`}
              >
                {busy ? 'Saving…' : v.status === 'active' ? 'Suspend' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => openEdit(v)}
                className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
                aria-label={`Edit vendor ${v.storeName}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeleting(v)}
                className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
                aria-label={`Delete vendor ${v.storeName}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [togglingId],
  );

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Vendors</h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Storefront accounts and their status.</span>
            <DbBadge obj="Vendors" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> New vendor
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter vendors by status">
          {(['all', 'active', 'suspended', 'deactivated'] as const).map((s) => {
            const active = statusFilter === s;
            const count = s === 'all' ? allVendors.length : allVendors.filter((v) => v.status === s).length;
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
                {s} ({count})
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search vendors"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search store name or owner…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredVendors.length}
        totalCount={allVendors.length}
        itemLabel="vendors"
        className="mb-4"
      />

      {vendors.error ? (
        <ErrorState error={vendors.error} onRetry={vendors.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredVendors}
          loading={vendors.loading}
          caption="Platform vendors"
          minWidthClass="min-w-[820px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(v) => v.id}
          mobileCardRender={(v) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--pckal-text-primary)]">{v.storeName}</div>
                  <div className="text-[11px] text-[var(--pckal-text-muted)]">
                    @{v.ownerUsername} · {v.listingCount} listings
                  </div>
                </div>
                <StatusBadge status={v.status} />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleQuickStatus(v)}
                  className="px-2.5 py-1 rounded ring-1 ring-[var(--pckal-border-2)]"
                >
                  {v.status === 'active' ? 'Suspend' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(v)}
                  className="px-2.5 py-1 rounded bg-[#9929EA] text-white"
                >
                  Edit
                </button>
              </div>
            </div>
          )}
          empty={<EmptyState title="No vendors" hint="Create a vendor record linked to a user account." />}
        />
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? `Edit vendor — ${editing.storeName}` : 'New vendor'}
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
            <SubmitButton form="vendor-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create vendor'}
            </SubmitButton>
          </>
        }
      >
        <form id="vendor-form" onSubmit={handleSubmit} className="space-y-3.5">
          <SelectField
            label="Owner account"
            required
            value={form.userId ?? ''}
            onChange={(e) => setForm({ ...form, userId: e.target.value ? Number(e.target.value) : null })}
            disabled={Boolean(editing)}
            hint={
              editing
                ? 'Owner cannot be reassigned after creation.'
                : 'Each user account can own at most one storefront (uq_vendors_user_id).'
            }
            error={fieldErrors.userId}
          >
            <option value="">Select a user…</option>
            {eligibleUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} (@{u.username}) · {u.roles.includes('vendor') ? 'has vendor role' : 'needs vendor role'}
              </option>
            ))}
          </SelectField>

          {!editing && selectedOwner && !selectedOwner.roles.includes('vendor') && (
            <div className="flex items-start gap-2 rounded-md bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-3 py-2 text-[11px]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                @{selectedOwner.username} does not currently have the <span className="font-mono font-semibold">vendor</span>{' '}
                role. Assign it under Admin → Users so they can switch into the Vendor workspace.
              </span>
            </div>
          )}

          <TextInputField
            label="Store name"
            required
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            error={fieldErrors.storeName}
          />
          <TextareaField
            label="Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            error={fieldErrors.description}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInputField
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              error={fieldErrors.phone}
            />
            <SelectField
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as VendorForm['status'] })}
              error={fieldErrors.status}
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="deactivated">Deactivated</option>
            </SelectField>
          </div>
          <TextInputField
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            error={fieldErrors.address}
          />
          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete vendor"
        message={
          <>
            Delete vendor <span className="font-medium">{deleting?.storeName}</span>? Associated listings and orders may
            block deletion.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
