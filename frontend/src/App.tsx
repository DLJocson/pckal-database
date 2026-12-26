/*
    File: frontend/src/App.tsx
    Target Object(s): Route table for customer, vendor, admin, and auth pages; app shell (sticky header, workspace switcher, workspace tabs, error boundary, toasts, SQL log drawer)
    Description: Top-level React component. Coordinates the navbar and workspace switcher in one sticky header synchronized with --pckal-header-h, mounts shared Vendor/Admin WorkspaceTabs via nested Outlet routes, wraps routes in an ErrorBoundary, and mounts ToastViewport and SqlLogDrawer.
    Prerequisites: frontend/src/pages/**, frontend/src/components/**, frontend/src/context/**
*/

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppNavbar } from './components/layout/AppNavbar';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { SqlLogDrawer } from './components/layout/SqlLogDrawer';
import { hasDualWorkspace, WorkspaceSwitcherBanner } from './components/layout/WorkspaceSwitcherBanner';
import { WorkspaceTabs, type WorkspaceKind } from './components/layout/WorkspaceTabs';
import { ToastViewport } from './components/ui/Toast';
import { LoginPage } from './pages/auth/LoginPage';
import { CatalogPage } from './pages/customer/CatalogPage';
import { ProductDetailPage } from './pages/customer/ProductDetailPage';
import { ComparePage } from './pages/customer/ComparePage';
import { PromotionsPage } from './pages/customer/PromotionsPage';
import { CartPage } from './pages/customer/CartPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { OrdersPage } from './pages/customer/OrdersPage';
import { OrderDetailPage } from './pages/customer/OrderDetailPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { VendorDashboardPage } from './pages/vendor/VendorDashboardPage';
import { VendorListingsPage } from './pages/vendor/VendorListingsPage';
import { VendorInventoryPage } from './pages/vendor/VendorInventoryPage';
import { VendorFulfillmentPage } from './pages/vendor/VendorFulfillmentPage';
import { VendorPromotionsPage } from './pages/vendor/VendorPromotionsPage';
import { VendorSalesPage } from './pages/vendor/VendorSalesPage';
import { VendorRatingsPage } from './pages/vendor/VendorRatingsPage';
import { VendorStorefrontPage } from './pages/vendor/VendorStorefrontPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminVendorsPage } from './pages/admin/AdminVendorsPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminListingsPage } from './pages/admin/AdminListingsPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminDatabasePage } from './pages/admin/AdminDatabasePage';

function roleHome(role: string | undefined): string {
  if (role === 'administrator') return '/admin/reports';
  if (role === 'vendor') return '/vendor';
  return '/catalog';
}

function RequireAuth({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-var(--pckal-header-h))] flex items-center justify-center text-sm text-[var(--pckal-text-muted)]">
        Loading session…
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && user && !roles.includes(user.activeRole)) {
    return <Navigate to={roleHome(user.activeRole)} replace />;
  }
  return <>{children}</>;
}

/** Shared layout wrapper mounting WorkspaceTabs once per Vendor or Admin workspace. */
function WorkspaceLayout({ workspace, roles }: { workspace: WorkspaceKind; roles: string[] }) {
  return (
    <RequireAuth roles={roles}>
      <WorkspaceTabs workspace={workspace} />
      <Outlet />
    </RequireAuth>
  );
}

/** /vendor/storefront route → renders the signed-in vendor's storefront inside the Vendor workspace. */
function VendorStorefrontWorkspace() {
  const { user } = useAuth();
  if (!user?.vendorId) return <Navigate to="/vendor" replace />;
  return <VendorStorefrontPage />;
}

function RootRedirect() {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome(user?.activeRole)} replace />;
}

function AppShell() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const withWorkspace = hasDualWorkspace(user, isAuthenticated);
  const sessionKey = user ? `${user.id}:${user.activeRole}` : 'anon';
  const prevRoleRef = useRef<string | null>(null);
  const [workspaceAnnouncement, setWorkspaceAnnouncement] = useState('');

  useEffect(() => {
    const currentRole = user?.activeRole ?? null;
    if (prevRoleRef.current && currentRole && prevRoleRef.current !== currentRole) {
      const label =
        currentRole === 'vendor'
          ? 'Switched to Vendor workspace.'
          : currentRole === 'administrator'
            ? 'Switched to Admin console.'
            : 'Switched to Customer workspace.';
      setWorkspaceAnnouncement(label);
    }
    prevRoleRef.current = currentRole;
  }, [user?.activeRole]);

  // Keep --pckal-header-h synchronized with the actual sticky header height.
  useEffect(() => {
    const rootEl = rootRef.current;
    const headerEl = headerRef.current;
    if (!rootEl || !headerEl) return undefined;

    let rafId = 0;
    const syncHeight = () => {
      const h = Math.round(headerEl.getBoundingClientRect().height);
      if (h > 0) {
        rootEl.style.setProperty('--pckal-header-h', `${h}px`);
      }
    };

    const scheduleSync = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncHeight);
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(scheduleSync);
    observer.observe(headerEl);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      rootEl.style.removeProperty('--pckal-header-h');
    };
  }, [withWorkspace]);

  return (
    <div
      ref={rootRef}
      className={`min-h-screen bg-[var(--pckal-canvas)] text-[var(--pckal-text-primary)] pb-16${
        withWorkspace ? ' app-header--with-workspace' : ''
      }`}
    >
      <header ref={headerRef} className="sticky top-0 z-40">
        <AppNavbar />
        <WorkspaceSwitcherBanner />
      </header>

      <div className="sr-only" role="status" aria-live="polite">
        {workspaceAnnouncement}
      </div>

      <main>
        <ErrorBoundary key={sessionKey} resetKey={location.pathname} onGoHome={() => navigate('/')}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Public catalog & storefront */}
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/promotions" element={<PromotionsPage />} />
            <Route path="/vendors/:id" element={<VendorStorefrontPage />} />

            {/* Customer workspace */}
            <Route
              path="/cart"
              element={
                <RequireAuth roles={['customer']}>
                  <CartPage />
                </RequireAuth>
              }
            />
            <Route
              path="/checkout"
              element={
                <RequireAuth roles={['customer']}>
                  <CheckoutPage />
                </RequireAuth>
              }
            />
            <Route
              path="/orders"
              element={
                <RequireAuth roles={['customer']}>
                  <OrdersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/orders/:id"
              element={
                <RequireAuth roles={['customer']}>
                  <OrderDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />

            {/* Vendor workspace */}
            <Route element={<WorkspaceLayout workspace="vendor" roles={['vendor']} />}>
              <Route path="/vendor" element={<VendorDashboardPage />} />
              <Route path="/vendor/listings" element={<VendorListingsPage />} />
              <Route path="/vendor/inventory" element={<VendorInventoryPage />} />
              <Route path="/vendor/fulfillment" element={<VendorFulfillmentPage />} />
              <Route path="/vendor/promotions" element={<VendorPromotionsPage />} />
              <Route path="/vendor/sales" element={<VendorSalesPage />} />
              <Route path="/vendor/ratings" element={<VendorRatingsPage />} />
              <Route path="/vendor/storefront" element={<VendorStorefrontWorkspace />} />
            </Route>

            {/* Admin console */}
            <Route element={<WorkspaceLayout workspace="admin" roles={['administrator']} />}>
              <Route path="/admin" element={<Navigate to="/admin/reports" replace />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/vendors" element={<AdminVendorsPage />} />
              <Route path="/admin/products" element={<AdminProductsPage />} />
              <Route path="/admin/categories" element={<AdminCategoriesPage />} />
              <Route path="/admin/listings" element={<AdminListingsPage />} />
              <Route path="/admin/orders" element={<AdminOrdersPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
              <Route path="/admin/database" element={<AdminDatabasePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>

      <ToastViewport />
      <SqlLogDrawer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
