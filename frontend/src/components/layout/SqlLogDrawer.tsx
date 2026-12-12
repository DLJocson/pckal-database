/*
    File: frontend/src/components/layout/SqlLogDrawer.tsx
    Target Object(s): UI module — slide-over drawer for the live SQL execution log
    Description: Right-side drawer fed by DebugContext.sqlEvents (real X-PCKAL-SQL-TRACE backend events). Shows retained-event and session-total counts, CRUD operation filter pills, a database-object dropdown, free-text search across object/SQL/message, per-card Copy SQL, and Clear history. Renders nothing when closed.
    Prerequisites: frontend/src/context/DebugContext.tsx, theme/tokens.css
*/

import { useMemo, useState } from 'react';
import { Terminal, X } from 'lucide-react';
import { useDebug, type CrudOp, type SqlLogEntry } from '../../context/DebugContext';

const CRUD_FILTERS: (CrudOp | 'all')[] = ['all', 'CREATE', 'READ', 'UPDATE', 'DELETE', 'PROC', 'TRIGGER', 'ERROR'];

function timeOf(entry: SqlLogEntry): string {
  return new Date(entry.at).toLocaleTimeString();
}

export function SqlLogDrawer() {
  const { sqlLogOpen, setSqlLogOpen, sqlEvents, totalSqlEvents, clearSqlHistory } = useDebug();
  const [crudFilter, setCrudFilter] = useState<CrudOp | 'all'>('all');
  const [objectFilter, setObjectFilter] = useState('all');
  const [search, setSearch] = useState('');

  const objectNames = useMemo(
    () => [...new Set(sqlEvents.map((e) => e.sqlObject))].sort(),
    [sqlEvents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sqlEvents.filter(
      (e) =>
        (crudFilter === 'all' || e.crudOp === crudFilter) &&
        (objectFilter === 'all' || e.sqlObject === objectFilter) &&
        (!q || `${e.sqlObject} ${e.sqlStatement} ${e.message}`.toLowerCase().includes(q)),
    );
  }, [sqlEvents, crudFilter, objectFilter, search]);

  if (!sqlLogOpen) return null;

  const copySql = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard unavailable — non-fatal for a demo aid.
    }
  };

  return (
    <div
      className="debug-chrome fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px]"
      onClick={() => setSqlLogOpen(false)}
      role="presentation"
    >
      <aside
        className="absolute right-0 top-0 h-full w-full max-w-2xl bg-[var(--pckal-canvas)] text-[var(--pckal-text-primary)] shadow-2xl border-l border-[#9929EA]/25 flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="SQL execution log"
      >
        <div className="px-5 py-4 border-b border-[var(--pckal-border-1)] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold">
              <Terminal className="w-4 h-4 text-[var(--pckal-emerald-text)]" />
              SQL execution log
            </div>
            <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1">
              Live trace from the backend · retained history is capped at 25 events
            </div>
          </div>
          <button
            onClick={() => setSqlLogOpen(false)}
            className="text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] p-1"
            aria-label="Close SQL log"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[var(--pckal-border-1)] space-y-3">
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-md bg-[var(--pckal-surface-1)] p-2 ring-1 ring-[var(--pckal-border-1)]">
              <div className="text-[var(--pckal-text-muted)]">Retained events</div>
              <div className="text-lg font-bold">{sqlEvents.length}</div>
            </div>
            <div className="rounded-md bg-[var(--pckal-surface-1)] p-2 ring-1 ring-[var(--pckal-border-1)]">
              <div className="text-[var(--pckal-text-muted)]">Total session events</div>
              <div className="text-lg font-bold">{totalSqlEvents}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CRUD_FILTERS.map((op) => (
              <button
                key={op}
                onClick={() => setCrudFilter(op)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ring-1 transition ${
                  crudFilter === op
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {op === 'all' ? 'All operations' : op}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr] gap-2">
            <select
              value={objectFilter}
              onChange={(e) => setObjectFilter(e.target.value)}
              className="w-full rounded-md bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-1)] text-xs px-2.5 py-2"
            >
              <option value="all">All database objects</option>
              {objectNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SQL / messages…"
              className="w-full rounded-md bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-1)] text-xs px-3 py-2"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--pckal-text-muted)]">
              {filtered.length} matching event(s)
            </span>
            <button
              onClick={() => {
                if (window.confirm('Clear retained SQL history? The session total will remain unchanged.')) {
                  clearSqlHistory();
                }
              }}
              className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-1 ring-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]"
            >
              Clear history
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--pckal-border-1)] p-8 text-center text-xs text-[var(--pckal-text-muted)]">
              No events match the current filters.
            </div>
          ) : (
            filtered.map((event) => (
              <div
                key={event.id}
                className="rounded-lg bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-1)] p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          event.crudOp === 'ERROR'
                            ? 'bg-[var(--pckal-rose-bg)] text-[var(--pckal-rose-text)]'
                            : 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)]'
                        }`}
                      >
                        {event.crudOp}
                      </span>
                      <span className="text-xs font-semibold">{event.sqlObject}</span>
                      <span className="text-[10px] text-[var(--pckal-text-muted)] font-mono">
                        {event.endpoint} · {event.status} · {timeOf(event)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1">{event.message}</div>
                  </div>
                  <button
                    onClick={() => copySql(event.sqlStatement)}
                    className="flex-none rounded bg-[var(--pckal-surface-2)] px-2 py-1 text-[10px] text-[var(--pckal-text-muted)] hover:bg-[var(--pckal-hover)]"
                  >
                    Copy SQL
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-all rounded bg-black/40 border border-[var(--pckal-border-1)] p-2 text-[10px] leading-relaxed text-[#6EE7B7]">
                  {event.sqlStatement}
                </pre>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
