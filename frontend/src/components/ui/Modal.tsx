/*
    File: frontend/src/components/ui/Modal.tsx
    Target Object(s): UI module for dialogs (review form, inventory history, listing editor, promotion editor, confirmation prompts)
    Description: Accessible modal shell with overlay, escape-to-close, focus trap, and optional dirty-form close guard used by all form dialogs across customer, vendor, and admin pages.
    Prerequisites: theme/tokens.css
*/

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
  footer,
  dirty = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  width?: string;
  footer?: ReactNode;
  dirty?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(false);

  const requestClose = () => {
    if (dirty && dirtyRef.current && !window.confirm('You have unsaved changes. Discard them and close this form?')) {
      return;
    }
    dirtyRef.current = false;
    onClose();
  };

  useEffect(() => {
    if (!open) return undefined;
    dirtyRef.current = false;
    const root = dialogRef.current;
    const focusable = () =>
      root
        ? Array.from(
            root.querySelectorAll<HTMLElement>(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : [];
    const initial = focusable()[0];
    initial?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = focusable();
      if (!nodes.length) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const markDirty = () => {
    if (dirty) dirtyRef.current = true;
  };

  return (
    <div
      className="pckal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--pckal-overlay)] backdrop-blur-[2px]"
      onClick={requestClose}
      onInputCapture={markDirty}
      onChangeCapture={markDirty}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className={`pckal-modal-dialog bg-[var(--pckal-surface-1)] rounded-xl shadow-2xl w-full ${width} max-h-[88vh] flex flex-col border border-[var(--pckal-border-2)] ring-1 ring-[#9929EA]/15`}
        onClick={(ev) => ev.stopPropagation()}
      >
        {title != null && (
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--pckal-border-1)] flex-none">
            <h3 className="text-[15px] font-semibold text-[var(--pckal-text-primary)]">{title}</h3>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close dialog"
              className="text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] p-1 -mr-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--pckal-border-1)] flex-none flex items-center justify-end gap-2 bg-[var(--pckal-surface-2)] rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
