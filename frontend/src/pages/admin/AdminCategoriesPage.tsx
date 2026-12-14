/*
    File: frontend/src/pages/admin/AdminCategoriesPage.tsx
    Target Object(s): GET/POST/PATCH/DELETE /api/admin/categories
    Description: Admin category management — hierarchical table (parent › child) with product counts; create/edit modal with parent-category select; delete confirmation. Backend enforces cycle prevention.
    Prerequisites: frontend/src/api/api-endpoints.ts adminApi.categories, Modal.tsx
*/

import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { ConfirmModal, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { showToast, toastError } from '../../components/ui/Toast';
import type { AdminCategoryDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';
import { extractApiFormErrors, FormErrorSummary } from '../../components/ui/FieldError';
import { SelectField, SubmitButton, TextInputField, useFormSubmit } from '../../components/ui/FormField';

interface CategoryForm {
  name: string;
  parentId: number | null;
  description: string;
}

const EMPTY: CategoryForm = { name: '', parentId: null, description: '' };

export function AdminCategoriesPage() {
  const categories = useApi(() => adminApi.categories.list(), []);
  const [editing, setEditing] = useState<AdminCategoryDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategoryDto | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY);
  const [initialForm, setInitialForm] = useState<CategoryForm>(EMPTY);
  const saveSubmit = useFormSubmit();
  const deleteSubmit = useFormSubmit();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const parentOptions = useMemo(() => {
    const all = categories.data ?? [];
    // When editing, exclude the category itself and its descendants from parent choices
    // (the backend rejects cycles anyway; this just avoids obvious bad picks).
    const blocked = new Set<number>();
    if (editing) {
      blocked.add(editing.id);
      const byParent = new Map<number | null, AdminCategoryDto[]>();
      for (const c of all) {
        const list = byParent.get(c.parentId) ?? [];
        list.push(c);
        byParent.set(c.parentId, list);
      }
      const stack = [editing.id];
      while (stack.length) {
        const cur = stack.pop()!;
        for (const c of byParent.get(cur) ?? []) {
          if (!blocked.has(c.id)) {
            blocked.add(c.id);
            stack.push(c.id);
          }
        }
      }
    }
    return all.filter((c) => !blocked.has(c.id));
  }, [categories.data, editing]);

  const { roots, childrenMap } = useMemo(() => {
    const all = categories.data ?? [];
    const rootList = all.filter((c) => c.parentId === null);
    const map = new Map<number, AdminCategoryDto[]>();
    for (const c of all) {
      if (c.parentId !== null) {
        const list = map.get(c.parentId) ?? [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    return { roots: rootList, childrenMap: map };
  }, [categories.data]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setInitialForm(EMPTY);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const openEdit = (c: AdminCategoryDto) => {
    setEditing(c);
    const nextForm: CategoryForm = { name: c.name, parentId: c.parentId, description: c.description ?? '' };
    setForm(nextForm);
    setInitialForm(nextForm);
    setError(null);
    setFieldErrors({});
    setCreating(true);
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!form.name.trim()) {
      setFieldErrors({ name: 'Category name is required.' });
      setError('Category name is required.');
      return;
    }
    if (form.parentId === editing?.id) {
      setFieldErrors({ parentId: 'A category cannot be its own parent.' });
      setError('A category cannot be its own parent.');
      return;
    }
    await saveSubmit.run(async () => {
      try {
        const body = {
          name: form.name.trim(),
          parentId: form.parentId,
          description: form.description.trim() || null,
        };
        if (editing) {
          await adminApi.categories.update(editing.id, body);
          showToast('success', 'Category updated.');
        } else {
          await adminApi.categories.create(body);
          showToast('success', 'Category created.');
        }
        setCreating(false);
        categories.refetch();
      } catch (err) {
        const parsed = extractApiFormErrors(err, 'Could not save category.');
        setError(parsed.summary);
        setFieldErrors(parsed.fieldErrors);
      }
    });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSubmit.run(async () => {
      try {
        await adminApi.categories.delete(deleting.id);
        showToast('success', 'Category deleted.');
        setDeleting(null);
        categories.refetch();
      } catch (err) {
        toastError(err, 'Could not delete category (it may have children or products).');
      }
    });
  };

  return (
    <div className="pckal-view-enter max-w-[1000px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">Categories</h1>
          <p className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>Product taxonomy — top-level groups with optional subcategories.</span>
            <DbBadge obj="Categories" />
          </p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]">
          <Plus className="w-4 h-4" /> New category
        </button>
      </div>

      {categories.loading ? (
        <SkeletonRows rows={6} cols={4} />
      ) : categories.error ? (
        <ErrorState error={categories.error} onRetry={categories.refetch} />
      ) : roots.length === 0 ? (
        <EmptyState title="No categories" />
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-hidden divide-y divide-[var(--pckal-border-1)]">
          {roots.map((root) => (
            <div key={root.id}>
              <div className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--pckal-hover)]">
                <div>
                  <span className="text-sm font-semibold text-[var(--pckal-text-primary)]">{root.name}</span>
                  <span className="text-[11px] text-[var(--pckal-text-muted)] ml-2">{root.productCount} product(s)</span>
                  {root.description && <div className="text-[11px] text-[var(--pckal-text-muted)] mt-0.5">{root.description}</div>}
                </div>
                <div className="inline-flex gap-1 flex-none">
                  <button onClick={() => openEdit(root)} className="p-1.5 rounded hover:bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)]" aria-label="Edit category">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setDeleting(root)} className="p-1.5 rounded hover:bg-[var(--pckal-surface-2)] text-[var(--pckal-danger-text)]" aria-label="Delete category">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {(childrenMap.get(root.id) ?? []).map((child) => (
                <div key={child.id} className="px-4 py-2.5 pl-10 flex items-center justify-between gap-3 border-t border-[var(--pckal-border-1)] hover:bg-[var(--pckal-hover)]">
                  <div>
                    <span className="text-xs text-[var(--pckal-text-secondary)]">↳ {child.name}</span>
                    <span className="text-[10px] text-[var(--pckal-text-muted)] ml-2">{child.productCount} product(s)</span>
                    {child.description && <div className="text-[10px] text-[var(--pckal-text-muted)] mt-0.5">{child.description}</div>}
                  </div>
                  <div className="inline-flex gap-1 flex-none">
                    <button onClick={() => openEdit(child)} className="p-1.5 rounded hover:bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)]" aria-label="Edit category">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setDeleting(child)} className="p-1.5 rounded hover:bg-[var(--pckal-surface-2)] text-[var(--pckal-danger-text)]" aria-label="Delete category">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={editing ? `Edit category — ${editing.name}` : 'New category'}
        dirty={isDirty}
        width="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-xs text-[var(--pckal-text-muted)]">Cancel</button>
            <SubmitButton form="category-form" pending={saveSubmit.pending} pendingLabel="Saving…">
              {editing ? 'Save changes' : 'Create category'}
            </SubmitButton>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit} className="space-y-3.5">
          <TextInputField
            label="Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={fieldErrors.name}
          />
          <SelectField
            label="Parent category"
            value={form.parentId ?? ''}
            onChange={(e) => setForm({ ...form, parentId: e.target.value ? Number(e.target.value) : null })}
            error={fieldErrors.parentId}
          >
            <option value="">— Top level —</option>
            {parentOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.parentName ? `${c.parentName} › ${c.name}` : c.name}</option>
            ))}
          </SelectField>
          <TextInputField
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            error={fieldErrors.description}
          />
          <FormErrorSummary error={error} />
        </form>
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete category"
        message={
          <>
            Delete <span className="font-medium">{deleting?.name}</span>? Fails if it has child categories or products.
          </>
        }
        confirmLabel="Delete"
        busy={deleteSubmit.pending}
      />
    </div>
  );
}