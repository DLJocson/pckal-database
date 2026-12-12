/*
    File: frontend/src/components/ui/Toast.tsx
    Target Object(s): UI module for transient success/error notifications
    Description: Toast renderer fed by a small toast store. Displays user-facing messages only — no simulated SQL trace or commit/reject chrome.
    Prerequisites: theme/tokens.css
*/

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { ApiError } from '../../api/api-client';

export interface ToastMessage {
  type: 'success' | 'error';
  message: string;
}

type Listener = (toast: ToastMessage | null) => void;

let current: ToastMessage | null = null;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setTimeout> | null = null;

function emit(toast: ToastMessage | null) {
  current = toast;
  listeners.forEach((l) => l(toast));
}

/** Show a transient toast. Auto-dismisses after ~4.5s. */
export function showToast(type: 'success' | 'error', message: string) {
  if (timer) clearTimeout(timer);
  emit({ type, message });
  timer = setTimeout(() => emit(null), 4500);
}

export function toastError(err: unknown, fallback = 'Something went wrong.') {
  if (err instanceof ApiError) {
    const issues = extractIssues(err.details);
    showToast('error', issues.length ? `${err.message} ${issues.join(' ')}` : err.message || fallback);
    return;
  }
  const message =
    err && typeof err === 'object' && 'message' in err ? String((err as Error).message) : fallback;
  showToast('error', message || fallback);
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
        className={`pckal-toast-enter pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-2xl ring-1 text-sm font-medium max-w-md ${
          toast.type === 'success'
            ? 'bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)] ring-[var(--pckal-emerald-ring)]'
            : 'bg-[var(--pckal-rose-bg)] text-[var(--pckal-rose-text)] ring-[var(--pckal-rose-ring)]'
        }`}
        role="status"
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 flex-none" />
        ) : (
          <XCircle className="w-4 h-4 flex-none" />
        )}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
