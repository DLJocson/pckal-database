/*
    File: frontend/src/components/layout/AppNavbar.tsx
    Target Object(s): UI module for the global header (logo, primary nav, auth chip, theme toggle)
    Description: Application navbar rendered on every page. Shows navigation links scoped to the user's roles, the signed-in user chip with logout, the cart badge for customers, and the theme toggle from ThemeContext.
    Prerequisites: frontend/src/context/AuthContext.tsx, ThemeContext.tsx, theme/tokens.css
*/

import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Boxes,
  Cpu,
  Layers,
  Moon,
  Package,
  Shield,
  ShoppingCart,
  Star,
  Store,
  Sun,
  Tag,
  TrendingUp,
  UserCheck,
  ChevronDown,
  LogOut,
  Presentation,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useDebug } from '../../context/DebugContext';
import { cartApi } from '../../api/api-endpoints';
import { CART_CHANGED_EVENT } from '../../api/api-client';
import { useApi } from '../../hooks/useApi';

const CUSTOMER_NAV = [
  { to: '/catalog', label: 'Catalog', icon: Layers },
  { to: '/promotions', label: 'Promotions', icon: Tag },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/profile', label: 'My Profile', icon: UserCheck },
];

const VENDOR_NAV = [
  { to: '/vendor', label: 'Dashboard', icon: Store },
  { to: '/vendor/listings', label: 'Listings', icon: Layers },
  { to: '/vendor/inventory', label: 'Inventory', icon: Boxes },
  { to: '/vendor/fulfillment', label: 'Fulfillment', icon: Package },
  { to: '/vendor/promotions', label: 'Promotions', icon: Tag },
  { to: '/vendor/sales', label: 'Sales', icon: TrendingUp },
  { to: '/vendor/ratings', label: 'Ratings', icon: Star },
  { to: '/vendor/storefront', label: 'Storefront', icon: Store },
];

export function AppNavbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showSql, toggleShowSql, presentationMode, togglePresentationMode, sqlLogOpen, setSqlLogOpen, sqlEvents } = useDebug();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isCustomer = user?.activeRole === 'customer';
  const isVendor = user?.activeRole === 'vendor';
  const isAdmin = user?.activeRole === 'administrator';

  const cart = useApi(
    () => (isCustomer && isAuthenticated ? cartApi.get() : Promise.resolve(null)),
    [isCustomer, isAuthenticated, user?.id],
  );
  const cartCount = cart.data?.itemCount ?? 0;

  // Refetch the badge whenever any page mutates the cart.
  const { refetch: refetchCart } = cart;
  useEffect(() => {
    const handler = () => refetchCart();
    window.addEventListener(CART_CHANGED_EVENT, handler);
    return () => window.removeEventListener(CART_CHANGED_EVENT, handler);
  }, [refetchCart]);

  const initials = (user?.fullName ?? user?.username ?? '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium flex-none whitespace-nowrap ${
      isActive
        ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-text-primary)] ring-1 ring-[#9929EA]/50'
        : 'text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] hover:bg-[var(--pckal-hover)]'
    }`;

  const roleNavLinks = isAdmin ? (
    <>
      <NavLink to="/admin" end className={navLinkClass}>
        <Shield className="w-3.5 h-3.5" /> Console
      </NavLink>
      <NavLink to="/admin/users" className={navLinkClass}>Users</NavLink>
      <NavLink to="/admin/vendors" className={navLinkClass}>Vendors</NavLink>
      <NavLink to="/admin/products" className={navLinkClass}>Products</NavLink>
      <NavLink to="/admin/categories" className={navLinkClass}>Categories</NavLink>
      <NavLink to="/admin/listings" className={navLinkClass}>Listings</NavLink>
      <NavLink to="/admin/reports" className={navLinkClass}>Reports</NavLink>
    </>
  ) : isVendor ? (
    VENDOR_NAV.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/vendor'}
        className={navLinkClass}
      >
        <item.icon className="w-3.5 h-3.5" /> {item.label}
      </NavLink>
    ))
  ) : (
    CUSTOMER_NAV.map((item) => (
      <NavLink key={item.to} to={item.to} className={navLinkClass}>
        <item.icon className="w-3.5 h-3.5" /> {item.label}
      </NavLink>
    ))
  );

  const cartLink =
    isCustomer && isAuthenticated ? (
      <NavLink
        to="/cart"
        className={`relative flex items-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium flex-none whitespace-nowrap ${
          'text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] hover:bg-[var(--pckal-hover)]'
        }`}
      >
        <ShoppingCart className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Cart</span>
        {cartCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-[#9929EA] text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {cartCount}
          </span>
        )}
      </NavLink>
    ) : null;

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-[var(--pckal-header-bg)] backdrop-blur-md text-[var(--pckal-text-primary)] border-b border-[#9929EA]/30">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-5">
          <div className="flex items-center gap-1 sm:gap-1.5 min-h-14 py-1.5">
            <Link to={isAuthenticated ? (isAdmin ? '/admin' : isVendor ? '/vendor' : '/catalog') : '/login'} className="flex items-center gap-2 font-semibold text-[15px] flex-none">
              <div className="pckal-emblem-glow w-7 h-7 rounded bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center">
                <Cpu className="w-4 h-4 text-white" />
              </div>
              <span className="tracking-tight font-bold">PCKAL</span>
            </Link>

            {isAuthenticated && user && (
              <nav aria-label="Primary" className="hidden xl:flex flex-1 flex-wrap items-center gap-0.5 min-w-0">
                {roleNavLinks}
                {cartLink}
              </nav>
            )}

            <div className="ml-auto flex items-center gap-1 sm:gap-1.5 flex-none">

          {!presentationMode && (
            <label className="debug-chrome hidden lg:flex items-center gap-1.5 px-2 py-1.5 rounded-md text-[11px] font-medium text-[var(--pckal-text-muted)] ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] cursor-pointer select-none flex-none">
              <input
                type="checkbox"
                checked={showSql}
                onChange={toggleShowSql}
                className="accent-[#9929EA] w-3.5 h-3.5"
              />
              <span className="hidden 2xl:inline">Show SQL / DB Mapping</span>
              <span className="2xl:hidden">Show SQL</span>
            </label>
          )}

          {!presentationMode && (
            <button
              type="button"
              onClick={() => setSqlLogOpen(!sqlLogOpen)}
              className={`debug-chrome flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ring-1 transition flex-none ${
                sqlLogOpen
                  ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-[#9929EA]/40'
                  : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
              }`}
              title="Open the live SQL execution log"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SQL Log ({sqlEvents.length})</span>
              <span className="sm:hidden">SQL ({sqlEvents.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={togglePresentationMode}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium ring-1 transition flex-none ${
              presentationMode
                ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-[#9929EA]/40'
                : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
            }`}
            title="Hide developer and database debug chrome"
          >
            <Presentation className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">{presentationMode ? 'Exit presentation' : 'Presentation mode'}</span>
            <span className="hidden sm:inline 2xl:hidden">{presentationMode ? 'Exit' : 'Present'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] transition flex-none"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden 2xl:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {isAuthenticated && user ? (
            <div className="relative flex-none">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)] rounded-md pl-2 pr-2.5 py-1.5 ring-1 ring-[var(--pckal-border-2)]"
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center text-[10px] font-bold text-white flex-none">
                  {initials}
                </div>
                <div className="text-left hidden 2xl:block">
                  <div className="text-xs font-medium text-[var(--pckal-text-primary)] leading-tight">{user.username}</div>
                  <div className="text-[10px] text-[var(--pckal-text-muted)] leading-tight capitalize">{user.activeRole}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--pckal-text-muted)]" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-[var(--pckal-surface-1)] rounded-lg shadow-2xl ring-1 ring-[var(--pckal-border-1)] py-1.5 text-[var(--pckal-text-primary)] z-50">
                    <div className="px-3 py-2 border-b border-[var(--pckal-border-1)]">
                      <div className="text-sm font-medium truncate">{user.fullName}</div>
                      <div className="text-[11px] text-[var(--pckal-text-muted)] font-mono truncate">{user.email}</div>
                    </div>
                    {!presentationMode && (
                      <div className="debug-chrome px-3 py-2 border-b border-[var(--pckal-border-1)] space-y-1.5">
                        <label className="flex items-center gap-2 text-xs text-[var(--pckal-text-secondary)] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={showSql}
                            onChange={toggleShowSql}
                            className="accent-[#9929EA] w-3.5 h-3.5"
                          />
                          Show SQL / DB Mapping
                        </label>
                        <button
                          onClick={() => {
                            setMenuOpen(false);
                            setSqlLogOpen(true);
                          }}
                          className="w-full flex items-center gap-2 text-xs text-[var(--pckal-text-secondary)] hover:text-[var(--pckal-text-primary)] py-0.5"
                        >
                          <Terminal className="w-3.5 h-3.5" /> SQL Log ({sqlEvents.length})
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        togglePresentationMode();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      {presentationMode ? 'Exit presentation' : 'Presentation mode'}
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-hover)]"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
            ) : (
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-md text-sm font-medium bg-[#9929EA] text-white hover:bg-[#8a1fd4] flex-none"
              >
                Sign in
              </Link>
            )}
            </div>
          </div>

          {isAuthenticated && user && (
            <nav
              aria-label="Primary"
              className="xl:hidden flex flex-wrap items-center gap-0.5 border-t border-[var(--pckal-border-1)] py-1.5"
            >
              {roleNavLinks}
              {cartLink}
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
