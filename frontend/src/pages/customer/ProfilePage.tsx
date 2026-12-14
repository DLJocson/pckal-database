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
import { RoleBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary, FormSuccessBanner } from '../../components/ui/FieldError';
import { SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const profileSubmit = useFormSubmit();
  const passwordSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [profileSaved, setProfileSaved] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwFieldErrors, setPwFieldErrors] = useState<Record<string, string>>({});
  const [pwSaved, setPwSaved] = useState<string | null>(null);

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
    setFieldErrors({});
    setProfileSaved(null);
    await profileSubmit.run(async () => {
      try {
        await usersApi.updateMe({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
        });
        await refreshUser();
        setProfileSaved('Profile details saved.');
        showToast('success', 'Profile updated.');
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not update profile.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handlePassword = async (ev: FormEvent) => {
    ev.preventDefault();
    setPwError(null);
    setPwFieldErrors({});
    setPwSaved(null);
    await passwordSubmit.run(async () => {
      try {
        await usersApi.updateMe({ currentPassword, newPassword });
        setCurrentPassword('');
        setNewPassword('');
        setPwSaved('Password updated.');
        showToast('success', 'Password changed.');
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not change password.');
        setPwError(parsed.summary);
        setPwFieldErrors(parsed.fieldErrors);
      }
    });
  };

  if (!user) return null;

  return (
    <div className="pckal-view-enter max-w-2xl mx-auto px-4 lg:px-6 py-6">
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-1">Profile</h1>
      <div className="flex items-center gap-2 mb-5 text-xs text-[var(--pckal-text-muted)] flex-wrap">
        <span className="font-mono">@{user.username}</span>
        <StatusBadge status={user.status} />
        {user.roles.map((r) => (
          <RoleBadge key={r} role={r} />
        ))}
        <DbBadge obj="Users" />
      </div>

      <form onSubmit={handleProfile} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4">
        <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Account details</div>
        <TextInputField
          id="fullName"
          label="Full name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.fullName}
        />
        <TextInputField
          id="email"
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <TextInputField
            id="phone"
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+63 …"
            error={fieldErrors.phone}
          />
          <TextInputField
            id="address"
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Used to prefill checkout"
            error={fieldErrors.address}
          />
        </div>
        <SubmitButton pending={profileSubmit.pending} pendingLabel="Saving…" size="sm">
          Save profile
        </SubmitButton>
        <FormSuccessBanner message={profileSaved} />
        <FormErrorSummary error={error} />
      </form>

      <form onSubmit={handlePassword} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4 mt-5">
        <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">Change password</div>
        <TextInputField
          id="currentPassword"
          label="Current password"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          error={pwFieldErrors.currentPassword}
        />
        <TextInputField
          id="newPassword"
          label="New password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={pwFieldErrors.newPassword}
        />
        <SubmitButton pending={passwordSubmit.pending} pendingLabel="Updating…" variant="secondary" size="sm">
          Update password
        </SubmitButton>
        <FormSuccessBanner message={pwSaved} />
        <FormErrorSummary error={pwError} />
      </form>
    </div>
  );
}