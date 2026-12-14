/*
    File: frontend/src/components/layout/WorkspaceSwitcherBanner.tsx
    Target Object(s): UI module for dual-role customer/vendor workspace switching banner
    Description: Compact 36px solid purple banner shown to dual-role users letting them switch the active workspace (customer vs vendor) via AuthContext.switchRole; hidden for single-role accounts.
    Prerequisites: frontend/src/context/AuthContext.tsx, backend /api/auth/switch-context endpoint
*/

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shuffle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { notifyCartChanged } from '../../api/api-client';
import type { AuthMeResponse } from '../../types/auth.types';
import { showToast, toastError } from '../ui/Toast';

export function hasDualWorkspace(user: AuthMeResponse | null, isAuthenticated: boolean): boolean {
  if (!isAuthenticated || !user) return false;
  return user.roles.includes('customer') && user.roles.includes('vendor');
}

export function WorkspaceSwitcherBanner() {
  const { user, switchRole, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!hasDualWorkspace(user, isAuthenticated) || !user) return null;

  const handleSwitch = async (target: 'customer' | 'vendor') => {
    if (busy || target === user.activeRole) return;
    setBusy(true);
    try {
      await switchRole(target);
      notifyCartChanged();
      showToast('success', `Switched to ${target} workspace.`);
      navigate(target === 'vendor' ? '/vendor' : '/catalog');
    } catch (err) {
      toastError(err, 'Could not switch workspace.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-9 bg-[#9929EA] text-white text-xs border-b border-white/15">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 lg:px-6 h-full flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
        <Shuffle className="w-3.5 h-3.5 flex-none" aria-hidden="true" />
        <span className="hidden sm:inline font-medium whitespace-nowrap">
          {user.username} has two roles —
        </span>
        <span className="sm:hidden font-medium whitespace-nowrap">View:</span>
        <div
          className="flex bg-black/20 rounded-md p-0.5 ml-1 flex-none"
          role="group"
          aria-label="Active workspace view"
        >
          {(['customer', 'vendor'] as const).map((role) => {
            const active = user.activeRole === role;
            const shortLabel = role === 'vendor' ? 'Vendor' : 'Customer';
            const fullLabel =
              role === 'vendor'
                ? user.vendorName
                  ? `Vendor view (${user.vendorName})`
                  : 'Vendor view'
                : 'Customer view';
            return (
              <button
                key={role}
                type="button"
                onClick={() => handleSwitch(role)}
                disabled={busy}
                aria-pressed={active}
                className={`px-2 sm:px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                  active
                    ? 'bg-[var(--pckal-surface-1)] text-[var(--pckal-accent-text)] shadow-sm'
                    : 'text-white/90 hover:text-white hover:bg-white/10'
                }`}
              >
                {busy && !active ? (
                  'Switching…'
                ) : (
                  <>
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{fullLabel}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
