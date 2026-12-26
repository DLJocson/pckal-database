/*
    File: frontend/src/components/layout/WorkspaceTabs.tsx
    Target Object(s): Shared secondary underline tab navigation for Vendor and Admin workspaces
    Description: Reusable horizontal tab bar rendered once inside the Vendor and Admin route wrappers in App.tsx. Highlights the active React route, supports keyboard navigation, and scrolls horizontally on narrow viewports.
    Prerequisites: react-router-dom NavLink, frontend/src/theme/global.css (.no-scrollbar)
*/

import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Cpu,
  Database,
  FolderTree,
  Layers,
  LayoutDashboard,
  Package,
  Receipt,
  Star,
  Store,
  Tag,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type WorkspaceKind = 'vendor' | 'admin';

interface WorkspaceTabItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const VENDOR_TABS: WorkspaceTabItem[] = [
  { to: '/vendor', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/vendor/listings', label: 'Listings', icon: Layers },
  { to: '/vendor/inventory', label: 'Inventory', icon: Boxes },
  { to: '/vendor/fulfillment', label: 'Fulfillment', icon: Package },
  { to: '/vendor/promotions', label: 'Promotions', icon: Tag },
  { to: '/vendor/sales', label: 'Sales', icon: TrendingUp },
  { to: '/vendor/ratings', label: 'Ratings', icon: Star },
  { to: '/vendor/storefront', label: 'Storefront', icon: Store },
];

const ADMIN_TABS: WorkspaceTabItem[] = [
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/vendors', label: 'Vendors', icon: Store },
  { to: '/admin/products', label: 'Products', icon: Cpu },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/listings', label: 'Listings', icon: Layers },
  { to: '/admin/orders', label: 'Orders', icon: Receipt },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/database', label: 'Database', icon: Database },
];

export function WorkspaceTabs({ workspace }: { workspace: WorkspaceKind }) {
  const tabs = workspace === 'vendor' ? VENDOR_TABS : ADMIN_TABS;
  const label = workspace === 'vendor' ? 'Vendor workspace navigation' : 'Admin console navigation';

  return (
    <div className="max-w-[1200px] mx-auto px-4 lg:px-6 pt-5">
      <nav
        aria-label={label}
        className="flex items-center gap-5 border-b border-[var(--pckal-border-1)] overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 pb-2.5 text-sm font-medium flex-none border-b-2 transition-colors whitespace-nowrap focus-visible:outline-offset-[-2px] ${
                  isActive
                    ? 'text-[var(--pckal-accent-text)] border-[#9929EA]'
                    : 'text-[var(--pckal-text-muted)] border-transparent hover:text-[var(--pckal-text-primary)]'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5 flex-none" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
