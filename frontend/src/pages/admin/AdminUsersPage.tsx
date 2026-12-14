/*
    File: frontend/src/pages/admin/AdminUsersPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/users
    Description: Admin user management — DataTable of all users with RoleBadge/StatusBadge and vendor link; create/edit modal with shared form primitives and role-assignment checkboxes; ConfirmModal delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.users, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { RoleBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { RoleName } from '../../types/auth.types';
import type { AdminUserDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FieldError, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

const ALL_ROLES: RoleName[] = ['customer', 'vendor', 'administrator'];

interface UserForm {
  username: string;
  email: string;
  password: string;
  fullName: string;
  phone: string;
  address: string;
  status: 'active' | 'suspended' | 'deactivated';
  roles: RoleName[];
}

const EMPTY: UserForm = {
  username: '',
  email: '',
  password: '',
  fullName: '',
  phone: '',
  address: '',
  status: 'active',
  roles: ['customer'],
};

export function AdminUsersPage() {
  const users = useApi(() => adminApi.users.list(), []);
  const [editing, setEditing] = useState<AdminUserDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminUserDto | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY);
  const [initialForm, setInitialForm] = useState<UserForm>(EMPTY);
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const openEdit = (u: AdminUserDto) => {
    setEditing(u);
    const nextForm: UserForm = {
      username: u.username,
      email: u.email,
      password: '',
      fullName: u.fullName,
      phone: u.phone ?? '',
      address: u.address ?? '',
      status: (['active', 'suspended', 'deactivated'].includes(u.status) ? u.status : 'active') as UserForm['status'],
      roles: u.roles.length ? u.roles : ['customer'],
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const toggleRole = (role: RoleName) => {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(role) ? f.roles.filter((r) => r !== role) : [...f.roles, role],
    }));
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (!editing && !form.username.trim()) {
      nextFieldErrors.username = 'Username is required.';
    }
    if (!form.email.trim()) {
      nextFieldErrors.email = 'Email is required.';
    }
    if (!form.fullName.trim()) {
      nextFieldErrors.fullName = 'Full name is required.';
    }
    if ((!editing || form.password.length > 0) && form.password.length < 8) {
      nextFieldErrors.password = 'Password must be at least 8 characters.';
    }
    if (form.roles.length === 0) {
      nextFieldErrors.roles = 'Assign at least one role.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await saveSubmit.run(async () => {
      try {
        if (editing) {
          await adminApi.users.update(editing.id, {
            email: form.email.trim(),
            fullName: form.fullName.trim(),
            phone: form.phone.trim() || null,
            address: form.address.trim() || null,
            status: form.status,
            roles: form.roles,
            ...(form.password ? { password: form.password } : {}),
          });
          showToast('success', 'User updated.');
        } else {
          await adminApi.users.create({
            username: form.username.trim(),
            email: form.email.trim(),
            password: form.password,
            fullName: form.fullName.trim(),
            phone: form.phone.trim() || null,
            address: form.address.trim() || null,
            status: form.status,
            roles: form.roles,
          });
          showToast('success', 'User created.');
        }
        setCreating(false);
        users.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not save user.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await adminApi.users.delete(deleting.id);
        showToast('success', 'User deleted.');
        setDeleting(null);
        users.refetch();
      } catch (err) {
        toastError(err, 'Could not delete user.');
      }
    });
  };

  const columns = useMemo<DataTableColumn<AdminUserDto>[]>(
    () => [
      {
        key: 'user',
        header: 'User',
        sortable: true,
        sortValue: (u) => u.fullName,
        render: (u) => (
          <div>
            <div className="font-medium text-[var(--pckal-text-primary)]">{u.fullName}</div>
            <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">
              @{u.username} · #{u.id}
            </div>
          </div>
        ),
      },
      {
        key: 'email',
        header: 'Email',
        sortable: true,
        sortValue: (u) => u.email,
        render: (u) => <span className="text-[var(--pckal-text-muted)]">{u.email}</span>,
      },
      {
        key: 'roles',
        header: 'Roles',
        render: (u) => (
          <div className="flex gap-1 flex-wrap">
            {u.roles.map((r) => (
              <RoleBadge key={r} role={r} />
            ))}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (u) => u.status,
        render: (u) => <StatusBadge status={u.status} />,
      },
      {
        key: 'vendorId',
        header: 'Vendor',
        numeric: true,
        align: 'left',
        render: (u) => <span className="text-[var(--pckal-text-muted)]">{u.vendorId ?? '—'}</span>,
      },
      {
        key: 'createdAt',
        header: 'Created',
        sortable: true,
        sortValue: (u) => u.createdAt,
        render: (u) => <span className="text-[var(--pckal-text-muted)]">{formatDate(u.createdAt)}</span>,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (u) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(u)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Edit user @${u.username}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(u)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
              aria-label={`Delete user @${u.username}`}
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
            Users
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>All platform accounts and their role assignments.</span>
            <DbBadge obj="Users" />
            <DbBadge obj="User_Roles" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" /> New user
        </button>
      </div>

      {users.error ? (
        <ErrorState error={users.error} onRetry={users.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={users.data ?? []}
          loading={users.loading}
          caption="Platform users"
          minWidthClass="min-w-[900px]"
          stickyLastColumn
          rowKey={(u) => u.id}
          empty={<EmptyState title="No users" />}
        />
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? `Edit user — @${editing.username}` : 'New user'}
        dirty={isDirty}
        width="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">
              Cancel
            </button>
            <SubmitButton form="user-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create user'}
            </SubmitButton>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <TextInputField
              label="Username"
              required={!editing}
              disabled={Boolean(editing)}
              mono
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              error={fieldErrors.username}
            />
            <TextInputField
              label="Email"
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              error={fieldErrors.email}
            />
          </div>
          <TextInputField
            label={editing ? 'New password (leave blank to keep)' : 'Password'}
            type="password"
            required={!editing}
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            error={fieldErrors.password}
          />
          <TextInputField
            label="Full name"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            error={fieldErrors.fullName}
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
              onChange={(e) => setForm({ ...form, status: e.target.value as UserForm['status'] })}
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
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="block text-xs font-medium text-[var(--pckal-text-muted)]">
                Roles <span className="text-[var(--pckal-danger-text)]">*</span>
              </span>
              <DbBadge obj="User_Roles" />
            </div>
            <div className="flex gap-4 flex-wrap">
              {ALL_ROLES.map((role) => (
                <label key={role} className="inline-flex items-center gap-2 text-sm text-[var(--pckal-text-secondary)] cursor-pointer capitalize">
                  <input
                    type="checkbox"
                    checked={form.roles.includes(role)}
                    onChange={() => toggleRole(role)}
                    className="accent-[#9929EA] w-4 h-4"
                  />
                  {role}
                </label>
              ))}
            </div>
            <FieldError error={fieldErrors.roles} />
          </div>
          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete user"
        message={
          <>
            Permanently delete <span className="font-medium">{deleting?.fullName}</span> (@{deleting?.username})? This
            may fail if the user owns records.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
