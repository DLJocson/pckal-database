/*
    File: frontend/src/components/ui/FieldError.tsx
    Target Object(s): UI module for inline field errors, form error summaries, and form success feedback
    Description: Accessible validation and API feedback primitives (FieldError, FormErrorSummary, FormSuccessBanner) plus extractApiFormErrors() for mapping backend ApiError details.issues payloads to field-level messages.
    Prerequisites: frontend/src/api/api-client.ts ApiError, theme/tokens.css
*/

import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { ApiError } from '../../api/api-client';

export function FieldError({
  id,
  error,
  children,
  className = '',
}: {
  id?: string;
  error?: string | null;
  children?: ReactNode;
  className?: string;
}) {
  const content = error ?? children;
  if (!content) return null;
  return (
    <div
      id={id}
      role="alert"
      className={`mt-1 text-[11px] leading-snug text-[var(--pckal-danger-text)] ${className}`}
    >
      {content}
    </div>
  );
}

export function FormErrorSummary({
  error,
  issues,
  className = '',
}: {
  error?: string | null;
  issues?: string[];
  className?: string;
}) {
  if (!error && (!issues || issues.length === 0)) return null;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2 ${className}`}
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {error && <div className="font-medium leading-snug">{error}</div>}
        {issues && issues.length > 0 && (
          <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px] text-[var(--pckal-danger-soft-text)]">
            {issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function FormSuccessBanner({
  message,
  className = '',
}: {
  message?: string | null;
  className?: string;
}) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`flex items-center gap-2 text-xs text-[var(--pckal-emerald-text)] bg-[var(--pckal-emerald-bg)] ring-1 ring-[var(--pckal-emerald-ring)] rounded-md px-3 py-2 ${className}`}
    >
      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="font-medium leading-snug">{message}</span>
    </div>
  );
}

/** Extract overall summary and per-field errors from an unknown/ApiError rejection. */
export function extractApiFormErrors(
  err: unknown,
  fallback = 'Something went wrong.',
): { summary: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  if (err instanceof ApiError) {
    const details = err.details;
    if (details && typeof details === 'object') {
      const issues = (details as { issues?: unknown }).issues;
      if (Array.isArray(issues)) {
        for (const item of issues) {
          if (!item || typeof item !== 'object') continue;
          const { path, message } = item as { path?: unknown; message?: unknown };
          if (typeof path === 'string' && path && typeof message === 'string' && message) {
            fieldErrors[path] = message;
          }
        }
      }
    }
    return { summary: err.message || fallback, fieldErrors };
  }
  const rawMessage =
    err && typeof err === 'object' && 'message' in err ? (err as { message?: unknown }).message : null;
  return {
    summary: typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage : fallback,
    fieldErrors,
  };
}
