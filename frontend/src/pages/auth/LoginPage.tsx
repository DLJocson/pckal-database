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
import type { RoleName } from '../../types/auth.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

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
  const { pending: busy, run } = useFormSubmit();

  if (isAuthenticated && user) {
    return <Navigate to={roleHomePath(user.activeRole)} replace />;
  }

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    await run(async () => {
      try {
        const me = await login(identifier.trim(), password);
        navigate(roleHomePath(me.activeRole), { replace: true });
      } catch (err) {
        setError(extractApiFormErrors(err, 'Login failed. Please try again.').summary);
      }
    });
  };

  return (
    <div className="min-h-[calc(100dvh-var(--pckal-header-h))] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="pckal-emblem-glow w-12 h-12 rounded-xl bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center mx-auto mb-3">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Sign in to PCKAL
          </h1>
          <p className="text-xs text-[var(--pckal-text-muted)] mt-1 flex items-center justify-center gap-1.5 flex-wrap">
            <span>Customer, vendor, and admin accounts share this login.</span>
            <DbBadge obj="Users" />
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[var(--pckal-surface-1)] rounded-xl ring-1 ring-[var(--pckal-border-1)] p-5 space-y-4">
          <TextInputField
            id="identifier"
            label="Username or email"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="juan_dc"
          />
          <TextInputField
            id="password"
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          <FormErrorSummary error={error} />

          <SubmitButton
            pending={busy}
            pendingLabel="Signing in…"
            size="md"
            className="w-full"
          >
            Sign in
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}