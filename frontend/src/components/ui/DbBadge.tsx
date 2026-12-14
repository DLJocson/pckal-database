/*
    File: frontend/src/components/ui/DbBadge.tsx
    Target Object(s): UI module mapping PCKAL database objects to kind-colored pills
    Description: Renders a small mono pill identifying the database object (VIEW / PROCEDURE / FUNCTION / TRIGGER / TABLE) backing the adjacent UI element. Self-hides when the "Show SQL / DB Mapping" toggle is off or presentation mode is active (via .presentation-mode CSS). Registry covers all 9 views, 3 procedures, 2 functions, 3 triggers, and base tables.
    Prerequisites: frontend/src/context/DebugContext.tsx, theme/tokens.css
*/

import { Eye, FileCode2, Table2, Terminal, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDebug } from '../../context/DebugContext';

type ObjectKind = 'VIEW' | 'PROCEDURE' | 'FUNCTION' | 'TRIGGER' | 'TABLE';

interface DbObject {
  kind: ObjectKind;
  label: string;
}

const V = (label: string): DbObject => ({ kind: 'VIEW', label });
const P = (label: string): DbObject => ({ kind: 'PROCEDURE', label });
const F = (label: string): DbObject => ({ kind: 'FUNCTION', label });
const T = (label: string): DbObject => ({ kind: 'TRIGGER', label });
const TB = (label: string): DbObject => ({ kind: 'TABLE', label });

/** Registry of every database object surfaced in the UI. Keys match sqlObject names in SQL traces. */
export const DB_OBJECTS: Record<string, DbObject> = {
  // Views
  vw_product_catalog: V('vw_product_catalog'),
  vw_vendor_listing_pricing: V('vw_vendor_listing_pricing'),
  vw_active_promotions: V('vw_active_promotions'),
  vw_low_stock_inventory: V('vw_low_stock_inventory'),
  vw_product_ratings: V('vw_product_ratings'),
  vw_vendor_ratings: V('vw_vendor_ratings'),
  vw_best_selling_products: V('vw_best_selling_products'),
  vw_monthly_sales: V('vw_monthly_sales'),
  vw_vendor_sales_summary: V('vw_vendor_sales_summary'),
  // Procedures
  sp_checkout_cart: P('sp_checkout_cart(...)'),
  sp_adjust_inventory: P('sp_adjust_inventory(...)'),
  sp_update_vendor_order_status: P('sp_update_vendor_order_status(...)'),
  // Functions
  fn_calculate_order_total: F('fn_calculate_order_total()'),
  fn_calculate_promotional_price: F('fn_calculate_promotional_price()'),
  // Triggers
  trg_inventory_transaction_after_insert: T('trg_inventory_transaction_after_insert'),
  trg_promotion_before_insert: T('trg_promotion_before_insert'),
  trg_promotion_before_update: T('trg_promotion_before_update'),
  // Base tables
  Users: TB('Users'),
  User_Roles: TB('User_Roles'),
  Roles: TB('Roles'),
  Vendors: TB('Vendors'),
  Products: TB('Products'),
  Categories: TB('Categories'),
  CPU_Specifications: TB('CPU_Specifications'),
  GPU_Specifications: TB('GPU_Specifications'),
  Vendor_Products: TB('Vendor_Products'),
  Inventory: TB('Inventory'),
  Inventory_Transactions: TB('Inventory_Transactions'),
  Promotions: TB('Promotions'),
  Shopping_Carts: TB('Shopping_Carts'),
  Cart_Items: TB('Cart_Items'),
  Orders: TB('Orders'),
  Vendor_Orders: TB('Vendor_Orders'),
  Order_Items: TB('Order_Items'),
  Payments: TB('Payments'),
  Shipments: TB('Shipments'),
  Reviews: TB('Reviews'),
};

const KIND_STYLES: Record<ObjectKind, string> = {
  VIEW: 'bg-[var(--pckal-blue-bg)] text-[var(--pckal-blue-text)] ring-[var(--pckal-border-2)]',
  PROCEDURE: 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-[var(--pckal-accent-border)]',
  FUNCTION: 'bg-[var(--pckal-teal-bg)] text-[var(--pckal-teal-text)] ring-[var(--pckal-border-2)]',
  TRIGGER: 'bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-[var(--pckal-gold-ring)]',
  TABLE: 'bg-[var(--pckal-slate-bg)] text-[var(--pckal-slate-text)] ring-[var(--pckal-slate-ring)]',
};

const KIND_ICONS: Record<ObjectKind, LucideIcon> = {
  VIEW: Eye,
  PROCEDURE: Terminal,
  FUNCTION: FileCode2,
  TRIGGER: Zap,
  TABLE: Table2,
};

export function DbBadge({ obj, className = '' }: { obj: string; className?: string }) {
  const { showSql } = useDebug();
  const meta = DB_OBJECTS[obj];
  if (!showSql || !meta) return null;
  const Icon = KIND_ICONS[meta.kind];
  return (
    <span
      className={`db-badge debug-chrome inline-flex items-center gap-1 font-mono text-[10px] font-medium px-1.5 py-0.5 rounded ring-1 ${KIND_STYLES[meta.kind]} ${className}`}
      title={`${meta.kind}: ${meta.label}`}
    >
      <Icon className="w-2.5 h-2.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
