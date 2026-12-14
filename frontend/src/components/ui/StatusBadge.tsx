/*
    File: frontend/src/components/ui/StatusBadge.tsx
    Target Object(s): UI module for status pills, stock alert pills, and role pills
    Description: Semantic badge primitives mapping backend-supported statuses, inventory levels, and user roles to token-colored pills with descriptive icons so color is never the sole indicator.
    Prerequisites: frontend/src/types/auth.types.ts, theme/tokens.css
*/

import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArchiveX,
  Ban,
  CheckCircle2,
  Clock,
  Cog,
  PackageCheck,
  PackagePlus,
  PauseCircle,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
  User,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { RoleName } from '../../types/auth.types';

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
      className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium leading-4 px-2 py-0.5 rounded-full ring-1 ${TONES[tone] || TONES.slate} ${className}`}
    >
      {children}
    </span>
  );
}

interface StatusMeta {
  tone: BadgeTone;
  label?: string;
  icon: LucideIcon;
}

const STATUS_META: Record<string, StatusMeta> = {
  pending: { tone: 'slate', icon: Clock },
  processing: { tone: 'indigo', icon: Cog },
  shipped: { tone: 'indigo', icon: Truck },
  partially_shipped: { tone: 'amber', label: 'Partially shipped', icon: Truck },
  packed: { tone: 'indigo', icon: PackageCheck },
  delivered: { tone: 'emerald', icon: PackageCheck },
  completed: { tone: 'emerald', icon: CheckCircle2 },
  cancelled: { tone: 'rose', icon: XCircle },
  returned: { tone: 'rose', icon: RotateCcw },
  active: { tone: 'emerald', icon: CheckCircle2 },
  inactive: { tone: 'slate', icon: PauseCircle },
  discontinued: { tone: 'rose', icon: ArchiveX },
  suspended: { tone: 'rose', icon: Ban },
  deactivated: { tone: 'slate', icon: PauseCircle },
  succeeded: { tone: 'emerald', icon: CheckCircle2 },
  pending_payment: { tone: 'amber', label: 'Pending', icon: Clock },
  awaiting_pickup: { tone: 'slate', label: 'Awaiting pickup', icon: Clock },
  in_transit: { tone: 'indigo', label: 'In transit', icon: Truck },
  expired: { tone: 'slate', icon: Clock },
  upcoming: { tone: 'amber', icon: Clock },
  restock: { tone: 'emerald', icon: PackagePlus },
  sale: { tone: 'indigo', icon: ShoppingBag },
  adjustment: { tone: 'amber', icon: SlidersHorizontal },
  return: { tone: 'slate', icon: RotateCcw },
};

export function StatusBadge({
  status,
  className = '',
  hideIcon = false,
}: {
  status: string;
  className?: string;
  hideIcon?: boolean;
}) {
  const meta = STATUS_META[status];
  const label = meta?.label ?? (status ? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ') : 'Unknown');
  const Icon = meta?.icon;
  return (
    <Badge tone={meta?.tone ?? 'slate'} className={className}>
      {!hideIcon && Icon && <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </Badge>
  );
}

export function StockBadge({
  qty,
  threshold = 5,
  className = '',
}: {
  qty: number;
  threshold?: number;
  className?: string;
}) {
  if (qty <= 0) {
    return (
      <Badge tone="rose" className={className}>
        <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Out of stock</span>
      </Badge>
    );
  }
  if (qty <= threshold) {
    return (
      <Badge tone="amber" className={className}>
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Low stock · {qty} left</span>
      </Badge>
    );
  }
  return (
    <Badge tone="emerald" className={className}>
      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>In stock · {qty}</span>
    </Badge>
  );
}

const ROLE_META: Record<string, { tone: BadgeTone; label: string; icon: LucideIcon }> = {
  administrator: { tone: 'indigo', label: 'Administrator', icon: ShieldCheck },
  vendor: { tone: 'amber', label: 'Vendor', icon: Store },
  customer: { tone: 'slate', label: 'Customer', icon: User },
};

export function RoleBadge({
  role,
  className = '',
}: {
  role: RoleName | string;
  className?: string;
}) {
  const meta = ROLE_META[role];
  const Icon = meta?.icon ?? User;
  const label = meta?.label ?? (role ? role.charAt(0).toUpperCase() + role.slice(1).replace(/_/g, ' ') : 'User');
  return (
    <Badge tone={meta?.tone ?? 'slate'} className={className}>
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
