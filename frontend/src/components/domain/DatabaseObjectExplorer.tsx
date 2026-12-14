/*
    File: frontend/src/components/domain/DatabaseObjectExplorer.tsx
    Target Object(s): Read-only reference explorer for all 37 pckal_db objects (20 tables, 9 views, 3 procedures, 2 functions, 3 triggers)
    Description: Interactive read-only explorer with object-type filter pills, search, expandable descriptions, exact SQL signatures/constraints/source files, frontend module cross-references, and Copy SQL actions.
    Prerequisites: frontend/src/data/databaseReference.ts, Toast.tsx
*/

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Eye, FileCode2, Search, Table2, Terminal, Zap, type LucideIcon } from 'lucide-react';
import { DB_OBJECT_REFERENCES, type DbObjectKind, type DbObjectReference } from '../../data/databaseReference';
import { ActiveFilterBar, type ActiveFilterChip } from '../ui/ActiveFilterBar';
import { EmptyState } from '../ui/EmptyState';
import { getInputClassName } from '../ui/FormField';
import { showToast } from '../ui/Toast';

const KIND_META: Record<DbObjectKind, { label: string; badgeCls: string; icon: LucideIcon }> = {
  TABLE: {
    label: 'Table',
    badgeCls: 'bg-[var(--pckal-slate-bg)] text-[var(--pckal-slate-text)] ring-[var(--pckal-slate-ring)]',
    icon: Table2,
  },
  VIEW: {
    label: 'View',
    badgeCls: 'bg-[var(--pckal-blue-bg)] text-[var(--pckal-blue-text)] ring-[var(--pckal-border-2)]',
    icon: Eye,
  },
  PROCEDURE: {
    label: 'Procedure',
    badgeCls: 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-[var(--pckal-accent-border)]',
    icon: Terminal,
  },
  FUNCTION: {
    label: 'Function',
    badgeCls: 'bg-[var(--pckal-teal-bg)] text-[var(--pckal-teal-text)] ring-[var(--pckal-border-2)]',
    icon: FileCode2,
  },
  TRIGGER: {
    label: 'Trigger',
    badgeCls: 'bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-[var(--pckal-amber-ring)]',
    icon: Zap,
  },
};

const FILTER_OPTIONS: { key: 'ALL' | DbObjectKind; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'TABLE', label: 'Tables' },
  { key: 'VIEW', label: 'Views' },
  { key: 'PROCEDURE', label: 'Procedures' },
  { key: 'FUNCTION', label: 'Functions' },
  { key: 'TRIGGER', label: 'Triggers' },
];

export function DatabaseObjectExplorer() {
  const [kindFilter, setKindFilter] = useState<'ALL' | DbObjectKind>('ALL');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    sp_checkout_cart: true,
    vw_product_catalog: true,
  });

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: DB_OBJECT_REFERENCES.length };
    for (const obj of DB_OBJECT_REFERENCES) {
      map[obj.kind] = (map[obj.kind] ?? 0) + 1;
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DB_OBJECT_REFERENCES.filter((obj) => {
      if (kindFilter !== 'ALL' && obj.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        obj.name.toLowerCase().includes(q) ||
        obj.purpose.toLowerCase().includes(q) ||
        obj.sourceFile.toLowerCase().includes(q) ||
        obj.frontendModules.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [kindFilter, search]);

  const toggleExpand = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const copySql = async (obj: DbObjectReference) => {
    try {
      await navigator.clipboard.writeText(obj.sampleSql);
      showToast('success', `Copied SQL for ${obj.name}.`);
    } catch {
      showToast('error', 'Clipboard access unavailable.');
    }
  };

  const activeFilters: ActiveFilterChip[] = [];
  if (kindFilter !== 'ALL') {
    activeFilters.push({
      key: 'kind',
      label: `Kind: ${KIND_META[kindFilter].label}`,
      onClear: () => setKindFilter('ALL'),
    });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setKindFilter('ALL');
    setSearch('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-[var(--pckal-surface-2)] ring-1 ring-[var(--pckal-border-1)] px-4 py-3 text-xs text-[var(--pckal-text-secondary)]">
        Read-only reference derived from <span className="font-mono">database/01_schema/</span> and{' '}
        <span className="font-mono">database/04_programmability/</span>. Distinguishes schema definitions from sample
        calls and live backend operations.
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter database objects by kind">
          {FILTER_OPTIONS.map((opt) => {
            const active = kindFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setKindFilter(opt.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {opt.label} ({counts[opt.key] ?? 0})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search database objects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search object, module, SQL file…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filtered.length}
        totalCount={DB_OBJECT_REFERENCES.length}
        itemLabel="database objects"
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No database objects match"
          hint="Try clearing your search or object-type filter."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
        {filtered.map((obj) => {
          const meta = KIND_META[obj.kind];
          const Icon = meta.icon;
          const isOpen = Boolean(expanded[obj.name]);

          return (
            <div
              key={obj.name}
              className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleExpand(obj.name)}
                className="w-full px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-[var(--pckal-hover)] transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded ring-1 ${meta.badgeCls}`}
                    >
                      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{meta.label.toUpperCase()}</span>
                    </span>
                    <span className="font-mono text-sm font-bold text-[var(--pckal-text-primary)]">{obj.name}</span>
                    <span className="font-mono text-[10px] text-[var(--pckal-text-muted)] truncate">
                      {obj.sourceFile}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--pckal-text-secondary)] mt-1.5">{obj.purpose}</p>
                </div>
                <span className="text-[var(--pckal-text-muted)] mt-1 shrink-0" aria-hidden="true">
                  {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </span>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[var(--pckal-border-1)] bg-[var(--pckal-surface-2)]/45 space-y-3 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--pckal-text-muted)]">
                        Contract / Constraints
                      </div>
                      <div className="font-mono text-[11px] text-[var(--pckal-text-primary)] mt-1 leading-relaxed">
                        {obj.details}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--pckal-text-muted)]">
                        Live Backend Operation & Frontend Modules
                      </div>
                      <div className="text-[var(--pckal-text-secondary)] mt-1">{obj.operation}</div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {obj.frontendModules.map((mod) => (
                          <span
                            key={mod}
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--pckal-surface-1)] ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-accent-text)]"
                          >
                            {mod}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--pckal-text-muted)]">
                        {obj.sqlKind} — <span className="font-mono normal-case">{obj.sourceFile}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => copySql(obj)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Copy SQL</span>
                      </button>
                    </div>
                    <pre className="rounded-lg bg-[var(--pckal-terminal-bg)] text-[var(--pckal-terminal-text)] p-3 text-[11px] overflow-x-auto leading-relaxed border border-[var(--pckal-border-2)]">
                      <code>{obj.sampleSql}</code>
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}
