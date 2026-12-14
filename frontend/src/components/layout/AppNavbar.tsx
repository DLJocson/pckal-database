/*
    File: frontend/src/components/layout/AppNavbar.tsx
    Target Object(s): UI module for the global header (logo, primary nav, debug chrome controls, theme toggle, user menu)
    Description: Compact 56px single-row application navbar rendered inside the shared sticky header. Shows hybrid workspace/customer navigation links, cart badge for customers, Show SQL toggle, Presentation Mode toggle, SQL Log drawer trigger, theme toggle, and accessible user dropdown.
    Prerequisites: frontend/src/context/AuthContext.tsx, ThemeContext.tsx, DebugContext.tsx, theme/global.css
*/

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Cpu,
  Database,
  History,
  Layers,
  LogOut,
  Moon,
  Package,
  Presentation,
  Shield,
  ShoppingCart,
  Store,
  Sun,
  Tag,
  UserCheck,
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

const ACTIVE_GLOW = 'shadow-[0_0_14px_-4px_rgba(153,41,234,0.65)]';

export function AppNavbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    showSql,
    toggleShowSql,
    presentationMode,
    togglePresentationMode,
    sqlLogOpen,
    setSqlLogOpen,
    sqlEvents,
  } = useDebug();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const closeMenu = (restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => menuButtonRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  // Move focus to first menu item when dropdown opens via keyboard or click.
  useEffect(() => {
    if (!menuOpen) return;
    const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]');
    first?.focus();
  }, [menuOpen]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]') ?? [],
    );
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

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
    `flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium flex-none whitespace-nowrap shrink-0 transition-colors ${
      isActive
        ? `bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-text-primary)] ring-1 ring-[#9929EA]/50 ${ACTIVE_GLOW}`
        : 'text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] hover:bg-[var(--pckal-hover)]'
    }`;

  const cartActive = location.pathname === '/cart' || location.pathname.startsWith('/checkout');

  const roleNavLinks = isAdmin ? (
    <NavLink to="/admin" className={navLinkClass}>
      <Shield className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="sm:hidden">Admin</span>
      <span className="hidden sm:inline">Admin Console</span>
    </NavLink>
  ) : isVendor ? (
    <NavLink to="/vendor" className={navLinkClass}>
      <Store className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="sm:hidden">Vendor</span>
      <span className="hidden sm:inline">Vendor Dashboard</span>
    </NavLink>
  ) : (
    CUSTOMER_NAV.map((item) => (
      <NavLink key={item.to} to={item.to} className={navLinkClass}>
        <item.icon className="w-3.5 h-3.5" aria-hidden="true" /> {item.label}
      </NavLink>
    ))
  );

  return (
    <div className="h-14 bg-[var(--pckal-header-bg)] backdrop-blur-md text-[var(--pckal-text-primary)] border-b border-[#9929EA]/30">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 lg:px-6 h-full flex items-center gap-1.5 sm:gap-2">
        <Link
          to={isAuthenticated ? (isAdmin ? '/admin' : isVendor ? '/vendor' : '/catalog') : '/login'}
          className="flex items-center gap-2 font-semibold text-[15px] flex-none"
        >
          <div className="pckal-emblem-glow w-7 h-7 rounded bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <span className="tracking-tight font-bold">PCKAL</span>
          {!presentationMode && (
            <span className="debug-chrome font-mono text-[10px] text-[var(--pckal-text-muted)] font-normal border border-[var(--pckal-border-2)] rounded px-1.5 py-0.5 ml-0.5 hidden xl:inline">
              pckal_db
            </span>
          )}
        </Link>

        {isAuthenticated && user && (
          <nav
            aria-label="Primary"
            className="flex items-center gap-1 flex-1 overflow-x-auto no-scrollbar min-w-0"
          >
            {roleNavLinks}
          </nav>
        )}

        {isCustomer && isAuthenticated && (
          <NavLink
            to="/cart"
            aria-label={`Shopping cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
            className={`relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-sm font-medium flex-none whitespace-nowrap transition-colors ${
              cartActive
                ? `bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-text-primary)] ring-1 ring-[#9929EA]/50 ${ACTIVE_GLOW}`
                : 'text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] hover:bg-[var(--pckal-hover)]'
            }`}
          >
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span
                key={cartCount}
                className="pckal-badge-bump absolute -top-1.5 -right-1.5 bg-[#9929EA] text-white text-[10px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center tabular-nums"
              >
                {cartCount}
              </span>
            )}
          </NavLink>
        )}

        <div className="ml-auto flex items-center gap-1.5 flex-none">
          {!presentationMode && (
            <label
              title="Show SQL / DB Mapping"
              className="debug-chrome hidden xl:flex items-center gap-1.5 text-xs text-[var(--pckal-text-muted)] flex-none select-none cursor-pointer border-l border-[var(--pckal-border-2)] pl-2.5 ml-0.5 whitespace-nowrap"
            >
              <input
                type="checkbox"
                checked={showSql}
                onChange={toggleShowSql}
                className="accent-[#9929EA] w-3.5 h-3.5"
              />
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden 2xl:inline">Show SQL / DB Mapping</span>
              <span className="2xl:hidden">Show SQL</span>
            </label>
          )}

          <button
            type="button"
            onClick={togglePresentationMode}
            aria-pressed={presentationMode}
            className={`${
              isAuthenticated && !presentationMode ? 'hidden md:flex' : 'flex'
            } items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-medium ring-1 transition flex-none whitespace-nowrap ${
              presentationMode
                ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-soft-text)] ring-[#9929EA]/40'
                : 'bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover-strong)]'
            }`}
            title="Hide developer and database debug chrome"
          >
            <Presentation className="w-3.5 h-3.5 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline 2xl:hidden">
              {presentationMode ? 'Exit' : 'Present'}
            </span>
            <span className="hidden 2xl:inline">
              {presentationMode ? 'Exit presentation' : 'Presentation mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'light'}
            className="pckal-theme-toggle flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-semibold ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] transition flex-none"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {!presentationMode && (
            <button
              type="button"
              onClick={() => setSqlLogOpen(!sqlLogOpen)}
              aria-expanded={sqlLogOpen}
              aria-controls="pckal-sql-drawer"
              className={`debug-chrome ${
                isAuthenticated ? 'hidden md:flex' : 'flex'
              } items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--pckal-emerald-bg)] ring-1 text-[var(--pckal-emerald-text)] hover:bg-[var(--pckal-emerald-hover)] transition flex-none whitespace-nowrap ${
                sqlLogOpen
                  ? `ring-[#9929EA] ${ACTIVE_GLOW}`
                  : 'ring-[var(--pckal-emerald-ring)]'
              }`}
              title="Open the live SQL execution log"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">SQL Log</span>
              <span className="font-mono tabular-nums">({sqlEvents.length})</span>
            </button>
          )}

          {isAuthenticated && user ? (
            <div className="relative flex-none">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-controls={menuOpen ? 'pckal-user-menu' : undefined}
                aria-label={`Account menu for ${user.username}`}
                className="flex items-center gap-1.5 bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)] rounded-md pl-2 pr-2.5 py-1.5 ring-1 ring-[var(--pckal-border-2)]"
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#9929EA] to-[#FF5FCF] flex items-center justify-center text-[10px] font-bold text-white flex-none">
                  {initials}
                </div>
                <div className="text-left hidden xl:block">
                  <div className="text-xs font-medium text-[var(--pckal-text-primary)] leading-tight">
                    {user.username}
                  </div>
                  <div className="text-[10px] text-[var(--pckal-text-muted)] leading-tight capitalize">
                    {user.activeRole}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--pckal-text-muted)]" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => closeMenu(false)}
                    aria-hidden="true"
                  />
                  <div
                    ref={menuRef}
                    id="pckal-user-menu"
                    role="menu"
                    aria-label="User menu"
                    onKeyDown={handleMenuKeyDown}
                    className="absolute right-0 top-full mt-2 w-56 bg-[var(--pckal-surface-1)] rounded-lg shadow-2xl ring-1 ring-[var(--pckal-border-1)] py-1.5 text-[var(--pckal-text-primary)] z-50"
                  >
                    <div className="px-3 py-2 border-b border-[var(--pckal-border-1)]">
                      <div className="text-sm font-medium truncate">{user.fullName}</div>
                      <div className="text-[11px] text-[var(--pckal-text-muted)] font-mono truncate">
                        {user.email}
                      </div>
                    </div>

                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => closeMenu(false)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> My Profile
                    </Link>

                    {!presentationMode && (
                      <div className="debug-chrome xl:hidden py-1.5 border-y border-[var(--pckal-border-1)] space-y-0.5">
                        <button
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={showSql}
                          onClick={toggleShowSql}
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] text-left"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                              showSql
                                ? 'bg-[#9929EA] border-[#9929EA] text-white'
                                : 'border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)]'
                            }`}
                          >
                            {showSql && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span>Show SQL / DB Mapping</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            closeMenu(false);
                            setSqlLogOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] hover:text-[var(--pckal-text-primary)] text-left"
                        >
                          <History className="w-3.5 h-3.5" aria-hidden="true" /> SQL Log ({sqlEvents.length})
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu(false);
                        togglePresentationMode();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] text-left"
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      {presentationMode ? 'Exit presentation' : 'Presentation mode'}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--pckal-danger-text)] hover:bg-[var(--pckal-hover)] text-left"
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
              className="px-3.5 py-1.5 rounded-md text-sm font-medium bg-[#9929EA] text-white hover:bg-[#8a1fd4] flex-none whitespace-nowrap"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
