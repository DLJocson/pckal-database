/*
    File: frontend/src/components/domain/SqlQueryShowcase.tsx
    Target Object(s): Curated verbatim SQL examples from database/03_queries, database/04_programmability, and database/05_security
    Description: Educational read-only SQL query showcase with category filters, lightweight keyword highlighting, source file attribution, Copy SQL action, and links to live Admin Reports where applicable. Never executes arbitrary SQL from the browser.
    Prerequisites: frontend/src/data/databaseReference.ts, Toast.tsx
*/

import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Code2, Copy, Info } from 'lucide-react';
import { CURATED_SQL_EXAMPLES, type CuratedSqlExample } from '../../data/databaseReference';
import { showToast } from '../ui/Toast';

const SQL_KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'JOIN',
  'LEFT',
  'ON',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'EXISTS',
  'IN',
  'AS',
  'GROUP',
  'BY',
  'HAVING',
  'ORDER',
  'ASC',
  'DESC',
  'COUNT',
  'DISTINCT',
  'SUM',
  'COALESCE',
  'OVER',
  'DATE_FORMAT',
  'DROP',
  'TEMPORARY',
  'TABLE',
  'IF',
  'CREATE',
  'PRIMARY',
  'KEY',
  'INT',
  'NULL',
  'INSERT',
  'INTO',
  'VALUES',
  'FOR',
  'UPDATE',
  'NOW',
  'CONCAT',
  'SHOW',
  'GRANTS',
  'USING',
  'CURRENT_USER',
  'CURRENT_ROLE',
  'MIN',
]);

function highlightSqlLine(line: string, lineIdx: number): ReactNode {
  if (line.trimStart().startsWith('--')) {
    return (
      <span key={lineIdx} className="text-[var(--pckal-terminal-muted)] italic">
        {line}
      </span>
    );
  }
  const tokens = line.split(/(\b[A-Za-z_][A-Za-z0-9_]*\b|'[^']*')/g);
  return (
    <span key={lineIdx}>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith("'") && tok.endsWith("'")) {
          return (
            <span key={i} className="text-[var(--pckal-terminal-gold)]">
              {tok}
            </span>
          );
        }
        if (SQL_KEYWORDS.has(tok.toUpperCase())) {
          return (
            <span key={i} className="text-[var(--pckal-terminal-purple)] font-semibold">
              {tok}
            </span>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
    </span>
  );
}

export function SqlQueryShowcase() {
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(CURATED_SQL_EXAMPLES.map((q) => q.category)))] as const,
    [],
  );
  const [category, setCategory] = useState<string>('All');

  const examples = useMemo(
    () => (category === 'All' ? CURATED_SQL_EXAMPLES : CURATED_SQL_EXAMPLES.filter((q) => q.category === category)),
    [category],
  );

  const copySql = async (ex: CuratedSqlExample) => {
    try {
      await navigator.clipboard.writeText(ex.sql);
      showToast('success', `Copied "${ex.title}".`);
    } catch {
      showToast('error', 'Clipboard access unavailable.');
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg bg-[var(--pckal-surface-2)] ring-1 ring-[var(--pckal-border-1)] px-4 py-3 text-xs text-[var(--pckal-text-secondary)]"
      >
        <Info className="w-4 h-4 text-[var(--pckal-accent-text)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Curated read-only SQL examples taken verbatim from <span className="font-mono">database/03_queries/</span>,{' '}
          <span className="font-mono">database/04_programmability/</span>, and{' '}
          <span className="font-mono">database/05_security/</span>. Arbitrary SQL execution is disabled in the browser;
          live analytics run through authenticated Admin Reports endpoints.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter SQL examples by category">
        {categories.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                active
                  ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                  : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {examples.map((ex) => (
          <article
            key={ex.id}
            className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden"
          >
            <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Code2 className="w-4 h-4 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[var(--pckal-text-primary)]">{ex.title}</h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)]">
                    {ex.category}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[var(--pckal-text-muted)] mt-1">{ex.sourceFile}</div>
              </div>
              <div className="flex items-center gap-2">
                {ex.relatedReport && (
                  <Link
                    to="/admin/reports"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)] hover:bg-[var(--pckal-purple-soft-bg)]"
                  >
                    <span>Live in Reports</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => copySql(ex)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>Copy SQL</span>
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs text-[var(--pckal-text-secondary)]">{ex.purpose}</p>
              <pre className="rounded-lg bg-[var(--pckal-terminal-bg)] text-[var(--pckal-terminal-text)] p-3.5 text-[11px] overflow-x-auto leading-relaxed border border-[var(--pckal-border-2)]">
                <code>
                  {ex.sql.split('\n').map((line, idx, arr) => (
                    <span key={idx}>
                      {highlightSqlLine(line, idx)}
                      {idx < arr.length - 1 ? '\n' : ''}
                    </span>
                  ))}
                </code>
              </pre>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
