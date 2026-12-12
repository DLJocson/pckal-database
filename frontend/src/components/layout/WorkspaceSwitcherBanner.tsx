/*
    File: frontend/src/components/layout/WorkspaceSwitcherBanner.tsx
    Target Object(s): UI module for dual-role customer/vendor workspace switching banner
    Description: Banner shown to dual-role users letting them switch the active workspace (customer vs vendor) via AuthContext.switchContext; hidden for single-role accounts.
    Prerequisites: frontend/src/context/AuthContext.tsx, backend /api/auth/switch-context endpoint
*/

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { showToast, toastError } from '../ui/Toast';

export function WorkspaceSwitcherBanner() {
  const { user, switchRole, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated || !user) return null;
  const hasCustomer = user.roles.includes('customer');
  const hasVendor = user.roles.includes('vendor');
  if (!hasCustomer || !hasVendor) return null;

  const target = user.activeRole === 'customer' ? 'vendor' : 'customer';
  const targetHome = target === 'vendor' ? '/vendor' : '/catalog';

  const handleSwitch = async () => {
    setBusy(true);
    try {
      await switchRole(target);
      showToast('success', `Switched to ${target} workspace.`);
      navigate(targetHome);
    } catch (err) {
      toastError(err, 'Could not switch workspace.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[var(--pckal-purple-soft-bg)] border-b border-[var(--pckal-accent-border)]">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-2 flex items-center justify-between gap-3">
        <div className="text-xs text-[var(--pckal-text-secondary)] flex items-center gap-2 min-w-0">
          <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--pckal-accent-text)] flex-none" />
          <span className="truncate">
            You hold both <strong>customer</strong> and <strong>vendor</strong> roles — currently viewing as{' '}
            <strong className="capitalize">{user.activeRole}</strong>
            {user.vendorName ? ` (${user.vendorName})` : ''}.
          </span>
        </div>
        <button
          onClick={handleSwitch}
          disabled={busy}
          className="text-xs px-3 py-1.5 rounded-md bg-[#9929EA] text-white font-medium hover:bg-[#8a1fd4] disabled:opacity-50 flex-none"
        >
          {busy ? 'Switching…' : `Switch to ${target}`}
        </button>
      </div>
    </div>
  );
}
