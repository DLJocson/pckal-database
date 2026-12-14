/*
    File: frontend/src/pages/admin/AdminProductsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/products(/:id), GET /api/products/:id (spec prefill), GET /api/admin/categories
    Description: Admin product catalog management — table plus create/edit modal with product fields and dynamic CPU_Specifications / GPU_Specifications form sections that appear only for the matching product type; delete confirmation.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.products/categories + catalogApi.product, Modal.tsx
*/

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi, catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { showToast, toastError } from '../../components/ui/Toast';
import { ApiError } from '../../api/api-client';
import type { AdminProductDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

type ProductType = 'cpu' | 'gpu' | 'other';

interface ProductForm {
  name: string;
  brand: string;
  modelNumber: string;
  variant: string;
  description: string;
  categoryId: number | null;
  type: ProductType;
  cpu: {
    socketType: string;
    coreCount: string;
    threadCount: string;
    baseClockGhz: string;
    boostClockGhz: string;
    tdpWatts: string;
  };
  gpu: {
    chipset: string;
    vramCapacityGb: string;
    memoryType: string;
    interface: string;
    tdpWatts: string;
  };
}

const EMPTY_FORM: ProductForm = {
  name: '',
  brand: '',
  modelNumber: '',
  variant: '',
  description: '',
  categoryId: null,
  type: 'other',
  cpu: { socketType: '', coreCount: '', threadCount: '', baseClockGhz: '', boostClockGhz: '', tdpWatts: '' },
  gpu: { chipset: '', vramCapacityGb: '', memoryType: '', interface: '', tdpWatts: '' },
};

const num = (s: string) => (s.trim() === '' ? undefined : Number(s));

export function AdminProductsPage() {
  const products = useApi(() => adminApi.products.list(), []);
  const categories = useApi(() => adminApi.categories.list(), []);
  const [editing, setEditing] = useState<AdminProductDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminProductDto | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState<ProductForm>(EMPTY_FORM);
  const [specsLoading, setSpecsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryOptions = categories.data ?? [];
  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setError(null);
    setCreating(true);
  };

  const openEdit = async (p: AdminProductDto) => {
    setEditing(p);
    setError(null);
    setSpecsLoading(true);
    setCreating(true);
    // Base form from the admin DTO; spec fields are prefilled from the public product endpoint.
    const baseForm: ProductForm = {
      ...EMPTY_FORM,
      name: p.name,
      brand: p.brand,
      modelNumber: p.modelNumber ?? '',
      variant: p.variant ?? '',
      description: p.description ?? '',
      categoryId: p.categoryId,
      type: p.type,
    };
    setForm(baseForm);
    setInitialForm(baseForm);
    try {
      const detail = await catalogApi.product(p.id);
      const hydrated: ProductForm = {
        ...baseForm,
        type: detail.type,
        cpu: detail.cpu
          ? {
              socketType: detail.cpu.socketType,
              coreCount: String(detail.cpu.coreCount),
              threadCount: String(detail.cpu.threadCount),
              baseClockGhz: String(detail.cpu.baseClockGhz),
              boostClockGhz: detail.cpu.boostClockGhz != null ? String(detail.cpu.boostClockGhz) : '',
              tdpWatts: String(detail.cpu.tdpWatts),
            }
          : baseForm.cpu,
        gpu: detail.gpu
          ? {
              chipset: detail.gpu.chipset,
              vramCapacityGb: String(detail.gpu.vramCapacityGb),
              memoryType: detail.gpu.memoryType,
              interface: detail.gpu.interface,
              tdpWatts: detail.gpu.tdpWatts != null ? String(detail.gpu.tdpWatts) : '',
            }
          : baseForm.gpu,
      };
      setForm(hydrated);
      setInitialForm(hydrated);
    } catch {
      // Specs stay blank; admin can still edit base fields.
    } finally {
      setSpecsLoading(false);
    }
  };

  const validateSpecs = (): string | null => {
    if (form.type === 'cpu') {
      const c = form.cpu;
      if (!c.socketType.trim() || !c.coreCount || !c.threadCount || !c.baseClockGhz || !c.tdpWatts) {
        return 'CPU specs require socket, cores, threads, base clock, and TDP.';
      }
    }
    if (form.type === 'gpu') {
      const g = form.gpu;
      if (!g.chipset.trim() || !g.vramCapacityGb || !g.memoryType.trim() || !g.interface.trim()) {
        return 'GPU specs require chipset, VRAM, memory type, and interface.';
      }
    }
    return null;
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    if (form.categoryId == null) {
      setError('Choose a category.');
      return;
    }
    const specError = validateSpecs();
    if (specError) {
      setError(specError);
      return;
    }
    const base = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      modelNumber: form.modelNumber.trim() || null,
      variant: form.variant.trim() || null,
      description: form.description.trim() || null,
      categoryId: form.categoryId,
      type: form.type,
    };
    const payload =
      form.type === 'cpu'
        ? {
            ...base,
            cpu: {
              socketType: form.cpu.socketType.trim(),
              coreCount: Number(form.cpu.coreCount),
              threadCount: Number(form.cpu.threadCount),
              baseClockGhz: Number(form.cpu.baseClockGhz),
              boostClockGhz: num(form.cpu.boostClockGhz) ?? null,
              tdpWatts: Number(form.cpu.tdpWatts),
            },
          }
        : form.type === 'gpu'
          ? {
              ...base,
              gpu: {
                chipset: form.gpu.chipset.trim(),
                vramCapacityGb: Number(form.gpu.vramCapacityGb),
                memoryType: form.gpu.memoryType.trim(),
                interface: form.gpu.interface.trim(),
                tdpWatts: num(form.gpu.tdpWatts) ?? null,
              },
            }
          : base;

    setBusy(true);
    try {
      if (editing) {
        await adminApi.products.update(editing.id, payload);
        showToast('success', 'Product updated.');
      } else {
        await adminApi.products.create(payload);
        showToast('success', 'Product created.');
      }
      setCreating(false);
      products.refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save product.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await adminApi.products.delete(deleting.id);
      showToast('success', 'Product deleted.');
      setDeleting(null);
      products.refetch();
    } catch (err) {
      toastError(err, 'Could not delete product (it may have listings).');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none';
  const labelCls = 'block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5';

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Products
            <span className="inline-flex flex-wrap items-center gap-1.5 ml-2 align-middle">
              <DbBadge obj="Products" />
              <DbBadge obj="CPU_Specifications" />
              <DbBadge obj="GPU_Specifications" />
              <DbBadge obj="Categories" />
            </span>
          </h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1">Catalog items and their CPU/GPU specifications.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]">
          <Plus className="w-4 h-4" /> New product
        </button>
      </div>

      {products.loading ? (
        <SkeletonRows rows={8} cols={5} />
      ) : products.error ? (
        <ErrorState error={products.error} onRetry={products.refetch} />
      ) : (products.data ?? []).length === 0 ? (
        <EmptyState title="No products" />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs">
              <thead>
                <tr className="bg-[var(--pckal-surface-2)] text-left text-[11px] text-[var(--pckal-text-muted)]">
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">Brand / Model</th>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Type</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Listings</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(products.data ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--pckal-text-primary)]">{p.name}</div>
                      <div className="text-[10px] text-[var(--pckal-text-muted)]">#{p.id} · {formatDate(p.createdAt)}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">
                      {p.brand}{p.modelNumber ? ` · ${p.modelNumber}` : ''}
                    </td>
                    <td className="px-4 py-3 text-[var(--pckal-text-muted)]">{p.categoryName}</td>
                    <td className="px-4 py-3 text-[var(--pckal-text-secondary)] capitalize">{p.type}</td>
                    <td className="px-4 py-3 text-center font-mono">{p.listingCount}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]" aria-label="Edit product">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleting(p)} className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]" aria-label="Delete product">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={
          <>
            {editing ? `Edit product #${editing.id}` : 'New product'} <DbBadge obj="Products" />{' '}
            <DbBadge obj="CPU_Specifications" /> <DbBadge obj="GPU_Specifications" />
          </>
        }
        dirty={isDirty}
        width="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="submit" form="product-form" disabled={busy || specsLoading} className="px-4 py-1.5 rounded-md bg-[#9929EA] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Saving…' : specsLoading ? 'Loading specs…' : editing ? 'Save changes' : 'Create product'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Brand *</label>
              <input required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Model number</label>
              <input value={form.modelNumber} onChange={(e) => setForm({ ...form, modelNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label className={labelCls}>Variant</label>
              <input value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} className={inputCls} placeholder="e.g. 16GB kit" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Category *</label>
              <select required value={form.categoryId ?? ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value ? Number(e.target.value) : null })} className={inputCls}>
                <option value="">Select…</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.parentName ? `${c.parentName} › ${c.name}` : c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ProductType })} className={inputCls}>
                <option value="other">Other component</option>
                <option value="cpu">CPU</option>
                <option value="gpu">GPU</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>

          {form.type === 'cpu' && (
            <div className="border border-[var(--pckal-border-1)] rounded-md p-3.5 space-y-3">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">CPU specifications</div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Socket *</label>
                  <input required value={form.cpu.socketType} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, socketType: e.target.value } })} className={inputCls} placeholder="AM5" />
                </div>
                <div>
                  <label className={labelCls}>Cores *</label>
                  <input required type="number" min="1" value={form.cpu.coreCount} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, coreCount: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>Threads *</label>
                  <input required type="number" min="1" value={form.cpu.threadCount} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, threadCount: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>Base clock (GHz) *</label>
                  <input required type="number" min="0" step="0.01" value={form.cpu.baseClockGhz} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, baseClockGhz: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>Boost clock (GHz)</label>
                  <input type="number" min="0" step="0.01" value={form.cpu.boostClockGhz} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, boostClockGhz: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>TDP (W) *</label>
                  <input required type="number" min="1" value={form.cpu.tdpWatts} onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, tdpWatts: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
              </div>
            </div>
          )}

          {form.type === 'gpu' && (
            <div className="border border-[var(--pckal-border-1)] rounded-md p-3.5 space-y-3">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)]">GPU specifications</div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Chipset *</label>
                  <input required value={form.gpu.chipset} onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, chipset: e.target.value } })} className={inputCls} placeholder="RTX 4090" />
                </div>
                <div>
                  <label className={labelCls}>VRAM (GB) *</label>
                  <input required type="number" min="1" value={form.gpu.vramCapacityGb} onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, vramCapacityGb: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className={labelCls}>Memory type *</label>
                  <input required value={form.gpu.memoryType} onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, memoryType: e.target.value } })} className={inputCls} placeholder="GDDR6X" />
                </div>
                <div>
                  <label className={labelCls}>Interface *</label>
                  <input required value={form.gpu.interface} onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, interface: e.target.value } })} className={inputCls} placeholder="PCIe 4.0 x16" />
                </div>
                <div>
                  <label className={labelCls}>TDP (W)</label>
                  <input type="number" min="1" value={form.gpu.tdpWatts} onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, tdpWatts: e.target.value } })} className={`${inputCls} font-mono`} />
                </div>
              </div>
            </div>
          )}

          {error && <div className="text-xs text-[var(--pckal-danger-text)] bg-[var(--pckal-rose-bg)] ring-1 ring-[var(--pckal-rose-ring)] rounded-md px-3 py-2">{error}</div>}
        </form>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={
          <>
            Delete product <DbBadge obj="Products" />
          </>
        }
        width="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setDeleting(null)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <button type="button" onClick={handleDelete} disabled={busy} className="px-4 py-1.5 rounded-md bg-[var(--pckal-danger-text)] text-white text-xs font-medium disabled:opacity-50">
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-sm text-[var(--pckal-text-secondary)]">
          Delete <span className="font-medium">{deleting?.brand} {deleting?.name}</span>? This fails if vendor listings reference the product.
        </p>
      </Modal>
    </div>
  );
}