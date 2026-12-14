/*
    File: frontend/src/pages/admin/AdminUsersPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/users
    Description: Admin user management — table of all users with roles, status, and vendor link; create/edit modal with role-assignment checkboxes (customer/vendor/administrator); delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.users, Modal.tsx, StatusBadge.tsx
*/

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { RoleName } from '../../types/auth.types';
import type { AdminUserDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setError(null);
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
    if (form.roles.length === 0) {
      setError('Assign at least one role.');
      return;
    }
    if (!editing && form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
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
      setError(err instanceof ApiError ? err.message : 'Could not save user.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminApi.users.delete(deleting.id);
      showToast('success', 'User deleted.');
      setDeleting(null);
      users.refetch();
    } catch (err) {
      toastError(err, 'Could not delete user.');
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
            Users
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Users" />
              <DbBadge obj="User_Roles" />
              <DbBadge obj="Roles" />
            </span>
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">All platform accounts and their role assignments.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]">
          <Plus className="w-4 h-4" /> New user
        </button>
      </div>

      {users.loading ? (
        <SkeletonRows rows={8} cols={5} />
      ) : users.error ? (
        <ErrorState error={users.error} onRetry={users.refetch} />
      ) : (users.data ?? []).length === 0 ? (
        <EmptyState title="No users" />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">User</th>
                  <th className="px-4 py-2.5 font-semibold">Email</th>
                  <th className="px-4 py-2.5 font-semibold">Roles</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Vendor</th>
                  <th className="px-4 py-2.5 font-semibold">Created</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(users.data ?? []).map((u) => (
                  <tr key={u.id} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{u.fullName}</div>
                      <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">@{u.username} · #{u.id}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {u.roles.map((r) => <StatusBadge key={r} status={r === 'administrator' ? 'active' : r} />)}
                      </div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 font-mono text-[var(--pckal-text-muted)]">{u.vendorId ?? '—'}</td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]" aria-label="Edit user">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(u)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]" aria-label="Delete user">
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
            {editing ? `Edit user — @${editing.username}` : 'New user'} <DbBadge obj="Users" />{' '}
            <DbBadge obj="User_Roles" /> <DbBadge obj="Roles" />
          </>
        }
        dirty={isDirty}
        width="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="user-form" disabled={busy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Create user'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Username {!editing && '*'}</label>
              <input
                required={!editing}
                disabled={Boolean(editing)}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Email *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">
              {editing ? 'New password (leave blank to keep)' : 'Password *'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={inputCls}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Full name *</label>
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as UserForm['status'] })} className={inputCls}>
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
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Roles *</label>
            <div className="flex gap-4">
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
          </div>
          {error && <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>}
        </form>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={
          <>
            Delete user <DbBadge obj="Users" />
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
          Permanently delete <span className="font-medium">{deleting?.fullName}</span> (@{deleting?.username})? This may fail if the user owns records.
        </p>
      </Modal>
    </div>
  );
}