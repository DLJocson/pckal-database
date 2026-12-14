/*
    File: frontend/src/pages/customer/ProfilePage.tsx
    Target Object(s): GET/PATCH /api/users/me
    Description: Customer profile page for editing full name, email, phone, and address via PATCH /api/users/me, plus an optional password-change section (currentPassword + newPassword).
    Prerequisites: frontend/src/context/AuthContext.tsx refreshUser, usersApi.updateMe, theme/tokens.css
*/

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usersApi } from '../../api/api-endpoints';
import { showToast } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName ?? '');
    setEmail(user.email ?? '');
    setPhone(user.phone ?? '');
    setAddress(user.address ?? '');
  }, [user]);

  const handleProfile = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await usersApi.updateMe({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
      });
      await refreshUser();
      showToast('success', 'Profile updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update profile.');
    } finally {
      setBusy(false);
    }
  };

  const handlePassword = async (ev: FormEvent) => {
    ev.preventDefault();
    setPwError(null);
    setPwBusy(true);
    try {
      await usersApi.updateMe({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('success', 'Password changed.');
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Could not change password.');
    } finally {
      setPwBusy(false);
    }
  };

  if (!user) return null;

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]';

  return (
    <div className="pckal-view-enter max-w-2xl mx-auto px-4 lg:px-6 py-6">
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-1">Profile <DbBadge obj="Users" className="ml-2 align-middle" /></h1>
      <div className="flex items-center gap-2 mb-5 text-xs text-[var(--pckal-text-muted)]">
        <span className="font-mono">@{user.username}</span>
        <StatusBadge status={user.status} />
        {user.roles.map((r) => (
          <StatusBadge key={r} status={r === 'administrator' ? 'active' : r} />
        ))}
      </div>

      <form onSubmit={handleProfile} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4">
        <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Account details</div>
        <div>
          <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="fullName">Full name</label>
          <input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="email">Email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="phone">Phone</label>
            <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="+63 …" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="address">Address</label>
            <input id="address" value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} placeholder="Used to prefill checkout" />
          </div>
        </div>
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium disabled:opacity-50">
          {busy ? 'Saving…' : 'Save profile'}
        </button>
        {error && (
          <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2" role="alert">
            {error}
          </div>
        )}
      </form>

      <form onSubmit={handlePassword} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4 mt-5">
        <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Change password</div>
        <div>
          <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="currentPassword">Current password</label>
          <input
            id="currentPassword"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="newPassword">New password</label>
          <input
            id="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={inputCls}
          />
        </div>
        <button type="submit" disabled={pwBusy} className="px-4 py-2 rounded-md text-sm font-medium ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-primary)] hover:bg-[var(--pckal-hover)] disabled:opacity-50">
          {pwBusy ? 'Updating…' : 'Update password'}
        </button>
        {pwError && (
          <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2" role="alert">
            {pwError}
          </div>
        )}
      </form>
    </div>
  );
}