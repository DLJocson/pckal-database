/*
    File: frontend/src/components/ui/Toast.tsx
    Target Object(s): UI module for transient notifications with queue, hover/focus pause, and SQL trace panel
    Description: Toast queue renderer fed by a small store. Displays neutral surface cards with colored status icons (success, error, warning, info), auto-dismisses after ~4.5s (pausing on hover/focus), and renders an optional nested SQL trace panel from backend X-PCKAL-SQL-Trace metadata (hidden in presentation mode).
    Prerequisites: theme/tokens.css, theme/global.css, frontend/src/api/api-client.ts (consumeLastTrace), frontend/src/context/DebugContext.tsx
*/

import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Terminal, X } from 'lucide-react';
import { ApiError, consumeLastTrace, type LastTrace } from '../../api/api-client';
import { useDebug } from '../../context/DebugContext';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export type ToastTrace = Pick<LastTrace, 'method' | 'path' | 'status' | 'summary'> &
  Partial<Pick<LastTrace, 'crudOp' | 'sqlObject' | 'sqlStatement' | 'message'>>;

export interface ToastMessage {
  id: string;
  type: ToastVariant;
  message: string;
  trace?: ToastTrace;
  durationMs: number;
  closing?: boolean;
}

export interface ShowToastOptions {
  durationMs?: number;
  trace?: ToastTrace | null;
}

const DEFAULT_DURATION_MS = 4500;
const EXIT_ANIMATION_MS = 160;
const MAX_TOASTS = 4;

type Listener = (toasts: ToastMessage[]) => void;

interface TimerState {
  timerId: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
  paused: boolean;
}

let queue: ToastMessage[] = [];
let seq = 0;
const listeners = new Set<Listener>();
const timers = new Map<string, TimerState>();
const exitTimers = new Map<string, ReturnType<typeof setTimeout>>();

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function notify() {
  const snapshot = queue;
  listeners.forEach((listener) => listener(snapshot));
}

function clearAutoTimer(id: string) {
  const state = timers.get(id);
  if (state?.timerId) clearTimeout(state.timerId);
  timers.delete(id);
}

function clearExitTimer(id: string) {
  const t = exitTimers.get(id);
  if (t) clearTimeout(t);
  exitTimers.delete(id);
}

function removeToastImmediate(id: string) {
  clearAutoTimer(id);
  clearExitTimer(id);
  queue = queue.filter((item) => item.id !== id);
  notify();
}

function startAutoTimer(id: string, durationMs: number) {
  if (durationMs <= 0) return;
  clearAutoTimer(id);
  const timerId = setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  timers.set(id, {
    timerId,
    startedAt: Date.now(),
    remainingMs: durationMs,
    paused: false,
  });
}

export function pauseToast(id: string): void {
  const state = timers.get(id);
  if (!state || state.paused) return;
  if (state.timerId) clearTimeout(state.timerId);
  const elapsed = Date.now() - state.startedAt;
  timers.set(id, {
    timerId: null,
    startedAt: state.startedAt,
    remainingMs: Math.max(0, state.remainingMs - elapsed),
    paused: true,
  });
}

export function resumeToast(id: string): void {
  const state = timers.get(id);
  if (!state || !state.paused) return;
  const target = queue.find((item) => item.id === id);
  if (!target || target.closing) {
    timers.delete(id);
    return;
  }
  const remaining = Math.max(400, state.remainingMs);
  const timerId = setTimeout(() => {
    dismissToast(id);
  }, remaining);
  timers.set(id, {
    timerId,
    startedAt: Date.now(),
    remainingMs: remaining,
    paused: false,
  });
}

export function dismissToast(id?: string): void {
  if (!id) {
    [...queue].forEach((item) => removeToastImmediate(item.id));
    return;
  }
  const target = queue.find((item) => item.id === id);
  if (!target || target.closing) return;

  clearAutoTimer(id);
  if (prefersReducedMotion()) {
    removeToastImmediate(id);
    return;
  }

  queue = queue.map((item) => (item.id === id ? { ...item, closing: true } : item));
  notify();
  clearExitTimer(id);
  const exitId = setTimeout(() => {
    removeToastImmediate(id);
  }, EXIT_ANIMATION_MS);
  exitTimers.set(id, exitId);
}

function captureTrace(): ToastTrace | undefined {
  const trace = consumeLastTrace();
  if (!trace) return undefined;
  return {
    method: trace.method,
    path: trace.path,
    status: trace.status,
    summary: trace.summary,
    crudOp: trace.crudOp,
    sqlObject: trace.sqlObject,
    sqlStatement: trace.sqlStatement,
    message: trace.message,
  };
}

/** Show a queued transient toast. Auto-dismisses after ~4.5s (pauses on hover/focus). */
export function showToast(type: ToastVariant, message: string, options: ShowToastOptions = {}): string {
  const id = `toast-${++seq}`;
  const durationMs = options.durationMs ?? DEFAULT_DURATION_MS;
  const trace = options.trace === undefined ? captureTrace() : (options.trace ?? undefined);

  if (queue.length >= MAX_TOASTS) {
    const oldest = queue.find((item) => !item.closing) ?? queue[0];
    if (oldest) removeToastImmediate(oldest.id);
  }

  queue = [...queue, { id, type, message, trace, durationMs }];
  notify();
  startAutoTimer(id, durationMs);
  return id;
}

export function toastError(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError) {
    const issues = extractIssues(err.details);
    return showToast('error', issues.length ? `${err.message} ${issues.join(' ')}` : err.message || fallback);
  }
  const rawMessage = err && typeof err === 'object' && 'message' in err ? (err as { message?: unknown }).message : null;
  const message = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage : fallback;
  return showToast('error', message);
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

const VARIANT_META: Record<ToastVariant, { icon: typeof CheckCircle2; iconClass: string; label: string }> = {
  success: { icon: CheckCircle2, iconClass: 'text-[var(--pckal-emerald-text)]', label: 'Success' },
  error: { icon: AlertCircle, iconClass: 'text-[var(--pckal-danger-text)]', label: 'Error' },
  warning: { icon: AlertTriangle, iconClass: 'text-[var(--pckal-amber-text)]', label: 'Warning' },
  info: { icon: Info, iconClass: 'text-[var(--pckal-blue-text)]', label: 'Information' },
};

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastMessage[]>(queue);
  const { presentationMode } = useDebug();

  useEffect(() => {
    const listener: Listener = setToasts;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] w-[min(32rem,calc(100vw-2rem))] flex flex-col gap-2 items-center pointer-events-none"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {toasts.map((toast) => {
        const meta = VARIANT_META[toast.type];
        const Icon = meta.icon;
        const isAssertive = toast.type === 'error' || toast.type === 'warning';
        const trace = toast.trace;
        const isRejected =
          Boolean(trace) &&
          (toast.type === 'error' || (trace?.status ?? 200) >= 400 || trace?.crudOp === 'ERROR');
        const traceText = trace ? trace.sqlStatement || trace.summary : '';

        return (
          <div
            key={toast.id}
            role={isAssertive ? 'alert' : 'status'}
            aria-live={isAssertive ? 'assertive' : 'polite'}
            aria-atomic="true"
            onMouseEnter={() => pauseToast(toast.id)}
            onMouseLeave={() => resumeToast(toast.id)}
            onFocus={() => pauseToast(toast.id)}
            onBlur={(ev) => {
              if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) {
                resumeToast(toast.id);
              }
            }}
            className={`${
              toast.closing ? 'pckal-toast-exit' : 'pckal-toast-enter'
            } pointer-events-auto w-full bg-[var(--pckal-surface-1)] text-[var(--pckal-text-primary)] rounded-lg shadow-2xl ring-1 ring-[var(--pckal-border-2)] px-4 py-3 flex items-start gap-3`}
          >
            <Icon className={`w-4 h-4 mt-0.5 flex-none ${meta.iconClass}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold leading-snug break-words">
                <span className="sr-only">{meta.label}: </span>
                {toast.message}
              </div>
              {trace && !presentationMode && (
                <div
                  className={`debug-chrome mt-2 rounded-md border px-2.5 py-2 ${
                    isRejected
                      ? 'border-[var(--pckal-rose-border)] bg-[var(--pckal-rose-bg)]'
                      : 'border-[var(--pckal-emerald-border)] bg-[var(--pckal-terminal-bg)]'
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 text-[9px] uppercase tracking-wider font-bold mb-1 ${
                      isRejected ? 'text-[var(--pckal-danger-soft-text)]' : 'text-[var(--pckal-terminal-green)]'
                    }`}
                  >
                    <Terminal className="w-3 h-3 flex-none" aria-hidden="true" />
                    <span>
                      {isRejected ? 'Rejected / rolled back' : 'Committed'} · SQL trace · {trace.method} {trace.path} (
                      {trace.status})
                    </span>
                  </div>
                  {traceText && (
                    <div
                      className={`font-mono text-[10px] leading-relaxed break-all ${
                        isRejected ? 'text-[var(--pckal-rose-soft-text)]' : 'text-[var(--pckal-terminal-muted)]'
                      }`}
                    >
                      {traceText}
                    </div>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] flex-none p-0.5 -mr-1 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
