/*
    File: frontend/src/pages/auth/LoginPage.tsx
    Target Object(s): POST /api/auth/login form (username/email + password)
    Description: Shared login page for customer, vendor, and admin users. Submits credentials to the auth endpoint, stores the returned token via AuthContext, and routes to the user's default workspace.
    Prerequisites: frontend/src/context/AuthContext.tsx, frontend/src/api/api-endpoints.ts, frontend/src/hooks/useApi.ts
*/

import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Cpu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../api/api-client';
import type { RoleName } from '../../types/auth.types';
import { DbBadge } from '../../components/ui/DbBadge';

function roleHomePath(role: RoleName): string {
  if (role === 'administrator') return '/admin';
  if (role === 'vendor') return '/vendor';
  return '/catalog';
}

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && user) {
    return <Navigate to={roleHomePath(user.activeRole)} replace />;
  }

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const me = await login(identifier.trim(), password);
      navigate(roleHomePath(me.activeRole), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="pckal-emblem-glow w-12 h-12 rounded-xl bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center mx-auto mb-3">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Sign in to PCKAL
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Users" />
            </span>
          </h1>
          <p className="text-xs text-[var(--pckal-text-muted)] mt-1">Customer, vendor, and admin accounts share this login.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="identifier">
              Username or email
            </label>
            <input
              id="identifier"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]"
              placeholder="juan_dc"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none placeholder:text-[var(--pckal-placeholder)]"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4] disabled:opacity-50"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}