/*
    File: frontend/src/pages/admin/AdminDatabasePage.tsx
    Target Object(s): /admin/database route (Admin-only educational reference)
    Description: Dedicated Admin database reference page (max-w-[1200px]) organizing Database Object Explorer (37 objects), Security Audit / RBAC Reference (6 MySQL roles), and SQL Query Showcase (curated repository queries) into accessible internal tabs.
    Prerequisites: DatabaseObjectExplorer.tsx, DatabaseSecurityReference.tsx, SqlQueryShowcase.tsx, databaseReference.ts
*/

import { useRef, useState, type KeyboardEvent } from 'react';
import { Code2, Database, ShieldCheck } from 'lucide-react';
import { DatabaseObjectExplorer } from '../../components/domain/DatabaseObjectExplorer';
import { DatabaseSecurityReference } from '../../components/domain/DatabaseSecurityReference';
import { SqlQueryShowcase } from '../../components/domain/SqlQueryShowcase';
import { CURATED_SQL_EXAMPLES, DB_OBJECT_REFERENCES, MYSQL_ROLES_REFERENCE } from '../../data/databaseReference';

type DatabaseTabKey = 'objects' | 'security' | 'showcase';
const TAB_ORDER: DatabaseTabKey[] = ['objects', 'security', 'showcase'];

export function AdminDatabasePage() {
  const [activeTab, setActiveTab] = useState<DatabaseTabKey>('objects');
  const tabRefs = useRef<Partial<Record<DatabaseTabKey, HTMLButtonElement | null>>>({});

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: DatabaseTabKey) => {
    const idx = TAB_ORDER.indexOf(current);
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_ORDER.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const nextKey = TAB_ORDER[nextIdx];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6 space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Database reference
          </h1>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)]">
            pckal_db · utf8mb4_unicode_ci · InnoDB
          </span>
        </div>
        <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
          Schema objects, programmability routines, least-privilege MySQL RBAC grants, and curated SQL queries sourced
          directly from the repository <span className="font-mono text-xs">database/</span> directory.
        </p>
      </div>

      {/* Internal section tabs */}
      <div
        role="tablist"
        aria-label="Database reference sections"
        className="flex flex-wrap items-center gap-2 border-b border-[var(--pckal-border-1)] pb-3"
      >
        <button
          ref={(el) => {
            tabRefs.current.objects = el;
          }}
          id="tab-db-objects"
          type="button"
          role="tab"
          tabIndex={activeTab === 'objects' ? 0 : -1}
          aria-selected={activeTab === 'objects'}
          aria-controls="panel-db-objects"
          onClick={() => setActiveTab('objects')}
          onKeyDown={(e) => handleTabKeyDown(e, 'objects')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold ring-1 transition-colors ${
            activeTab === 'objects'
              ? 'bg-[#9929EA] text-white ring-[#9929EA]'
              : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
          }`}
        >
          <Database className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Database Objects ({DB_OBJECT_REFERENCES.length})</span>
        </button>

        <button
          ref={(el) => {
            tabRefs.current.security = el;
          }}
          id="tab-db-security"
          type="button"
          role="tab"
          tabIndex={activeTab === 'security' ? 0 : -1}
          aria-selected={activeTab === 'security'}
          aria-controls="panel-db-security"
          onClick={() => setActiveTab('security')}
          onKeyDown={(e) => handleTabKeyDown(e, 'security')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold ring-1 transition-colors ${
            activeTab === 'security'
              ? 'bg-[#9929EA] text-white ring-[#9929EA]'
              : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Security &amp; RBAC ({MYSQL_ROLES_REFERENCE.length} roles)</span>
        </button>

        <button
          ref={(el) => {
            tabRefs.current.showcase = el;
          }}
          id="tab-db-showcase"
          type="button"
          role="tab"
          tabIndex={activeTab === 'showcase' ? 0 : -1}
          aria-selected={activeTab === 'showcase'}
          aria-controls="panel-db-showcase"
          onClick={() => setActiveTab('showcase')}
          onKeyDown={(e) => handleTabKeyDown(e, 'showcase')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold ring-1 transition-colors ${
            activeTab === 'showcase'
              ? 'bg-[#9929EA] text-white ring-[#9929EA]'
              : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>SQL Query Showcase ({CURATED_SQL_EXAMPLES.length})</span>
        </button>
      </div>

      {activeTab === 'objects' && (
        <div id="panel-db-objects" role="tabpanel" aria-labelledby="tab-db-objects">
          <DatabaseObjectExplorer />
        </div>
      )}
      {activeTab === 'security' && (
        <div id="panel-db-security" role="tabpanel" aria-labelledby="tab-db-security">
          <DatabaseSecurityReference />
        </div>
      )}
      {activeTab === 'showcase' && (
        <div id="panel-db-showcase" role="tabpanel" aria-labelledby="tab-db-showcase">
          <SqlQueryShowcase />
        </div>
      )}
    </div>
  );
}
