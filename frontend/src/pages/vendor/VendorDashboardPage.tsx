/*
    File: frontend/src/pages/vendor/VendorDashboardPage.tsx
    Target Object(s): GET /api/vendor/me, GET /api/vendor/sales-summary, GET /api/vendor/orders, GET /api/vendor/inventory
    Description: Vendor dashboard overview — store profile summary card, sales KPIs (completed suborders, units, gross/net sales, discounts), pending fulfillment queue, and low/out-of-stock alerts with links into the workspace tabs.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, formatPHP helpers, theme/tokens.css
*/

import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Boxes, MapPin, Package, Pencil, Phone, Star, Store, Tag, Truck } from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatPHP, titleCase } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import { DbBadge } from '../../components/ui/DbBadge';

function KpiCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
      <div className="text-[11px] text-[var(--pckal-text-muted)]">{label}</div>
      <div className="text-lg font-bold font-mono text-[var(--pckal-text-primary)] mt-1">{value}</div>
      {hint && <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{hint}</div>}
    </div>
  );
}

interface ProfileForm {
  storeName: string;
  description: string;
  address: string;
  phone: string;
}

export function VendorDashboardPage() {
  const { user } = useAuth();
  const profile = useApi(() => vendorApi.getMe(), []);
  const sales = useApi(() => vendorApi.salesSummary(), []);
  const orders = useApi(() => vendorApi.orders(), []);
  const inventory = useApi(() => vendorApi.inventory(), []);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<ProfileForm>({ storeName: '', description: '', address: '', phone: '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const openProfileEdit = () => {
    const p = profile.data;
    if (!p) return;
    setProfileForm({
      storeName: p.storeName,
      description: p.description ?? '',
      address: p.address ?? '',
      phone: p.phone ?? '',
    });
    setProfileError(null);
    setEditingProfile(true);
  };

  const handleProfileSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setProfileError(null);
    setProfileBusy(true);
    try {
      await vendorApi.updateMe({
        storeName: profileForm.storeName.trim(),
        description: profileForm.description.trim() || null,
        address: profileForm.address.trim() || null,
        phone: profileForm.phone.trim() || null,
      });
      showToast('success', 'Store profile updated.');
      setEditingProfile(false);
      profile.refetch();
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'Could not update profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const s = sales.data;
  const pendingOrders = (orders.data ?? []).filter((o) => ['pending', 'processing'].includes(o.status));
  const lowStock = (inventory.data ?? []).filter((i) => i.quantityOnHand <= i.lowStockThreshold);

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Vendor workspace
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="vw_vendor_sales_summary" />
              <DbBadge obj="vw_low_stock_inventory" />
              <DbBadge obj="vw_vendor_ratings" />
            </span>
          </h1>
          <div className="text-sm text-[var(--pckal-text-muted)] mt-1">
            {profile.data ? (
              <>
                <span className="font-medium text-[var(--pckal-text-primary)]">{profile.data.storeName}</span>
                {' · '}<StatusBadge status={profile.data.status} />
              </>
            ) : (
              'Loading store profile…'
            )}
          </div>
        </div>
        <Link
          to={`/vendors/${user?.vendorId ?? profile.data?.id ?? ''}`}
          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
        >
          <Store className="w-3.5 h-3.5" /> View public storefront
        </Link>
      </div>

      {profile.data && (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 mb-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--pckal-text-muted)] mb-1">Store profile</div>
              <div className="text-sm font-medium text-[var(--pckal-text-primary)]">{profile.data.storeName}</div>
              {profile.data.description && (
                <p className="text-xs text-[var(--pckal-text-muted)] mt-1 max-w-2xl line-clamp-2">{profile.data.description}</p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-[var(--pckal-text-muted)]">
                {profile.data.address && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {profile.data.address}</span>}
                {profile.data.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {profile.data.phone}</span>}
              </div>
            </div>
            <button
              onClick={openProfileEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)] flex-none"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit profile
            </button>
          </div>
        </div>
      )}

      {sales.loading ? (
        <SkeletonRows rows={3} cols={4} />
      ) : sales.error ? (
        <ErrorState error={sales.error} onRetry={sales.refetch} />
      ) : s ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <KpiCard label="Completed suborders" value={String(s.completedSuborders)} />
          <KpiCard label="Units sold" value={String(s.totalUnitsSold)} />
          <KpiCard label="Net sales" value={formatPHP(s.netSales)} hint={`Gross ${formatPHP(s.grossSales)}`} />
          <KpiCard
            label="Avg seller rating"
            value={s.avgSellerRating != null ? `${s.avgSellerRating.toFixed(1)} / 5` : '—'}
            hint={`${s.sellerRatingCount} review(s)`}
          />
        </div>
      ) : null}

      {s && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <KpiCard label="Total discounts" value={formatPHP(s.totalDiscounts)} />
          <KpiCard label="Low stock items" value={String(s.lowStockCount)} />
          <KpiCard label="Out of stock" value={String(s.outOfStockCount)} />
          <KpiCard label="Store status" value={titleCase(s.status)} />
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--pckal-text-primary)] inline-flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[var(--pckal-accent-text)]" /> Pending fulfillment ({pendingOrders.length})
            </span>
            <Link to="/vendor/fulfillment" className="text-[11px] text-[var(--pckal-accent-text)] font-medium inline-flex items-center gap-1">
              All orders <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--pckal-border-1)]">
            {orders.loading ? (
              <div className="p-4"><SkeletonRows rows={3} cols={1} /></div>
            ) : pendingOrders.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--pckal-text-muted)]">No suborders awaiting fulfillment.</div>
            ) : (
              pendingOrders.slice(0, 6).map((o) => (
                <div key={o.vendorOrderId} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pckal-text-primary)]">Suborder #{o.vendorOrderId}</div>
                    <div className="text-[11px] text-[var(--pckal-text-muted)] truncate">
                      {o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                    </div>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--pckal-text-primary)] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[var(--pckal-amber-text)]" /> Stock alerts ({lowStock.length})
            </span>
            <Link to="/vendor/inventory" className="text-[11px] text-[var(--pckal-accent-text)] font-medium inline-flex items-center gap-1">
              Inventory <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--pckal-border-1)]">
            {inventory.loading ? (
              <div className="p-4"><SkeletonRows rows={3} cols={1} /></div>
            ) : lowStock.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--pckal-text-muted)]">All listings are above their low-stock threshold.</div>
            ) : (
              lowStock.slice(0, 6).map((i) => (
                <div key={i.vendorProductId} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pckal-text-primary)] truncate">{i.brand} {i.productName}</div>
                    <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">{i.vendorSku}</div>
                  </div>
                  <div className="flex items-center gap-2.5 flex-none">
                    <StatusBadge status={i.quantityOnHand <= 0 ? 'discontinued' : 'pending'} />
                    <span className={`text-xs font-mono font-semibold ${i.quantityOnHand <= 0 ? 'text-[var(--pckal-danger-text)]' : 'text-[var(--pckal-amber-text)]'}`}>
                      {i.quantityOnHand} left
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/vendor/listings', label: 'Listings', icon: Package },
          { to: '/vendor/inventory', label: 'Inventory', icon: Boxes },
          { to: '/vendor/promotions', label: 'Promotions', icon: Tag },
          { to: '/vendor/ratings', label: 'Ratings', icon: Star },
        ].map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 flex items-center gap-3 hover:ring-[#9929EA]/50 transition-all"
          >
            <Icon className="w-5 h-5 text-[var(--pckal-accent-text)]" />
            <span className="text-sm font-medium text-[var(--pckal-text-primary)]">{label}</span>
          </Link>
        ))}
      </div>

      <Modal
        open={editingProfile}
        onClose={() => setEditingProfile(false)}
        title="Edit store profile"
        dirty={profileForm.storeName.length > 0}
        width="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setEditingProfile(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="vendor-profile-form" disabled={profileBusy} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {profileBusy ? 'Saving…' : 'Save profile'}
            </button>
          </>
        }
      >
        <form id="vendor-profile-form" onSubmit={handleProfileSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Store name *</label>
            <input
              required
              value={profileForm.storeName}
              onChange={(e) => setProfileForm({ ...profileForm, storeName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Description</label>
            <textarea
              rows={3}
              value={profileForm.description}
              onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Phone</label>
              <input
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5">Address</label>
              <input
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
              />
            </div>
          </div>
          {profileError && (
            <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{profileError}</div>
          )}
        </form>
      </Modal>
    </div>
  );
}