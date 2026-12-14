/*
    File: frontend/src/pages/customer/ProfilePage.tsx
    Target Object(s): GET/PATCH /api/users/me
    Description: Narrow single-card profile layout with heading inside the primary card, address textarea, role/status badges, and separate password-change card with visibility toggles.
    Prerequisites: frontend/src/context/AuthContext.tsx refreshUser, usersApi.updateMe, theme/tokens.css
*/

import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usersApi } from '../../api/api-endpoints';
import { showToast } from '../../components/ui/Toast';
import { RoleBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary, FormSuccessBanner } from '../../components/ui/FieldError';
import {
  FormField,
  getInputClassName,
  SubmitButton,
  TextareaField,
  TextInputField,
  useFormSubmit,
} from '../../components/ui/FormField';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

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
    <div className="pckal-view-enter max-w-xl mx-auto px-4 lg:px-6 py-6 space-y-5">
      <form
        onSubmit={handleProfile}
        className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4"
      >
        <div className="pb-3.5 border-b border-[var(--pckal-border-1)]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Account profile</h1>
            <DbBadge obj="Users" />
          </div>
          <div className="flex items-center gap-2 mt-2 text-xs text-[var(--pckal-text-muted)] flex-wrap">
            <span className="font-mono">@{user.username}</span>
            <StatusBadge status={user.status} />
            {user.roles.map((r) => (
              <RoleBadge key={r} role={r} />
            ))}
          </div>
        </div>

        <TextInputField
          id="fullName"
          label="Full name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.fullName}
        />

        <div className="grid sm:grid-cols-2 gap-4">
          <TextInputField
            id="email"
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
          />
          <TextInputField
            id="phone"
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+63 …"
            error={fieldErrors.phone}
          />
        </div>

        <TextareaField
          id="address"
          label="Default shipping address"
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street, barangay, city, province, postal code"
          hint="Used to prefill checkout shipping details."
          error={fieldErrors.address}
        />

        <SubmitButton pending={profileSubmit.pending} pendingLabel="Saving…" size="sm">
          Save profile
        </SubmitButton>
        <FormSuccessBanner message={profileSaved} />
        <FormErrorSummary error={error} />
      </form>

      <form
        onSubmit={handlePassword}
        className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">Change password</h2>

        <FormField id="currentPassword" label="Current password" required error={pwFieldErrors.currentPassword}>
          {({ id, describedBy, invalid }) => (
            <div className="relative">
              <input
                id={id}
                type={showCurrentPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className={getInputClassName({ invalid, className: 'pr-10' })}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((s) => !s)}
                aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                aria-pressed={showCurrentPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)]"
              >
                {showCurrentPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </FormField>

        <FormField
          id="newPassword"
          label="New password"
          required
          hint="Minimum 8 characters."
          error={pwFieldErrors.newPassword}
        >
          {({ id, describedBy, invalid }) => (
            <div className="relative">
              <input
                id={id}
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className={getInputClassName({ invalid, className: 'pr-10' })}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((s) => !s)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                aria-pressed={showNewPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)]"
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </FormField>

        <SubmitButton pending={passwordSubmit.pending} pendingLabel="Updating…" variant="secondary" size="sm">
          Update password
        </SubmitButton>
        <FormSuccessBanner message={pwSaved} />
        <FormErrorSummary error={pwError} />
      </form>
    </div>
  );
}
