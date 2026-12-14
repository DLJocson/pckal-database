/*
    File: frontend/src/components/ui/Modal.tsx
    Target Object(s): UI module for dialogs and confirmation prompts
    Description: Accessible modal shell and ConfirmModal with unique aria-labelledby, focus trapping, focus restoration, stacked-safe body scroll lock, exit animation, and a unified dirty-form discard confirmation dialog across Escape, backdrop click, header close, and footer Cancel/Close/Discard actions.
    Prerequisites: theme/tokens.css, theme/global.css
*/

import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';

const MODAL_EXIT_MS = 150;
const DISMISS_BUTTON_LABELS = new Set(['cancel', 'close', 'discard', 'discard changes']);

const openModalStack: string[] = [];
let scrollLockCount = 0;
let savedBodyOverflow = '';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function lockBodyScroll() {
  if (typeof document === 'undefined') return;
  if (scrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
}

export function unlockBodyScroll() {
  if (typeof document === 'undefined' || scrollLockCount === 0) return;
  scrollLockCount -= 1;
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    savedBodyOverflow = '';
  }
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  ariaLabel?: string;
  children: ReactNode;
  width?: string;
  footer?: ReactNode | ((helpers: { requestClose: () => void }) => ReactNode);
  dirty?: boolean;
  zIndexClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  ariaLabel,
  children,
  width = 'max-w-lg',
  footer,
  dirty = false,
  zIndexClass = 'z-50',
}: ModalProps) {
  const modalId = useId();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const confirmDiscardRef = useRef(false);
  confirmDiscardRef.current = confirmDiscardOpen;

  const requestClose = useCallback(() => {
    if (dirtyRef.current) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  }, [onClose]);

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return undefined;
    }
    setConfirmDiscardOpen(false);
    if (!rendered) return undefined;
    if (prefersReducedMotion()) {
      setRendered(false);
      setClosing(false);
      return undefined;
    }
    setClosing(true);
    const timer = setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, MODAL_EXIT_MS);
    return () => clearTimeout(timer);
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    openModalStack.push(modalId);
    lockBodyScroll();

    const root = dialogRef.current;
    const focusable = () =>
      root
        ? Array.from(
            root.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : [];

    const raf = requestAnimationFrame(() => {
      const initial = focusable()[0] ?? root;
      initial?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (openModalStack[openModalStack.length - 1] !== modalId || confirmDiscardRef.current) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        requestCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = focusable();
      if (!nodes.length) {
        event.preventDefault();
        root?.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !root?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !root?.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) openModalStack.splice(idx, 1);
      unlockBodyScroll();
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [open, modalId]);

  const handleFooterClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (!dirtyRef.current) return;
    const target = event.target as HTMLElement | null;
    const button = target?.closest('button');
    if (!button || button.getAttribute('type') === 'submit') return;
    const label = (button.textContent ?? '').trim().toLowerCase();
    if (DISMISS_BUTTON_LABELS.has(label)) {
      event.preventDefault();
      event.stopPropagation();
      setConfirmDiscardOpen(true);
    }
  };

  if (!rendered) return null;

  const resolvedFooter = typeof footer === 'function' ? footer({ requestClose }) : footer;

  return (
    <>
      <div
        className={`${
          closing ? 'pckal-modal-backdrop-exit' : 'pckal-modal-backdrop'
        } fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 bg-[var(--pckal-overlay)] backdrop-blur-[2px]`}
        onClick={requestClose}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title != null ? titleId : undefined}
          aria-label={title == null ? (ariaLabel ?? 'Dialog') : undefined}
          tabIndex={-1}
          className={`${
            closing ? 'pckal-modal-dialog-exit' : 'pckal-modal-dialog'
          } bg-[var(--pckal-surface-1)] rounded-xl shadow-2xl w-full ${width} max-h-[88vh] flex flex-col border border-[var(--pckal-border-2)] ring-1 ring-[#9929EA]/15 outline-none`}
          onClick={(ev) => ev.stopPropagation()}
        >
          {title != null && (
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--pckal-border-1)] flex-none">
              <h3 id={titleId} className="text-[15px] font-semibold text-[var(--pckal-text-primary)]">
                {title}
              </h3>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close dialog"
                className="text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] p-1 -mr-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="px-5 py-4 overflow-y-auto">{children}</div>
          {resolvedFooter && (
            <div
              onClickCapture={handleFooterClickCapture}
              className="px-5 py-3.5 border-t border-[var(--pckal-border-1)] flex-none flex items-center justify-end gap-2 bg-[var(--pckal-surface-2)] rounded-b-xl"
            >
              {resolvedFooter}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
        title="Discard unsaved changes?"
        message="You have unsaved edits in this form. Discard them and close this dialog?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="danger"
        zIndexClass="z-[80]"
      />
    </>
  );
}

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  zIndexClass?: string;
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  zIndexClass = 'z-[80]',
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width="max-w-md"
      zIndexClass={zIndexClass}
      footer={
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-[var(--pckal-rose-solid)] text-[var(--pckal-rose-button-text)] hover:bg-[var(--pckal-rose-hover)] hover:text-white'
                : 'bg-[#9929EA] text-white hover:bg-[#8a1fd4]'
            }`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        {tone === 'danger' && (
          <div className="w-8 h-8 rounded-lg bg-[var(--pckal-rose-bg)] text-[var(--pckal-danger-text)] ring-1 ring-[var(--pckal-rose-ring)] flex items-center justify-center flex-none">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
        )}
        <p className="text-sm text-[var(--pckal-text-secondary)] leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
}
