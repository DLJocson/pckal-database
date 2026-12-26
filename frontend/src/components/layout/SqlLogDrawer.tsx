/*
    File: frontend/src/components/layout/SqlLogDrawer.tsx
    Target Object(s): UI module — slide-over drawer for the live SQL execution log
    Description: Right-side drawer fed by DebugContext.sqlEvents (real X-PCKAL-SQL-TRACE backend events) with dedicated dark terminal styling regardless of light/dark theme, backdrop blur, slide-in animation, Escape dismissal, focus management, and body scroll lock.
    Prerequisites: frontend/src/context/DebugContext.tsx, theme/tokens.css, theme/global.css
*/

import { useEffect, useMemo, useRef, useState } from 'react';
import { Terminal, X } from 'lucide-react';
import { useDebug, type CrudOp, type SqlLogEntry } from '../../context/DebugContext';
import { ConfirmModal, lockBodyScroll, unlockBodyScroll } from '../ui/Modal';

const CRUD_FILTERS: (CrudOp | 'all')[] = ['all', 'CREATE', 'READ', 'UPDATE', 'DELETE', 'PROC', 'TRIGGER', 'TRANSACTION', 'ERROR'];

function timeOf(entry: SqlLogEntry): string {
  return new Date(entry.at).toLocaleTimeString();
}

export function SqlLogDrawer() {
  const { sqlLogOpen, setSqlLogOpen, sqlEvents, totalSqlEvents, clearSqlHistory } = useDebug();
  const [crudFilter, setCrudFilter] = useState<CrudOp | 'all'>('all');
  const [objectFilter, setObjectFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const confirmClearRef = useRef(false);
  confirmClearRef.current = confirmClearOpen;

  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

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

  useEffect(() => {
    if (!sqlLogOpen) return undefined;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    lockBodyScroll();

    requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const getFocusable = () =>
      panelRef.current
        ? Array.from(
            panelRef.current.querySelectorAll<HTMLElement>(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : [];

    const onKeyDown = (event: KeyboardEvent) => {
      if (confirmClearRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setSqlLogOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = getFocusable();
      if (!nodes.length) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unlockBodyScroll();
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        target.focus();
      } else {
        document.querySelector<HTMLElement>('[aria-controls="pckal-sql-drawer"]')?.focus();
      }
    };
  }, [sqlLogOpen, setSqlLogOpen]);

  if (!sqlLogOpen) return null;

  const copySql = async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } catch {
      // Clipboard unavailable — non-fatal for a demo aid.
    }
  };

  return (
    <div
      className="debug-chrome pckal-modal-backdrop sql-drawer-backdrop fixed inset-0 z-[70]"
      onClick={() => setSqlLogOpen(false)}
      role="presentation"
    >
      <aside
        ref={panelRef}
        id="pckal-sql-drawer"
        className="pckal-drawer-panel absolute right-0 top-0 h-full w-full max-w-2xl bg-[var(--pckal-terminal-bg)] text-[var(--pckal-terminal-text)] shadow-2xl border-l border-[#9929EA]/25 flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sql-drawer-title"
        aria-describedby="sql-drawer-subtitle"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-[#2A233D] flex items-start justify-between gap-3">
          <div>
            <h2 id="sql-drawer-title" className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
              <Terminal className="w-4 h-4 text-[var(--pckal-terminal-emerald)]" />
              SQL execution log
            </h2>
            <div id="sql-drawer-subtitle" className="text-[11px] text-[var(--pckal-terminal-muted)] mt-1">
              Live trace from the backend · retained history is capped at 200 events
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setSqlLogOpen(false)}
            className="text-[var(--pckal-terminal-muted)] hover:text-[#F8FAFC] p-1 rounded"
            aria-label="Close SQL log"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[#2A233D] space-y-3">
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-md bg-[var(--pckal-terminal-surface)] p-2 ring-1 ring-[#2A233D]">
              <div className="text-[var(--pckal-terminal-muted)]">Retained events</div>
              <div className="text-lg font-bold text-[#F8FAFC]">{sqlEvents.length}</div>
            </div>
            <div className="rounded-md bg-[var(--pckal-terminal-surface)] p-2 ring-1 ring-[#2A233D]">
              <div className="text-[var(--pckal-terminal-muted)]">Total session events</div>
              <div className="text-lg font-bold text-[#F8FAFC]">{totalSqlEvents}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CRUD_FILTERS.map((op) => (
              <button
                key={op}
                type="button"
                aria-pressed={crudFilter === op}
                onClick={() => setCrudFilter(op)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ring-1 transition ${
                  crudFilter === op
                    ? 'bg-[#9929EA] text-[#F8FAFC] ring-[#9929EA]'
                    : 'bg-[var(--pckal-terminal-surface)] text-[var(--pckal-terminal-muted)] ring-[#2A233D] hover:bg-[#1E1A2E]'
                }`}
              >
                {op === 'all' ? 'All operations' : op}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr] gap-2">
            <select
              aria-label="Filter by database object"
              value={objectFilter}
              onChange={(e) => setObjectFilter(e.target.value)}
              className="w-full rounded-md bg-[var(--pckal-terminal-surface)] border border-[#2A233D] text-xs text-[var(--pckal-terminal-text)] px-2.5 py-2"
            >
              <option value="all">All database objects</option>
              {objectNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <input
              aria-label="Search SQL statements and messages"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SQL / messages…"
              className="w-full rounded-md bg-[var(--pckal-terminal-surface)] border border-[#2A233D] text-xs text-[var(--pckal-terminal-text)] placeholder:text-[var(--pckal-terminal-muted)]/70 px-3 py-2"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--pckal-terminal-muted)]">
              {filtered.length} matching event(s)
            </span>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#13111C] text-[var(--pckal-terminal-muted)] ring-1 ring-[#2A233D] hover:bg-[#2A233D] hover:text-[#F8FAFC]"
            >
              Clear history
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2A233D] p-8 text-center text-xs text-[var(--pckal-terminal-muted)]">
              No events match the current filters.
            </div>
          ) : (
            filtered.map((event) => (
              <div
                key={event.id}
                className="rounded-lg bg-[var(--pckal-terminal-surface)] border border-[#2A233D] p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          event.crudOp === 'ERROR'
                            ? 'bg-[#2E0B22] text-[#FDA4AF]'
                            : 'bg-[#1a0b2e] text-[var(--pckal-terminal-purple)]'
                        }`}
                      >
                        {event.crudOp}
                      </span>
                      <span className="text-xs font-semibold text-[#F8FAFC]">{event.sqlObject}</span>
                      <span className="text-[10px] text-[var(--pckal-terminal-muted)] font-mono">
                        {event.endpoint} · {event.status} · {timeOf(event)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--pckal-terminal-muted)] mt-1">{event.message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copySql(event.id, event.sqlStatement)}
                    className="flex-none rounded bg-[#13111C] px-2 py-1 text-[10px] text-[var(--pckal-terminal-muted)] ring-1 ring-[#2A233D] hover:bg-[#2A233D] hover:text-[#F8FAFC]"
                  >
                    {copiedId === event.id ? 'Copied' : 'Copy SQL'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-all rounded bg-[var(--pckal-terminal-bg)] border border-[#2A233D] p-2 text-[10px] leading-relaxed text-[var(--pckal-terminal-green)]">
                  {event.sqlStatement}
                </pre>
              </div>
            ))
          )}
        </div>
      </aside>

      <ConfirmModal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSqlHistory();
          setConfirmClearOpen(false);
        }}
        title="Clear SQL log history?"
        message="Clear the retained SQL trace events from this drawer? Your session query total will remain unchanged."
        confirmLabel="Clear history"
        tone="danger"
        zIndexClass="z-[80]"
      />
    </div>
  );
}
