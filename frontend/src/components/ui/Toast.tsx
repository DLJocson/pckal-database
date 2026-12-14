/*
    File: frontend/src/components/ui/Toast.tsx
    Target Object(s): UI module for transient success/error notifications with optional SQL trace line
    Description: Toast renderer fed by a small toast store. Displays user-facing messages; when the triggering API call was a mutation, a dismissible secondary line shows the executed/rejected SQL trace summary captured from the backend X-PCKAL-SQL-Trace header. The trace line is hidden in presentation mode.
    Prerequisites: theme/tokens.css, frontend/src/api/api-client.ts (consumeLastTrace), frontend/src/context/DebugContext.tsx
*/

import { useEffect, useState } from 'react';
import { CheckCircle2, Terminal, X, XCircle } from 'lucide-react';
import { ApiError, consumeLastTrace } from '../../api/api-client';
import { useDebug } from '../../context/DebugContext';

export interface ToastMessage {
  type: 'success' | 'error';
  message: string;
  trace?: string;
}

type Listener = (toast: ToastMessage | null) => void;

let current: ToastMessage | null = null;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setTimeout> | null = null;

function emit(toast: ToastMessage | null) {
  current = toast;
  listeners.forEach((l) => l(toast));
}

function dismiss() {
  if (timer) clearTimeout(timer);
  emit(null);
}

function traceSummary(): string | undefined {
  const t = consumeLastTrace();
  return t ? `${t.method} ${t.path} → ${t.status} · ${t.summary}` : undefined;
}

/** Show a transient toast. Auto-dismisses after ~6s; click ✕ to dismiss early. */
export function showToast(type: 'success' | 'error', message: string) {
  if (timer) clearTimeout(timer);
  emit({ type, message, trace: traceSummary() });
  timer = setTimeout(() => emit(null), 6000);
}

export function toastError(err: unknown, fallback = 'Something went wrong.') {
  if (err instanceof ApiError) {
    const issues = extractIssues(err.details);
    showToast('error', issues.length ? `${err.message} ${issues.join(' ')}` : err.message || fallback);
    return;
  }
  const rawMessage = err && typeof err === 'object' && 'message' in err ? (err as { message?: unknown }).message : null;
  const message = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage : fallback;
  showToast('error', message);
}

/** Pull "path: message" strings out of the backend's validation `details.issues` payload. */
function extractIssues(details: unknown): string[] {
  if (!details || typeof details !== 'object') return [];
  const issues = (details as { issues?: unknown }).issues;
  if (!Array.isArray(issues)) return [];
  return issues
    .map((i) => {
      if (!i || typeof i !== 'object') return null;
      const { path, message } = i as { path?: unknown; message?: unknown };
      if (typeof message !== 'string') return null;
      return typeof path === 'string' && path ? `${path}: ${message}` : message;
    })
    .filter((s): s is string => Boolean(s))
    .slice(0, 3);
}

export function ToastViewport() {
  const [toast, setToast] = useState<ToastMessage | null>(current);
  const { presentationMode } = useDebug();

  useEffect(() => {
    const listener: Listener = setToast;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (!toast) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] pointer-events-none">
      <div
        className={`pckal-toast-enter pointer-events-auto flex items-start gap-2.5 px-4 py-2.5 rounded-lg shadow-2xl ring-1 text-sm font-medium max-w-md ${
          toast.type === 'success'
            ? 'bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)] ring-[var(--pckal-emerald-ring)]'
            : 'bg-[var(--pckal-rose-bg)] text-[var(--pckal-rose-text)] ring-[var(--pckal-rose-ring)]'
        }`}
        role="status"
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 flex-none mt-0.5" />
        ) : (
          <XCircle className="w-4 h-4 flex-none mt-0.5" />
        )}
        <div className="min-w-0">
          <div>{toast.message}</div>
          {toast.trace && !presentationMode && (
            <div className="mt-1 flex items-center gap-1 text-[10px] font-mono opacity-80">
              <Terminal className="w-3 h-3 flex-none" />
              <span className="truncate">{toast.trace}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="flex-none p-0.5 opacity-60 hover:opacity-100"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}