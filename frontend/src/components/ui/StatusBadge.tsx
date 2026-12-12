/*
    File: frontend/src/components/ui/StatusBadge.tsx
    Target Object(s): UI module for status pills (order/suborder/shipment/payment/promotion/listing states)
    Description: Small badge component mapping status strings to color variants (pending, processing, shipped, completed, cancelled, active, suspended, etc.) used across tables, steppers, and detail pages.
    Prerequisites: frontend/src/api/dto-mappers.ts status variant mapping, theme/tokens.css
*/

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

export type BadgeTone = 'slate' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'zinc';

const TONES: Record<BadgeTone, string> = {
  slate: 'bg-[var(--pckal-slate-bg)] text-[var(--pckal-slate-text)] ring-[var(--pckal-slate-ring)]',
  emerald: 'bg-[var(--pckal-emerald-bg)] text-[var(--pckal-emerald-text)] ring-[var(--pckal-emerald-ring)]',
  amber: 'bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-[var(--pckal-amber-ring)]',
  rose: 'bg-[var(--pckal-rose-bg)] text-[var(--pckal-rose-text)] ring-[var(--pckal-rose-ring)]',
  indigo: 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-[var(--pckal-accent-border)]',
  zinc: 'bg-[var(--pckal-slate-bg)] text-[var(--pckal-text-primary)] ring-[var(--pckal-border-2)]',
};

export function Badge({
  children,
  tone = 'slate',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ring-1 ${TONES[tone] || TONES.slate} ${className}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, BadgeTone> = {
  pending: 'slate',
  processing: 'indigo',
  shipped: 'indigo',
  partially_shipped: 'amber',
  packed: 'indigo',
  delivered: 'emerald',
  completed: 'emerald',
  cancelled: 'rose',
  returned: 'rose',
  active: 'emerald',
  inactive: 'slate',
  discontinued: 'rose',
  suspended: 'rose',
  deactivated: 'slate',
  succeeded: 'emerald',
  pending_payment: 'amber',
  awaiting_pickup: 'slate',
  in_transit: 'indigo',
  expired: 'slate',
  upcoming: 'amber',
};

const STATUS_LABELS: Record<string, string> = {
  partially_shipped: 'Partially shipped',
  pending_payment: 'Pending',
  awaiting_pickup: 'Awaiting pickup',
  in_transit: 'In transit',
};

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const label = STATUS_LABELS[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
  return (
    <Badge tone={STATUS_TONES[status] ?? 'slate'} className={className}>
      {label}
    </Badge>
  );
}

export function StockBadge({ qty, threshold = 5 }: { qty: number; threshold?: number }) {
  if (qty <= 0) {
    return (
      <Badge tone="rose">
        <XCircle className="w-3 h-3" /> Out of stock
      </Badge>
    );
  }
  if (qty <= threshold) {
    return (
      <Badge tone="amber">
        <AlertTriangle className="w-3 h-3" /> Low stock · {qty} left
      </Badge>
    );
  }
  return (
    <Badge tone="emerald">
      <CheckCircle2 className="w-3 h-3" /> In stock · {qty}
    </Badge>
  );
}
