/*
    File: frontend/src/context/AuthContext.tsx
    Target Object(s): Auth session state — token, user profile, active role, login/logout/switch-context
    Description: React context managing the authenticated session. On mount it validates the stored JWT via GET /api/auth/me; exposes login(), logout(), switchRole(), and refreshUser(). Stores the token through api-client helpers and exposes the AuthMeResponse user (roles, activeRole, vendorId) to the whole app.
    Prerequisites: frontend/src/api/api-endpoints.ts authApi/usersApi; frontend/src/api/api-client.ts token helpers
*/

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi, usersApi } from '../api/api-endpoints';
import { ApiError, getToken, setToken } from '../api/api-client';
import type { AuthMeResponse, RoleName } from '../types/auth.types';

interface AuthContextValue {
  user: AuthMeResponse | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<AuthMeResponse>;
  logout: () => void;
  switchRole: (role: RoleName) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return;
    }
    try {
      setUser(await usersApi.getMe());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setToken(null);
        setUser(null);
      } else {
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await refreshUser();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await authApi.login(identifier, password);
    setToken(res.token);
    const me = await usersApi.getMe();
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const switchRole = useCallback(
    async (role: RoleName) => {
      const res = await authApi.switchContext(role);
      setToken(res.token);
      await refreshUser();
    },
    [refreshUser],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      login,
      logout,
      switchRole,
      refreshUser,
    }),
    [user, loading, login, logout, switchRole, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
