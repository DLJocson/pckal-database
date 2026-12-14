/*
    File: frontend/src/pages/customer/CatalogPage.tsx
    Target Object(s): GET /api/categories, GET /api/products (filters: category, type cpu/gpu, search, brand)
    Description: Customer catalog page with category sidebar, product type filter, search box, and product card grid fed by live API data.
    Prerequisites: frontend/src/components/domain/ProductCard.tsx, frontend/src/hooks/useApi.ts, /api/products endpoint
*/

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { catalogApi, type ProductQuery } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { ProductCard } from '../../components/domain/ProductCard';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { DbBadge } from '../../components/ui/DbBadge';

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'cpu', label: 'CPUs' },
  { value: 'gpu', label: 'GPUs' },
  { value: 'other', label: 'Other components' },
];

export function CatalogPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [type, setType] = useState('');
  const [brand, setBrand] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [debouncedFilters, setDebouncedFilters] = useState({ brand: '', minPrice: '', maxPrice: '' });
  const [inStock, setInStock] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedFilters({ brand: brand.trim(), minPrice, maxPrice });
    }, 300);
    return () => clearTimeout(t);
  }, [brand, minPrice, maxPrice]);

  const categories = useApi(() => catalogApi.categories(), []);
  // Top-level categories become the sidebar groups; children are selectable leaves.
  const roots = useMemo(
    () => (categories.data ?? []).filter((c) => c.parentId === null),
    [categories.data],
  );
  const childrenOf = useMemo(() => {
    const map = new Map<number, typeof categories.data>();
    for (const c of categories.data ?? []) {
      if (c.parentId != null) {
        const list = map.get(c.parentId) ?? [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    return map;
  }, [categories.data]);

  const query: ProductQuery = {
    q: debouncedQ || undefined,
    categoryId: categoryId ?? undefined,
    type: (type || undefined) as ProductQuery['type'],
    brand: debouncedFilters.brand || undefined,
    minPrice: debouncedFilters.minPrice ? Number(debouncedFilters.minPrice) : undefined,
    maxPrice: debouncedFilters.maxPrice ? Number(debouncedFilters.maxPrice) : undefined,
    inStock: inStock ? 'true' : undefined,
    limit: 60,
  };
  const products = useApi(() => catalogApi.products(query), [JSON.stringify(query)]);
  const items = products.data?.items ?? [];
  const selectedType = items.find((p) => p.id === compareIds[0])?.type;

  const canSelectForCompare = (id: number, productType: string) => {
    if (compareIds.includes(id)) return true;
    if (!['cpu', 'gpu'].includes(productType)) return false;
    if (compareIds.length >= 3) return false;
    if (selectedType && selectedType !== productType) return false;
    return true;
  };

  const toggleCompare = (id: number, productType: string) => {
    if (!canSelectForCompare(id, productType)) return;
    setCompareIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  };

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setCategoryId(null);
    setType('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setDebouncedFilters({ brand: '', minPrice: '', maxPrice: '' });
    setInStock(false);
  };

  return (
    <div className="pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Component catalog
          </h1>
          <div className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span>{products.data ? `${products.data.items.length} products` : 'Live inventory across all vendors'}</span>
            <DbBadge obj="vw_product_catalog" />
          </div>
        </div>
        <button
          onClick={() => setMobileFiltersOpen((o) => !o)}
          className="lg:hidden inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)] font-medium"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
        </button>
      </div>

      <div className="relative mb-5">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search CPUs, GPUs, motherboards, RAM, storage, model numbers…"
          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-2)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
        />
      </div>

      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="text-xs text-[var(--pckal-text-muted)]">
          {compareIds.length ? `${compareIds.length} product(s) selected for comparison` : 'Compare up to 3 CPUs or GPUs side by side.'}
        </div>
        <div className="flex items-center gap-2">
          {compareIds.length > 0 && (
            <button
              onClick={() => setCompareIds([])}
              className="px-2.5 py-1.5 rounded-md text-xs text-[var(--pckal-text-muted)] ring-1 ring-[var(--pckal-border-1)] bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)]"
            >
              Clear
            </button>
          )}
          <button
            disabled={compareIds.length < 2}
            onClick={() => navigate(`/compare?ids=${compareIds.join(',')}`)}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Compare selected ({compareIds.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[235px_1fr] gap-6">
        <aside className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block`}>
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-5">
            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Category</div>
              <div className="space-y-1">
                <button
                  onClick={() => setCategoryId(null)}
                  className={`block w-full text-left text-xs px-2.5 py-1.5 rounded ${
                    categoryId === null
                      ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] font-semibold'
                      : 'text-[var(--pckal-text-muted)] hover:bg-[var(--pckal-hover)]'
                  }`}
                >
                  All components
                </button>
                {roots.map((root) => (
                  <div key={root.id}>
                    <button
                      onClick={() => setCategoryId(root.id)}
                      className={`block w-full text-left text-xs px-2.5 py-1.5 rounded font-medium ${
                        categoryId === root.id
                          ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] font-semibold'
                          : 'text-[var(--pckal-text-secondary)] hover:bg-[var(--pckal-hover)]'
                      }`}
                    >
                      {root.name}
                    </button>
                    {(childrenOf.get(root.id) ?? []).map((child) => (
                      <button
                        key={child.id}
                        onClick={() => setCategoryId(child.id)}
                        className={`block w-full text-left text-xs pl-5 pr-2.5 py-1.5 rounded ${
                          categoryId === child.id
                            ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] font-semibold'
                            : 'text-[var(--pckal-text-muted)] hover:bg-[var(--pckal-hover)]'
                        }`}
                      >
                        {child.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Type</div>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none"
              >
                {TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Brand</div>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. AMD, NVIDIA"
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none placeholder:text-[var(--pckal-placeholder)]"
              />
            </div>

            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Price range (₱)</div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none font-mono"
                  placeholder="Min"
                />
                <span className="text-[var(--pckal-text-muted)]">–</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs rounded-md border border-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] outline-none font-mono"
                  placeholder="Max"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[var(--pckal-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
                className="accent-[#9929EA] w-4 h-4"
              />
              In stock only
            </label>

            <button
              onClick={resetFilters}
              className="text-xs text-[var(--pckal-accent-text)] hover:text-[var(--pckal-magenta-text)] font-semibold"
            >
              Reset all filters
            </button>
          </div>
        </aside>

        <div>
          {products.loading ? (
            <SkeletonRows rows={6} cols={4} />
          ) : products.error ? (
            <ErrorState error={products.error} onRetry={products.refetch} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No components match"
              hint="Try widening your filters or clearing the search query."
              action={
                <button
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
              {items.map((product) => {
                const selected = compareIds.includes(product.id);
                const eligible = canSelectForCompare(product.id, product.type);
                const showCompare = product.type === 'cpu' || product.type === 'gpu';
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    footerAction={
                      showCompare ? (
                        <button
                          type="button"
                          disabled={!eligible}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleCompare(product.id, product.type);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[10px] font-semibold ring-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            selected
                              ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                              : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                          }`}
                        >
                          {selected ? 'Selected' : 'Compare'}
                        </button>
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}