/*
    File: frontend/src/pages/vendor/VendorDashboardPage.tsx
    Target Object(s): GET /api/vendor/me, GET /api/vendor/sales-summary, GET /api/vendor/orders, GET /api/vendor/inventory
    Description: Vendor dashboard overview (max-w-[1200px]) — store-name heading + status pill hierarchy, gold-accented tabular monetary KPIs, linked pending fulfillment & low-stock queues, and distinct workspace quick links.
    Prerequisites: frontend/src/api/api-endpoints.ts vendorApi, formatPHP helpers, theme/tokens.css
*/

import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Layers,
  MapPin,
  Pencil,
  Phone,
  Star,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { vendorApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { formatPHP, productDisplayName, titleCase } from '../../api/dto-mappers';
import { RatingStars } from '../../components/domain/RatingStars';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, KpiCardSkeletonGrid, SkeletonRows } from '../../components/ui/EmptyState';
import { StatusBadge, StockBadge } from '../../components/ui/StatusBadge';
import { showToast } from '../../components/ui/Toast';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SubmitButton, TextareaField, TextInputField, useFormSubmit } from '../../components/ui/FormField';

function KpiCard({
  label,
  value,
  hint,
  monetary = false,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  monetary?: boolean;
  tone?: 'default' | 'amber' | 'rose';
}) {
  const valueColor = monetary
    ? 'text-[var(--pckal-gold-text)]'
    : tone === 'amber'
      ? 'text-[var(--pckal-amber-text)]'
      : tone === 'rose'
        ? 'text-[var(--pckal-danger-text)]'
        : 'text-[var(--pckal-text-primary)]';

  return (
    <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
      <div className="text-[11px] font-medium text-[var(--pckal-text-muted)]">{label}</div>
      <div className={`text-lg font-bold font-mono tabular-nums mt-1 ${valueColor}`}>{value}</div>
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
  const [initialProfileForm, setInitialProfileForm] = useState<ProfileForm>({
    storeName: '',
    description: '',
    address: '',
    phone: '',
  });
  const profileSubmit = useFormSubmit();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({});

  const openProfileEdit = () => {
    const p = profile.data;
    if (!p) return;
    const next: ProfileForm = {
      storeName: p.storeName,
      description: p.description ?? '',
      address: p.address ?? '',
      phone: p.phone ?? '',
    };
    setProfileForm(next);
    setInitialProfileForm(next);
    setProfileError(null);
    setProfileFieldErrors({});
    setEditingProfile(true);
  };

  const handleProfileSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setProfileError(null);
    setProfileFieldErrors({});
    if (!profileForm.storeName.trim()) {
      setProfileFieldErrors({ storeName: 'Store name is required.' });
      setProfileError('Store name is required.');
      return;
    }
    await profileSubmit.run(async () => {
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
        const parsed = extractApiFormErrors(err, 'Could not update profile.');
        setProfileError(parsed.summary);
        setProfileFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const s = sales.data;
  const vendorId = user?.vendorId ?? profile.data?.id ?? null;
  const pendingOrders = (orders.data ?? []).filter((o) => ['pending', 'processing'].includes(o.status));
  const lowStock = (inventory.data ?? []).filter((i) => i.quantityOnHand <= i.lowStockThreshold);

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      {/* Store-name heading & status pill hierarchy */}
      <div className="flex items-start justify-between mb-5 flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
              {profile.data?.storeName ?? 'Vendor dashboard'}
            </h1>
            {profile.data && <StatusBadge status={profile.data.status} />}
            <DbBadge obj="Vendors" />
          </div>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">
            {profile.data ? 'Store operations, fulfillment queue, and inventory alerts.' : 'Loading store profile…'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {profile.data && (
            <button
              type="button"
              onClick={openProfileEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Edit profile
            </button>
          )}
          {vendorId != null && (
            <Link
              to={`/vendors/${vendorId}`}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]"
            >
              <Store className="w-3.5 h-3.5" aria-hidden="true" /> Public storefront
            </Link>
          )}
        </div>
      </div>

      {profile.error && (
        <div className="mb-5">
          <ErrorState error={profile.error} onRetry={profile.refetch} />
        </div>
      )}

      {profile.data && (profile.data.description || profile.data.address || profile.data.phone) && (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 mb-6">
          {profile.data.description && (
            <p className="text-xs text-[var(--pckal-text-secondary)] max-w-3xl leading-relaxed">
              {profile.data.description}
            </p>
          )}
          {(profile.data.address || profile.data.phone) && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-[11px] text-[var(--pckal-text-muted)]">
              {profile.data.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" /> {profile.data.address}
                </span>
              )}
              {profile.data.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 shrink-0" aria-hidden="true" /> {profile.data.phone}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Sales & Health KPIs */}
      {sales.loading ? (
        <div className="mb-6">
          <KpiCardSkeletonGrid count={4} />
        </div>
      ) : sales.error ? (
        <div className="mb-6">
          <ErrorState error={sales.error} onRetry={sales.refetch} />
        </div>
      ) : s ? (
        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard
              label="Net sales"
              value={formatPHP(s.netSales)}
              hint={`Gross ${formatPHP(s.grossSales)}`}
              monetary
            />
            <KpiCard label="Total discounts" value={formatPHP(s.totalDiscounts)} hint="Promo deductions" monetary />
            <KpiCard
              label="Completed suborders"
              value={String(s.completedSuborders)}
              hint={`${s.totalUnitsSold} units sold`}
            />
            <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
              <div className="text-[11px] font-medium text-[var(--pckal-text-muted)]">Avg seller rating</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-lg font-bold font-mono tabular-nums text-[var(--pckal-text-primary)]">
                  {s.avgSellerRating != null ? `${s.avgSellerRating.toFixed(1)} / 5` : '—'}
                </span>
                {s.avgSellerRating != null && (
                  <RatingStars value={s.avgSellerRating} size={13} label="Average seller rating" />
                )}
              </div>
              <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">
                {s.sellerRatingCount} verified review{s.sellerRatingCount === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard label="Units sold" value={String(s.totalUnitsSold)} />
            <KpiCard
              label="Low stock alerts"
              value={String(s.lowStockCount)}
              tone={s.lowStockCount > 0 ? 'amber' : 'default'}
            />
            <KpiCard
              label="Out of stock"
              value={String(s.outOfStockCount)}
              tone={s.outOfStockCount > 0 ? 'rose' : 'default'}
            />
            <KpiCard label="Store status" value={titleCase(s.status)} />
          </div>
        </div>
      ) : null}

      {/* Operational queues */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--pckal-text-primary)] inline-flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[var(--pckal-accent-text)]" aria-hidden="true" />
              <span>Pending fulfillment ({pendingOrders.length})</span>
              <DbBadge obj="Vendor_Orders" />
            </span>
            <Link
              to="/vendor/fulfillment"
              className="text-[11px] text-[var(--pckal-accent-text)] font-medium inline-flex items-center gap-1 hover:underline"
            >
              Fulfillment <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--pckal-border-1)]">
            {orders.loading ? (
              <div className="p-4">
                <SkeletonRows rows={3} cols={1} />
              </div>
            ) : orders.error ? (
              <div className="p-4">
                <ErrorState error={orders.error} onRetry={orders.refetch} />
              </div>
            ) : pendingOrders.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--pckal-text-muted)]">
                No suborders awaiting fulfillment.
              </div>
            ) : (
              pendingOrders.slice(0, 6).map((o) => {
                const suborderTotal = o.items.reduce((sum, i) => sum + i.lineTotal, 0);
                return (
                  <Link
                    key={o.vendorOrderId}
                    to="/vendor/fulfillment"
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--pckal-hover)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--pckal-text-primary)] flex items-center gap-2">
                        <span className="font-mono">Suborder #{o.vendorOrderId}</span>
                        <span className="text-xs font-mono tabular-nums text-[var(--pckal-gold-text)]">
                          {formatPHP(suborderTotal)}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--pckal-text-muted)] truncate">
                        {o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                      </div>
                    </div>
                    <StatusBadge status={o.status} />
                  </Link>
                );
              })
            )}
          </div>
        </section>

        <section className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--pckal-surface-2)] border-b border-[var(--pckal-border-1)] flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--pckal-text-primary)] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[var(--pckal-amber-text)]" aria-hidden="true" />
              <span>Stock alerts ({lowStock.length})</span>
              <DbBadge obj="vw_low_stock_inventory" />
            </span>
            <Link
              to="/vendor/inventory"
              className="text-[11px] text-[var(--pckal-accent-text)] font-medium inline-flex items-center gap-1 hover:underline"
            >
              Inventory <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--pckal-border-1)]">
            {inventory.loading ? (
              <div className="p-4">
                <SkeletonRows rows={3} cols={1} />
              </div>
            ) : inventory.error ? (
              <div className="p-4">
                <ErrorState error={inventory.error} onRetry={inventory.refetch} />
              </div>
            ) : lowStock.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--pckal-text-muted)]">
                All listings are above their low-stock threshold.
              </div>
            ) : (
              lowStock.slice(0, 6).map((i) => (
                <Link
                  key={i.vendorProductId}
                  to="/vendor/inventory"
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--pckal-hover)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--pckal-text-primary)] truncate">
                      {productDisplayName(i.brand, i.productName)}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--pckal-text-muted)]">
                      {i.vendorSku} · threshold {i.lowStockThreshold}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-none">
                    <StockBadge qty={i.quantityOnHand} threshold={i.lowStockThreshold} />
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Quick links with distinct icons */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/vendor/listings', label: 'Listings', hint: 'Pricing & SKUs', icon: Layers },
          { to: '/vendor/inventory', label: 'Inventory', hint: 'Stock & ledger', icon: Boxes },
          { to: '/vendor/promotions', label: 'Promotions', hint: 'Deals & windows', icon: Tag },
          { to: '/vendor/ratings', label: 'Ratings', hint: 'Customer reviews', icon: Star },
        ].map(({ to, label, hint, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 flex items-center gap-3 hover:ring-[#9929EA]/50 transition-all"
          >
            <div className="w-9 h-9 rounded-lg bg-[var(--pckal-purple-soft-bg)] flex items-center justify-center flex-none">
              <Icon className="w-4 h-4 text-[var(--pckal-accent-text)]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-[var(--pckal-text-primary)]">{label}</div>
              <div className="text-[11px] text-[var(--pckal-text-muted)] truncate">{hint}</div>
            </div>
          </Link>
        ))}
      </div>

      <Modal
        open={editingProfile}
        onClose={() => setEditingProfile(false)}
        title="Edit store profile"
        dirty={JSON.stringify(profileForm) !== JSON.stringify(initialProfileForm)}
        width="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
              Cancel
            </button>
            <SubmitButton form="vendor-profile-form" pending={profileSubmit.pending} pendingLabel="Saving…">
              Save profile
            </SubmitButton>
          </>
        }
      >
        <form id="vendor-profile-form" onSubmit={handleProfileSubmit} className="space-y-3.5">
          <TextInputField
            label="Store name"
            required
            value={profileForm.storeName}
            onChange={(e) => setProfileForm({ ...profileForm, storeName: e.target.value })}
            error={profileFieldErrors.storeName}
          />
          <TextareaField
            label="Description"
            rows={3}
            value={profileForm.description}
            onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
            error={profileFieldErrors.description}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextInputField
              label="Phone"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              error={profileFieldErrors.phone}
            />
            <TextInputField
              label="Address"
              value={profileForm.address}
              onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
              error={profileFieldErrors.address}
            />
          </div>
          <FormErrorSummary error={profileError} />
        </form>
      </Modal>
    </div>
  );
}
