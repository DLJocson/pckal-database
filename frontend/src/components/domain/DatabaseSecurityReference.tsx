/*
    File: frontend/src/components/domain/DatabaseSecurityReference.tsx
    Target Object(s): Read-only RBAC & privilege reference derived from database/05_security/*.sql
    Description: Displays the 6 MySQL least-privilege roles, mapped @'localhost' service accounts, exact table/routine grant matrix, and expandable revocation/audit SQL scripts from database/05_security/.
    Prerequisites: frontend/src/data/databaseReference.ts, Toast.tsx
*/

import { useState } from 'react';
import { CheckCircle2, Copy, Info, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { MYSQL_ROLES_REFERENCE, SECURITY_SQL_REFERENCES } from '../../data/databaseReference';
import { showToast } from '../ui/Toast';

export function DatabaseSecurityReference() {
  const [showRevokeSql, setShowRevokeSql] = useState(false);
  const [showAuditSql, setShowAuditSql] = useState(false);

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('success', `Copied ${label}.`);
    } catch {
      showToast('error', 'Clipboard access unavailable.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Reference disclaimer */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg bg-[var(--pckal-blue-bg)] text-[var(--pckal-blue-text)] ring-1 ring-[var(--pckal-border-2)] px-4 py-3 text-xs"
      >
        <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-semibold">Static SQL RBAC Reference:</span> Roles, service accounts, grants, and
          revocations below are derived verbatim from <span className="font-mono">database/05_security/</span> scripts
          (<span className="font-mono">01_create_mysql_roles.sql</span> – <span className="font-mono">05_audit_privileges.sql</span>).
          This view does not execute live <span className="font-mono">SHOW GRANTS</span> queries against MySQL.
        </div>
      </div>

      {/* Role summary cards */}
      <section aria-label="MySQL least-privilege roles">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-4 h-4 text-[var(--pckal-accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">
            Least-privilege MySQL roles & service accounts (6 roles)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MYSQL_ROLES_REFERENCE.map((role) => (
            <div
              key={role.roleName}
              className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--pckal-accent-text)]">{role.roleName}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ring-1 ${
                      role.ddlAllowed
                        ? 'bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-[var(--pckal-amber-ring)]'
                        : 'bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)] ring-[var(--pckal-emerald-ring)]'
                    }`}
                  >
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>{role.ddlAllowed ? 'DBA / DDL' : 'No DDL'}</span>
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[var(--pckal-text-muted)] mt-1">{role.serviceAccount}</div>
                <p className="text-xs text-[var(--pckal-text-secondary)] mt-2 leading-relaxed">{role.purpose}</p>
              </div>
              <div className="pt-2 border-t border-[var(--pckal-border-1)] text-[11px] space-y-1">
                <div>
                  <span className="text-[var(--pckal-text-muted)]">Schema: </span>
                  <span className="font-mono text-[var(--pckal-text-primary)]">{role.schemaGrants}</span>
                </div>
                <div>
                  <span className="text-[var(--pckal-text-muted)]">Routines: </span>
                  <span className="font-mono text-[var(--pckal-text-primary)]">{role.routineGrants}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Privilege matrix */}
      <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
        <div className="px-4 py-3 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-semibold text-[var(--pckal-text-primary)]">
            Privilege matrix (<span className="font-mono text-xs">02_grant_privileges.sql</span>)
          </h2>
          <button
            type="button"
            onClick={() => copyText('role & grant SQL', SECURITY_SQL_REFERENCES.createAndGrant)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)]"
          >
            <Copy className="w-3 h-3" aria-hidden="true" />
            <span>Copy grant SQL</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="dashboard-table w-full min-w-[820px] text-xs">
            <caption className="sr-only">MySQL role privilege matrix for pckal_db</caption>
            <thead>
              <tr>
                <th className="px-4 py-2.5 text-left">Role</th>
                <th className="px-4 py-2.5 text-left">Service account</th>
                <th className="px-4 py-2.5 text-left">Schema-wide grants</th>
                <th className="px-4 py-2.5 text-left">Table-specific grants</th>
                <th className="px-4 py-2.5 text-left">Routine EXECUTE</th>
                <th className="px-4 py-2.5 text-center">DDL</th>
              </tr>
            </thead>
            <tbody>
              {MYSQL_ROLES_REFERENCE.map((role) => (
                <tr key={role.roleName}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[var(--pckal-accent-text)]">
                    {role.roleName}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--pckal-text-muted)]">
                    {role.serviceAccount}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{role.schemaGrants}</td>
                  <td className="px-4 py-2.5 text-[11px] text-[var(--pckal-text-secondary)] whitespace-normal max-w-[220px]">
                    {role.tableGrants}
                  </td>
                  <td className="px-4 py-2.5 text-[11px] font-mono text-[var(--pckal-text-secondary)] whitespace-normal max-w-[240px]">
                    {role.routineGrants}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {role.ddlAllowed ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--pckal-amber-text)] mx-auto" aria-label="DDL allowed" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[var(--pckal-text-muted)] mx-auto" aria-label="DDL denied" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Revocation & Audit scripts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[var(--pckal-text-primary)]">
                Revocation verification (<span className="font-mono">04_revoke_privileges.sql</span>)
              </h3>
              <p className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">
                Offboarding & least-privilege revocation across roles and service accounts.
              </p>
            </div>
            <button
              type="button"
              aria-expanded={showRevokeSql}
              onClick={() => setShowRevokeSql((v) => !v)}
              className="px-2.5 py-1 rounded text-[11px] font-medium ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
            >
              {showRevokeSql ? 'Hide SQL' : 'View SQL'}
            </button>
          </div>
          {showRevokeSql && (
            <div className="space-y-2">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText('revocation SQL', SECURITY_SQL_REFERENCES.revokeSample)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" /> Copy SQL
                </button>
              </div>
              <pre className="rounded-lg bg-[var(--pckal-terminal-bg)] text-[var(--pckal-terminal-text)] p-3 text-[11px] overflow-x-auto leading-relaxed">
                <code>{SECURITY_SQL_REFERENCES.revokeSample}</code>
              </pre>
            </div>
          )}
        </div>

        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[var(--pckal-text-primary)]">
                Privilege audit checks (<span className="font-mono">05_audit_privileges.sql</span>)
              </h3>
              <p className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">
                DBA queries inspecting role definitions and effective service-account grants.
              </p>
            </div>
            <button
              type="button"
              aria-expanded={showAuditSql}
              onClick={() => setShowAuditSql((v) => !v)}
              className="px-2.5 py-1 rounded text-[11px] font-medium ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
            >
              {showAuditSql ? 'Hide SQL' : 'View SQL'}
            </button>
          </div>
          {showAuditSql && (
            <div className="space-y-2">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText('audit SQL', SECURITY_SQL_REFERENCES.auditSample)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" /> Copy SQL
                </button>
              </div>
              <pre className="rounded-lg bg-[var(--pckal-terminal-bg)] text-[var(--pckal-terminal-text)] p-3 text-[11px] overflow-x-auto leading-relaxed">
                <code>{SECURITY_SQL_REFERENCES.auditSample}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
