/*
    File: frontend/src/context/DebugContext.tsx
    Target Object(s): Demo observability state — Show SQL toggle, presentation mode, SQL event log
    Description: React context for developer/debug chrome. Persists the "Show SQL / DB Mapping" toggle (default on) and presentation mode to localStorage, owns the retained SQL event log fed by the X-PCKAL-SQL-Trace response header via api-client, applies the presentation-mode class to document.body, and exposes drawer open/close state for the SQL log slide-over.
    Prerequisites: frontend/src/api/api-client.ts (pckal:sql-trace window event), frontend/src/theme/global.css (.presentation-mode rules)
*/

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type CrudOp = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'PROC' | 'TRIGGER' | 'TRANSACTION' | 'ERROR';

export interface SqlTraceEvent {
  crudOp: CrudOp;
  sqlObject: string;
  sqlStatement: string;
  message: string;
}

export interface SqlLogEntry extends SqlTraceEvent {
  id: number;
  endpoint: string;
  status: number;
  at: number;
}

export interface SqlTracePayload {
  method: string;
  path: string;
  status: number;
  events: SqlTraceEvent[];
}

const SHOW_SQL_KEY = 'pckal-show-sql';
const PRESENTATION_KEY = 'pckal-presentation-mode';
const RETAINED_LIMIT = 200;

interface DebugContextValue {
  showSql: boolean;
  setShowSql: (v: boolean) => void;
  toggleShowSql: () => void;
  presentationMode: boolean;
  togglePresentationMode: () => void;
  sqlLogOpen: boolean;
  setSqlLogOpen: (v: boolean) => void;
  sqlEvents: SqlLogEntry[];
  totalSqlEvents: number;
  recordSqlTrace: (payload: SqlTracePayload) => void;
  clearSqlHistory: () => void;
}

const DebugContext = createContext<DebugContextValue | null>(null);

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function writeBool(key: string, v: boolean) {
  try {
    localStorage.setItem(key, v ? '1' : '0');
  } catch {
    // Storage unavailable.
  }
}

export function DebugProvider({ children }: { children: ReactNode }) {
  const [showSql, setShowSqlState] = useState(() => readBool(SHOW_SQL_KEY, true));
  const [presentationMode, setPresentationMode] = useState(() => readBool(PRESENTATION_KEY, false));
  const [sqlLogOpen, setSqlLogOpen] = useState(false);
  const [sqlEvents, setSqlEvents] = useState<SqlLogEntry[]>([]);
  const [totalSqlEvents, setTotalSqlEvents] = useState(0);
  const idRef = useRef(0);

  // Keep presentation-mode in sync on <html> (set pre-paint by index.html to
  // avoid a flash of debug chrome) and <body> (runtime toggles).
  useEffect(() => {
    document.documentElement.classList.toggle('presentation-mode', presentationMode);
    document.body.classList.toggle('presentation-mode', presentationMode);
    return () => {
      document.documentElement.classList.remove('presentation-mode');
      document.body.classList.remove('presentation-mode');
    };
  }, [presentationMode]);

  // Entering presentation mode closes the SQL drawer.
  useEffect(() => {
    if (presentationMode) setSqlLogOpen(false);
  }, [presentationMode]);

  const setShowSql = useCallback((v: boolean) => {
    setShowSqlState(v);
    writeBool(SHOW_SQL_KEY, v);
  }, []);

  const toggleShowSql = useCallback(() => setShowSql(!showSql), [showSql, setShowSql]);

  const togglePresentationMode = useCallback(() => {
    setPresentationMode((v) => {
      writeBool(PRESENTATION_KEY, !v);
      return !v;
    });
  }, []);

  const recordSqlTrace = useCallback((payload: SqlTracePayload) => {
    if (!payload.events.length) return;
    const now = Date.now();
    setSqlEvents((prev) => {
      const fresh: SqlLogEntry[] = payload.events.map((e) => ({
        ...e,
        id: ++idRef.current,
        endpoint: `${payload.method} ${payload.path}`,
        status: payload.status,
        at: now,
      }));
      // Newest first, retained capped at RETAINED_LIMIT.
      return [...fresh.reverse(), ...prev].slice(0, RETAINED_LIMIT);
    });
    setTotalSqlEvents((t) => t + payload.events.length);
  }, []);

  const clearSqlHistory = useCallback(() => setSqlEvents([]), []);

  // Listen for trace payloads dispatched by api-client.
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<SqlTracePayload>).detail;
      if (detail?.events?.length) recordSqlTrace(detail);
    };
    window.addEventListener('pckal:sql-trace', handler);
    return () => window.removeEventListener('pckal:sql-trace', handler);
  }, [recordSqlTrace]);

  const value = useMemo<DebugContextValue>(
    () => ({
      showSql,
      setShowSql,
      toggleShowSql,
      presentationMode,
      togglePresentationMode,
      sqlLogOpen,
      setSqlLogOpen,
      sqlEvents,
      totalSqlEvents,
      recordSqlTrace,
      clearSqlHistory,
    }),
    [showSql, setShowSql, toggleShowSql, presentationMode, togglePresentationMode, sqlLogOpen, sqlEvents, totalSqlEvents, recordSqlTrace, clearSqlHistory],
  );

  return <DebugContext.Provider value={value}>{children}</DebugContext.Provider>;
}

export function useDebug(): DebugContextValue {
  const ctx = useContext(DebugContext);
  if (!ctx) throw new Error('useDebug must be used within DebugProvider');
  return ctx;
}
