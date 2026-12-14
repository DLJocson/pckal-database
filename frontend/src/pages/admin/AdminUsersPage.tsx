/*
    File: frontend/src/pages/admin/AdminUsersPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/users
    Description: Admin user management (max-w-[1200px]) — DataTable with quick Suspend/Activate actions, RoleBadge/StatusBadge, search/role filters, last-role & last-admin safeguards, vendor-role guidance, read-only username on edit, and password visibility toggle.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.users, DataTable.tsx, Modal.tsx, FormField.tsx, StatusBadge.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Info, Pencil, Plus, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { RoleBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { RoleName } from '../../types/auth.types';
import type { AdminUserDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FieldError, FormErrorSummary } from '../../components/ui/FieldError';
import {
  FormField,
  getInputClassName,
  SelectField,
  SubmitButton,
  TextInputField,
  useFormSubmit,
} from '../../components/ui/FormField';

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
  const { user: currentUser } = useAuth();
  const users = useApi(() => adminApi.users.list(), []);
  const [editing, setEditing] = useState<AdminUserDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminUserDto | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY);
  const [initialForm, setInitialForm] = useState<UserForm>(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | RoleName>('all');
  const [search, setSearch] = useState('');
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const allUsers = users.data ?? [];

  const activeAdminCount = useMemo(
    () => allUsers.filter((u) => u.status === 'active' && u.roles.includes('administrator')).length,
    [allUsers],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleFilter !== 'all' && !u.roles.includes(roleFilter)) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [allUsers, roleFilter, search]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setShowPassword(false);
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
    setShowPassword(false);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const isEditingLastActiveAdmin = Boolean(
    editing && editing.status === 'active' && editing.roles.includes('administrator') && activeAdminCount <= 1,
  );
  const isEditingSelf = Boolean(editing && currentUser && editing.id === currentUser.id);

  const toggleRole = (role: RoleName) => {
    const currentlyChecked = form.roles.includes(role);
    if (currentlyChecked && form.roles.length === 1) {
      setFieldErrors((prev) => ({ ...prev, roles: 'A user must keep at least one assigned role.' }));
      return;
    }
    if (currentlyChecked && role === 'administrator' && isEditingLastActiveAdmin) {
      setFieldErrors((prev) => ({
        ...prev,
        roles: 'Cannot remove the administrator role from the only remaining active administrator.',
      }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, roles: '' }));
    setForm((f) => ({
      ...f,
      roles: currentlyChecked ? f.roles.filter((r) => r !== role) : [...f.roles, role],
    }));
  };

  const handleQuickStatus = async (u: AdminUserDto) => {
    if (togglingId === u.id) return;
    if (currentUser && u.id === currentUser.id && u.status === 'active') {
      toastError(new Error('You cannot suspend your own currently signed-in account.'));
      return;
    }
    if (u.status === 'active' && u.roles.includes('administrator') && activeAdminCount <= 1) {
      toastError(new Error('Cannot suspend the only remaining active administrator.'));
      return;
    }
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    setTogglingId(u.id);
    try {
      await adminApi.users.update(u.id, { status: nextStatus });
      showToast('success', `@${u.username} is now ${nextStatus}.`);
      users.refetch();
    } catch (err) {
      toastError(err, 'Could not update user status.');
    } finally {
      setTogglingId(null);
    }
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
    if (isEditingLastActiveAdmin && (!form.roles.includes('administrator') || form.status !== 'active')) {
      nextFieldErrors.roles = 'The sole remaining active administrator must stay active with the administrator role.';
    }
    if (isEditingSelf && !form.roles.includes('administrator')) {
      nextFieldErrors.roles = 'You cannot remove your own administrator role while signed in.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }

    await saveSubmit.run(async () => {
      try {
        if (editing) {
          // Username is intentionally omitted — PATCH /api/admin/users/:id does not allow username edits.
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
    if (currentUser && deleting.id === currentUser.id) {
      toastError(new Error('You cannot delete your own account while signed in.'));
      setDeleting(null);
      return;
    }
    if (deleting.status === 'active' && deleting.roles.includes('administrator') && activeAdminCount <= 1) {
      toastError(new Error('Cannot delete the only remaining active administrator.'));
      setDeleting(null);
      return;
    }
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
        render: (u) => (
          <span className="font-mono text-[var(--pckal-text-muted)]">
            {u.vendorId != null ? `#${u.vendorId}` : '—'}
          </span>
        ),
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
        render: (u) => {
          const isSelf = Boolean(currentUser && u.id === currentUser.id);
          const isLastAdmin = u.status === 'active' && u.roles.includes('administrator') && activeAdminCount <= 1;
          const canToggle = u.status !== 'active' || (!isSelf && !isLastAdmin);
          const busy = togglingId === u.id;
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canToggle || busy}
                title={
                  !canToggle
                    ? isSelf
                      ? 'Cannot suspend your own account'
                      : 'Cannot suspend the sole active administrator'
                    : undefined
                }
                onClick={() => handleQuickStatus(u)}
                className={`px-2 py-1 rounded text-[11px] font-medium ring-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  u.status === 'active'
                    ? 'ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-rose-bg)]'
                    : 'ring-[var(--pckal-emerald-ring)] bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)]'
                }`}
              >
                {busy ? 'Saving…' : u.status === 'active' ? 'Suspend' : 'Activate'}
              </button>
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
                disabled={isSelf || isLastAdmin}
                onClick={() => setDeleting(u)}
                className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)] disabled:opacity-35 disabled:cursor-not-allowed"
                aria-label={`Delete user @${u.username}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [currentUser, activeAdminCount, togglingId],
  );

  const vendorRoleSelected = form.roles.includes('vendor');
  const needsStorefrontNotice = vendorRoleSelected && (!editing || editing.vendorId == null);
  const removingVendorWithStorefront = !vendorRoleSelected && Boolean(editing && editing.vendorId != null);

  const activeFilters: ActiveFilterChip[] = [];
  if (roleFilter !== 'all') {
    activeFilters.push({ key: 'role', label: `Role: ${roleFilter}`, onClear: () => setRoleFilter('all') });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setRoleFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Users</h1>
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
          <Plus className="w-4 h-4" aria-hidden="true" /> New user
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter users by role">
          {(['all', ...ALL_ROLES] as const).map((r) => {
            const active = roleFilter === r;
            const count = r === 'all' ? allUsers.length : allUsers.filter((u) => u.roles.includes(r)).length;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 capitalize transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {r} ({count})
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
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, @username, email…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredUsers.length}
        totalCount={allUsers.length}
        itemLabel="users"
        className="mb-4"
      />

      {users.error ? (
        <ErrorState error={users.error} onRetry={users.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredUsers}
          loading={users.loading}
          caption="Platform users"
          minWidthClass="min-w-[860px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(u) => u.id}
          mobileCardRender={(u) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--pckal-text-primary)]">{u.fullName}</div>
                  <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">
                    @{u.username} · {u.email}
                  </div>
                </div>
                <StatusBadge status={u.status} />
              </div>
              <div className="flex flex-wrap gap-1">
                {u.roles.map((r) => (
                  <RoleBadge key={r} role={r} />
                ))}
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleQuickStatus(u)}
                  className="px-2.5 py-1 rounded ring-1 ring-[var(--pckal-border-2)]"
                >
                  {u.status === 'active' ? 'Suspend' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(u)}
                  className="px-2.5 py-1 rounded bg-[#9929EA] text-white"
                >
                  Edit
                </button>
              </div>
            </div>
          )}
          empty={<EmptyState title="No matching users" />}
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
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
              Cancel
            </button>
            <SubmitButton form="user-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create user'}
            </SubmitButton>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInputField
              label="Username"
              required={!editing}
              disabled={Boolean(editing)}
              mono
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              hint={editing ? 'Usernames are immutable after creation.' : undefined}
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

          <FormField
            label={editing ? 'New password (leave blank to keep)' : 'Password'}
            required={!editing}
            hint="Minimum 8 characters."
            error={fieldErrors.password}
          >
            {({ id, describedBy, invalid }) => (
              <div className="relative">
                <input
                  id={id}
                  type={showPassword ? 'text' : 'password'}
                  required={!editing}
                  minLength={8}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  aria-invalid={invalid || undefined}
                  aria-describedby={describedBy}
                  className={getInputClassName({ invalid, className: 'pr-10' })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </FormField>

          <TextInputField
            label="Full name"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            error={fieldErrors.fullName}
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
              onChange={(e) => setForm({ ...form, status: e.target.value as UserForm['status'] })}
              error={fieldErrors.status}
            >
              <option value="active">Active</option>
              <option value="suspended" disabled={isEditingLastActiveAdmin || isEditingSelf}>
                Suspended
              </option>
              <option value="deactivated" disabled={isEditingLastActiveAdmin || isEditingSelf}>
                Deactivated
              </option>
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
              {ALL_ROLES.map((role) => {
                const checked = form.roles.includes(role);
                const lockedLastRole = checked && form.roles.length === 1;
                const lockedLastAdmin = checked && role === 'administrator' && (isEditingLastActiveAdmin || isEditingSelf);
                const disabled = lockedLastRole || lockedLastAdmin;
                return (
                  <label
                    key={role}
                    className={`inline-flex items-center gap-2 text-sm text-[var(--pckal-text-secondary)] capitalize ${
                      disabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleRole(role)}
                      className="accent-[#9929EA] w-4 h-4"
                    />
                    <span>{role}</span>
                  </label>
                );
              })}
            </div>
            <FieldError error={fieldErrors.roles} />

            {needsStorefrontNotice && (
              <div className="mt-2 flex items-start gap-2 rounded-md bg-[var(--pckal-blue-bg)] text-[var(--pckal-blue-text)] ring-1 ring-[var(--pckal-border-2)] px-3 py-2 text-[11px]">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Assigning the <span className="font-mono font-semibold">vendor</span> role grants workspace access, but
                  the user still needs a <span className="font-mono">Vendors</span> storefront record created under Admin →
                  Vendors.
                </span>
              </div>
            )}

            {removingVendorWithStorefront && editing?.vendorId != null && (
              <div className="mt-2 flex items-start gap-2 rounded-md bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-3 py-2 text-[11px]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Storefront <span className="font-mono font-semibold">#{editing.vendorId}</span> will remain in{' '}
                  <span className="font-mono">Vendors</span>; update or suspend the storefront under Admin → Vendors if
                  needed.
                </span>
              </div>
            )}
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
            may fail if the user owns orders or a vendor storefront.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
