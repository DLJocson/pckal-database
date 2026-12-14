/*
    File: frontend/src/pages/admin/AdminVendorsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/vendors, GET /api/admin/users (owner picker)
    Description: Admin vendor management — DataTable of stores with owner, status, and listing count; create/edit modal using shared form primitives; ConfirmModal delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.vendors/users, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminVendorDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextareaField, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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
            <div className="text-[var(--pckal-text-secondary)]">{v.ownerUsername}</div>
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
        render: (v) => (
          <div className="inline-flex gap-1">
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
            Vendors
          </h1>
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
          <Plus className="w-4 h-4" /> New vendor
        </button>
      </div>

      {vendors.error ? (
        <ErrorState error={vendors.error} onRetry={vendors.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={vendors.data ?? []}
          loading={vendors.loading}
          caption="Platform vendors"
          minWidthClass="min-w-[860px]"
          stickyLastColumn
          rowKey={(v) => v.id}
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
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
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
            hint={editing ? 'Owner cannot be changed after creation.' : undefined}
            error={fieldErrors.userId}
          >
            <option value="">Select a user…</option>
            {eligibleUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} (@{u.username})
              </option>
            ))}
          </SelectField>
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
          <div className="grid grid-cols-2 gap-3">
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
