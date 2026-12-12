/*
    File: frontend/src/App.tsx
    Target Object(s): Route table for customer, vendor, admin, and auth pages; app shell (header, workspace switcher, toasts)
    Description: Top-level React component. Defines all routes, renders the shared header with login state and dual-role workspace switcher, and mounts the toast system. Contains no simulation chrome (no SQL log, personas, or demo reset).
    Prerequisites: frontend/src/pages/**, frontend/src/components/**, frontend/src/api/client.ts auth state
*/

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './context/AuthContext';
import { AppNavbar } from './components/layout/AppNavbar';
import { SqlLogDrawer } from './components/layout/SqlLogDrawer';
import { WorkspaceSwitcherBanner } from './components/layout/WorkspaceSwitcherBanner';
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
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

function roleHome(role: string | undefined): string {
  if (role === 'administrator') return '/admin/reports';
  if (role === 'vendor') return '/vendor';
  return '/catalog';
}

function RequireAuth({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--pckal-text-muted)]">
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

/** /vendor/storefront convenience route → the signed-in vendor's public storefront. */
function VendorStorefrontRedirect() {
  const { user } = useAuth();
  if (!user?.vendorId) return <Navigate to="/vendor" replace />;
  return <Navigate to={`/vendors/${user.vendorId}`} replace />;
}

function RootRedirect() {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome(user?.activeRole)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[var(--pckal-canvas)] text-[var(--pckal-text-primary)]">
        <AppNavbar />
        <WorkspaceSwitcherBanner />
        <main>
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
            <Route
              path="/vendor"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/listings"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorListingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/inventory"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorInventoryPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/fulfillment"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorFulfillmentPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/promotions"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorPromotionsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/sales"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorSalesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/ratings"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorRatingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/vendor/storefront"
              element={
                <RequireAuth roles={['vendor']}>
                  <VendorStorefrontRedirect />
                </RequireAuth>
              }
            />

            {/* Admin console */}
            <Route path="/admin" element={<Navigate to="/admin/reports" replace />} />
            <Route
              path="/admin/users"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminUsersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/vendors"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminVendorsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/products"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminProductsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/categories"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminCategoriesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/listings"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminListingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <RequireAuth roles={['administrator']}>
                  <AdminReportsPage />
                </RequireAuth>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <ToastViewport />
        <SqlLogDrawer />
      </div>
    </BrowserRouter>
  );
}
