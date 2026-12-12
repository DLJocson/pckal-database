/*
    File: frontend/src/components/ui/Toast.tsx
    Target Object(s): UI module for transient success/error notifications
    Description: Toast renderer fed by a small toast store. Displays user-facing messages only — no simulated SQL trace or commit/reject chrome.
    Prerequisites: theme/tokens.css
*/

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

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
  const message =
    err && typeof err === 'object' && 'message' in err ? String((err as Error).message) : fallback;
  showToast('error', message || fallback);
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
