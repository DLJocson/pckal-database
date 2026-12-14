/*
    File: frontend/src/pages/admin/AdminProductsPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/products(/:id), GET /api/products/:id (spec prefill), GET /api/admin/categories
    Description: Admin product catalog management (max-w-[1200px]) — DataTable with search/type filters, race-safe edit hydration, and create/edit modal with DTO-supported CPU_Specifications / GPU_Specifications sections.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.products/categories, DataTable.tsx, Modal.tsx, FormField.tsx
*/

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../api/dto-mappers';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { ActiveFilterBar, type ActiveFilterChip } from '../../components/ui/ActiveFilterBar';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/StatusBadge';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminProductDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import {
  getInputClassName,
  SelectField,
  SubmitButton,
  TextareaField,
  TextInputField,
  useFormSubmit,
} from '../../components/ui/FormField';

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
  const editRequestRef = useRef(0);
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [search, setSearch] = useState('');
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const allProducts = products.data ?? [];
  const categoryOptions = categories.data ?? [];
  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.modelNumber?.toLowerCase().includes(q) ?? false) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [allProducts, typeFilter, search]);

  const openCreate = () => {
    editRequestRef.current += 1;
    setEditing(null);
    setSpecsLoading(false);
    setForm(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const openEdit = async (p: AdminProductDto) => {
    const reqId = ++editRequestRef.current;
    setEditing(p);
    setError(null);
    setFieldErrors({});
    setSpecsLoading(true);
    setCreating(true);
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
      const detail = await adminApi.products.get(p.id);
      if (editRequestRef.current !== reqId) return;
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
      if (editRequestRef.current === reqId) {
        setSpecsLoading(false);
      }
    }
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextFieldErrors: Record<string, string> = {};
    if (!form.name.trim()) nextFieldErrors.name = 'Product name is required.';
    if (!form.brand.trim()) nextFieldErrors.brand = 'Brand is required.';
    if (form.categoryId == null) nextFieldErrors.categoryId = 'Choose a category.';

    if (form.type === 'cpu') {
      const c = form.cpu;
      if (!c.socketType.trim()) nextFieldErrors['cpu.socketType'] = 'Required.';
      if (!c.coreCount) nextFieldErrors['cpu.coreCount'] = 'Required.';
      if (!c.threadCount) nextFieldErrors['cpu.threadCount'] = 'Required.';
      if (!c.baseClockGhz) nextFieldErrors['cpu.baseClockGhz'] = 'Required.';
      if (!c.tdpWatts) nextFieldErrors['cpu.tdpWatts'] = 'Required.';
    }
    if (form.type === 'gpu') {
      const g = form.gpu;
      if (!g.chipset.trim()) nextFieldErrors['gpu.chipset'] = 'Required.';
      if (!g.vramCapacityGb) nextFieldErrors['gpu.vramCapacityGb'] = 'Required.';
      if (!g.memoryType.trim()) nextFieldErrors['gpu.memoryType'] = 'Required.';
      if (!g.interface.trim()) nextFieldErrors['gpu.interface'] = 'Required.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(
        form.type === 'cpu' && Object.keys(nextFieldErrors).some((k) => k.startsWith('cpu.'))
          ? 'CPU specs require socket, cores, threads, base clock, and TDP.'
          : form.type === 'gpu' && Object.keys(nextFieldErrors).some((k) => k.startsWith('gpu.'))
            ? 'GPU specs require chipset, VRAM, memory type, and interface.'
            : Object.values(nextFieldErrors)[0],
      );
      return;
    }

    const base = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      modelNumber: form.modelNumber.trim() || null,
      variant: form.variant.trim() || null,
      description: form.description.trim() || null,
      categoryId: form.categoryId!,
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

    await saveSubmit.run(async () => {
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
        const parsed = extractApiFormErrors(err, 'Could not save product.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await adminApi.products.delete(deleting.id);
        showToast('success', 'Product deleted.');
        setDeleting(null);
        products.refetch();
      } catch (err) {
        toastError(err, 'Could not delete product (it may have listings).');
      }
    });
  };

  const columns = useMemo<DataTableColumn<AdminProductDto>[]>(
    () => [
      {
        key: 'name',
        header: 'Product',
        sortable: true,
        sortValue: (p) => p.name,
        render: (p) => (
          <div>
            <div className="font-medium text-[var(--pckal-text-primary)]">{p.name}</div>
            <div className="text-[10px] font-mono text-[var(--pckal-text-muted)]">
              #{p.id} · {formatDate(p.createdAt)}
            </div>
          </div>
        ),
      },
      {
        key: 'brand',
        header: 'Brand / Model',
        sortable: true,
        sortValue: (p) => p.brand,
        render: (p) => (
          <span className="text-[var(--pckal-text-muted)]">
            {p.brand}
            {p.modelNumber ? <span className="font-mono"> · {p.modelNumber}</span> : ''}
          </span>
        ),
      },
      {
        key: 'categoryName',
        header: 'Category',
        sortable: true,
        sortValue: (p) => p.categoryName,
        render: (p) => <span className="text-[var(--pckal-text-muted)]">{p.categoryName}</span>,
      },
      {
        key: 'type',
        header: 'Type',
        sortable: true,
        sortValue: (p) => p.type,
        render: (p) => (
          <Badge tone={p.type === 'cpu' ? 'indigo' : p.type === 'gpu' ? 'emerald' : 'slate'}>
            {p.type.toUpperCase()}
          </Badge>
        ),
      },
      {
        key: 'listingCount',
        header: 'Listings',
        align: 'center',
        numeric: true,
        sortable: true,
        sortValue: (p) => p.listingCount,
        render: (p) => p.listingCount,
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (p) => (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(p)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-text-muted)]"
              aria-label={`Edit product ${p.brand} ${p.name}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleting(p)}
              className="p-1.5 rounded hover:bg-[var(--pckal-hover)] text-[var(--pckal-danger-text)]"
              aria-label={`Delete product ${p.brand} ${p.name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  const activeFilters: ActiveFilterChip[] = [];
  if (typeFilter !== 'all') {
    activeFilters.push({
      key: 'type',
      label: `Type: ${typeFilter.toUpperCase()}`,
      onClear: () => setTypeFilter('all'),
    });
  }
  if (search.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
  }
  const clearFilters = () => {
    setTypeFilter('all');
    setSearch('');
  };

  return (
    <div className="pckal-view-enter max-w-[1200px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Products</h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Catalog items and their CPU/GPU specifications.</span>
            <DbBadge obj="Products" />
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> New product
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter products by type">
          {(['all', 'cpu', 'gpu', 'other'] as const).map((t) => {
            const active = typeFilter === t;
            const count = t === 'all' ? allProducts.length : allProducts.filter((p) => p.type === t).length;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 rounded-full text-xs font-medium ring-1 uppercase transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, brand, model…"
            className={getInputClassName({ className: '!pl-8 !py-1.5 !text-xs' })}
          />
        </div>
      </div>

      <ActiveFilterBar
        filters={activeFilters}
        onClearAll={clearFilters}
        showingCount={filteredProducts.length}
        totalCount={allProducts.length}
        itemLabel="products"
        className="mb-4"
      />

      {products.error ? (
        <ErrorState error={products.error} onRetry={products.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredProducts}
          loading={products.loading}
          caption="Platform products"
          minWidthClass="min-w-[820px]"
          stickyLastColumn
          pageSize={15}
          rowKey={(p) => p.id}
          mobileCardRender={(p) => (
            <div className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--pckal-text-primary)]">{p.name}</div>
                  <div className="text-[11px] text-[var(--pckal-text-muted)]">
                    {p.brand} · {p.categoryName} · {p.listingCount} listings
                  </div>
                </div>
                <Badge tone={p.type === 'cpu' ? 'indigo' : p.type === 'gpu' ? 'emerald' : 'slate'}>
                  {p.type.toUpperCase()}
                </Badge>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="px-2.5 py-1 rounded bg-[#9929EA] text-white"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(p)}
                  className="px-2.5 py-1 rounded ring-1 ring-[var(--pckal-rose-ring)] text-[var(--pckal-danger-text)]"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
          empty={<EmptyState title="No matching products" />}
        />
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? `Edit product #${editing.id}` : 'New product'}
        dirty={isDirty}
        width="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]"
            >
              Cancel
            </button>
            <SubmitButton
              form="product-form"
              pending={saveSubmit.pending}
              disabled={specsLoading}
              pendingLabel="Saving…"
            >
              {specsLoading ? 'Loading specs…' : editing ? 'Save changes' : 'Create product'}
            </SubmitButton>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="border border-[var(--pckal-border-1)] rounded-lg p-3.5 space-y-3">
            <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] flex items-center gap-2">
              <span>General product details</span>
              <DbBadge obj="Products" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInputField
                label="Name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                error={fieldErrors.name}
              />
              <TextInputField
                label="Brand"
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                error={fieldErrors.brand}
              />
              <TextInputField
                label="Model number"
                mono
                value={form.modelNumber}
                onChange={(e) => setForm({ ...form, modelNumber: e.target.value })}
                error={fieldErrors.modelNumber}
              />
              <TextInputField
                label="Variant"
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
                placeholder="e.g. 16GB kit"
                error={fieldErrors.variant}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SelectField
                label="Category"
                required
                value={form.categoryId ?? ''}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value ? Number(e.target.value) : null })}
                error={fieldErrors.categoryId}
              >
                <option value="">Select…</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentName ? `${c.parentName} › ${c.name}` : c.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Specification subtype"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as ProductType })}
                error={fieldErrors.type}
              >
                <option value="other">Other component</option>
                <option value="cpu">CPU</option>
                <option value="gpu">GPU</option>
              </SelectField>
            </div>
            <TextareaField
              label="Description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              error={fieldErrors.description}
            />
          </div>

          {form.type === 'cpu' && (
            <div className="border border-[var(--pckal-border-1)] rounded-lg p-3.5 space-y-3 bg-[var(--pckal-surface-2)]/50">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] flex items-center gap-2">
                <span>CPU specifications</span>
                <DbBadge obj="CPU_Specifications" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <TextInputField
                  label="Socket"
                  required
                  value={form.cpu.socketType}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, socketType: e.target.value } })}
                  placeholder="AM5"
                  error={fieldErrors['cpu.socketType']}
                />
                <TextInputField
                  label="Cores"
                  required
                  type="number"
                  min="1"
                  mono
                  value={form.cpu.coreCount}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, coreCount: e.target.value } })}
                  error={fieldErrors['cpu.coreCount']}
                />
                <TextInputField
                  label="Threads"
                  required
                  type="number"
                  min="1"
                  mono
                  value={form.cpu.threadCount}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, threadCount: e.target.value } })}
                  error={fieldErrors['cpu.threadCount']}
                />
                <TextInputField
                  label="Base clock (GHz)"
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  mono
                  value={form.cpu.baseClockGhz}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, baseClockGhz: e.target.value } })}
                  error={fieldErrors['cpu.baseClockGhz']}
                />
                <TextInputField
                  label="Boost clock (GHz)"
                  type="number"
                  min="0"
                  step="0.01"
                  mono
                  value={form.cpu.boostClockGhz}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, boostClockGhz: e.target.value } })}
                  error={fieldErrors['cpu.boostClockGhz']}
                />
                <TextInputField
                  label="TDP (W)"
                  required
                  type="number"
                  min="1"
                  mono
                  value={form.cpu.tdpWatts}
                  onChange={(e) => setForm({ ...form, cpu: { ...form.cpu, tdpWatts: e.target.value } })}
                  error={fieldErrors['cpu.tdpWatts']}
                />
              </div>
            </div>
          )}

          {form.type === 'gpu' && (
            <div className="border border-[var(--pckal-border-1)] rounded-lg p-3.5 space-y-3 bg-[var(--pckal-surface-2)]/50">
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] flex items-center gap-2">
                <span>GPU specifications</span>
                <DbBadge obj="GPU_Specifications" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <TextInputField
                  label="Chipset"
                  required
                  value={form.gpu.chipset}
                  onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, chipset: e.target.value } })}
                  placeholder="RTX 4090"
                  error={fieldErrors['gpu.chipset']}
                />
                <TextInputField
                  label="VRAM (GB)"
                  required
                  type="number"
                  min="1"
                  mono
                  value={form.gpu.vramCapacityGb}
                  onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, vramCapacityGb: e.target.value } })}
                  error={fieldErrors['gpu.vramCapacityGb']}
                />
                <TextInputField
                  label="Memory type"
                  required
                  value={form.gpu.memoryType}
                  onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, memoryType: e.target.value } })}
                  placeholder="GDDR6X"
                  error={fieldErrors['gpu.memoryType']}
                />
                <TextInputField
                  label="Interface"
                  required
                  value={form.gpu.interface}
                  onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, interface: e.target.value } })}
                  placeholder="PCIe 4.0 x16"
                  error={fieldErrors['gpu.interface']}
                />
                <TextInputField
                  label="TDP (W)"
                  type="number"
                  min="1"
                  mono
                  value={form.gpu.tdpWatts}
                  onChange={(e) => setForm({ ...form, gpu: { ...form.gpu, tdpWatts: e.target.value } })}
                  error={fieldErrors['gpu.tdpWatts']}
                />
              </div>
            </div>
          )}

          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete product"
        message={
          <>
            Delete <span className="font-medium">{deleting?.brand} {deleting?.name}</span>? This fails if vendor
            listings reference the product.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}
