/*
    File: frontend/src/pages/customer/CatalogPage.tsx
    Target Object(s): GET /api/categories, GET /api/products (filters: category, type cpu/gpu, search, brand, price, inStock)
    Description: Customer catalog page with category sidebar, preset brand filter pills, active filter chips, total result summary, comparison validation + sticky comparison tray, and product card grid fed by live API data.
    Prerequisites: frontend/src/components/domain/ProductCard.tsx, frontend/src/hooks/useApi.ts, /api/products endpoint
*/

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { catalogApi, type ProductQuery } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { productDisplayName } from '../../api/dto-mappers';
import { ProductCard } from '../../components/domain/ProductCard';
import { EmptyState, ErrorState, ProductCardSkeletonGrid } from '../../components/ui/EmptyState';
import { DbBadge } from '../../components/ui/DbBadge';
import { getInputClassName } from '../../components/ui/FormField';

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'cpu', label: 'CPUs' },
  { value: 'gpu', label: 'GPUs' },
  { value: 'other', label: 'Other components' },
];

const BRAND_PILLS = ['AMD', 'Intel', 'NVIDIA', 'ASUS', 'Kingston', 'Samsung', 'Corsair', 'Noctua'] as const;

interface CompareSelectionItem {
  id: number;
  label: string;
  type: 'cpu' | 'gpu';
}

export function CatalogPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type');
  const initialCompareId = Number(searchParams.get('compare'));
  const initialQ = searchParams.get('q') ?? '';
  const initialCategoryRaw = Number(searchParams.get('categoryId'));
  const initialCategoryId = Number.isInteger(initialCategoryRaw) && initialCategoryRaw > 0 ? initialCategoryRaw : null;
  const initialBrand = searchParams.get('brand') ?? '';
  const initialMinPrice = searchParams.get('minPrice') ?? '';
  const initialMaxPrice = searchParams.get('maxPrice') ?? '';
  const initialInStock = searchParams.get('inStock') === 'true';
  const initialSocketType = searchParams.get('socketType') ?? '';
  const initialMinCores = searchParams.get('minCores') ?? '';
  const initialMinVramGb = searchParams.get('minVramGb') ?? '';

  const [q, setQ] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ.trim());
  const [categoryId, setCategoryId] = useState<number | null>(initialCategoryId);
  const [type, setType] = useState(
    initialType === 'cpu' || initialType === 'gpu' || initialType === 'other' ? initialType : '',
  );
  const [brand, setBrand] = useState(initialBrand);
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);
  const [debouncedFilters, setDebouncedFilters] = useState({
    brand: initialBrand.trim(),
    minPrice: initialMinPrice,
    maxPrice: initialMaxPrice,
    socketType: initialSocketType.trim(),
    minCores: initialMinCores,
    minVramGb: initialMinVramGb,
  });
  const [inStock, setInStock] = useState(initialInStock);
  const [socketType, setSocketType] = useState(initialSocketType);
  const [minCores, setMinCores] = useState(initialMinCores);
  const [minVramGb, setMinVramGb] = useState(initialMinVramGb);
  const [compareItems, setCompareItems] = useState<CompareSelectionItem[]>(() =>
    Number.isInteger(initialCompareId) &&
    initialCompareId > 0 &&
    (initialType === 'cpu' || initialType === 'gpu')
      ? [{ id: initialCompareId, label: `Product #${initialCompareId}`, type: initialType }]
      : [],
  );
  const [compareMessage, setCompareMessage] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedFilters({
        brand: brand.trim(),
        minPrice,
        maxPrice,
        socketType: socketType.trim(),
        minCores,
        minVramGb,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [brand, minPrice, maxPrice, socketType, minCores, minVramGb]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set('q', debouncedQ);
    if (categoryId != null) next.set('categoryId', String(categoryId));
    if (type) next.set('type', type);
    if (debouncedFilters.brand) next.set('brand', debouncedFilters.brand);
    if (debouncedFilters.minPrice) next.set('minPrice', debouncedFilters.minPrice);
    if (debouncedFilters.maxPrice) next.set('maxPrice', debouncedFilters.maxPrice);
    if (inStock) next.set('inStock', 'true');
    if (debouncedFilters.socketType) next.set('socketType', debouncedFilters.socketType);
    if (debouncedFilters.minCores) next.set('minCores', debouncedFilters.minCores);
    if (debouncedFilters.minVramGb) next.set('minVramGb', debouncedFilters.minVramGb);
    const compareParam = searchParams.get('compare');
    if (compareParam) next.set('compare', compareParam);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [
    debouncedQ,
    categoryId,
    type,
    debouncedFilters.brand,
    debouncedFilters.minPrice,
    debouncedFilters.maxPrice,
    inStock,
    debouncedFilters.socketType,
    debouncedFilters.minCores,
    debouncedFilters.minVramGb,
    searchParams,
    setSearchParams,
  ]);

  const categories = useApi(() => catalogApi.categories(), []);
  const categoryNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories.data ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories.data]);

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

  const parsedMinPrice = debouncedFilters.minPrice ? Number(debouncedFilters.minPrice) : undefined;
  const parsedMaxPrice = debouncedFilters.maxPrice ? Number(debouncedFilters.maxPrice) : undefined;
  const parsedMinCores = debouncedFilters.minCores ? Number(debouncedFilters.minCores) : undefined;
  const parsedMinVramGb = debouncedFilters.minVramGb ? Number(debouncedFilters.minVramGb) : undefined;

  const query: ProductQuery = {
    q: debouncedQ || undefined,
    categoryId: categoryId ?? undefined,
    type: (type || undefined) as ProductQuery['type'],
    brand: debouncedFilters.brand || undefined,
    minPrice: parsedMinPrice != null && Number.isFinite(parsedMinPrice) && parsedMinPrice >= 0 ? parsedMinPrice : undefined,
    maxPrice: parsedMaxPrice != null && Number.isFinite(parsedMaxPrice) && parsedMaxPrice >= 0 ? parsedMaxPrice : undefined,
    inStock: inStock ? 'true' : undefined,
    socketType: debouncedFilters.socketType || undefined,
    minCores: parsedMinCores != null && Number.isInteger(parsedMinCores) && parsedMinCores > 0 ? parsedMinCores : undefined,
    minVramGb: parsedMinVramGb != null && Number.isInteger(parsedMinVramGb) && parsedMinVramGb > 0 ? parsedMinVramGb : undefined,
    limit: 60,
  };
  const products = useApi(() => catalogApi.products(query), [JSON.stringify(query)]);
  const items = products.data?.items ?? [];
  const totalCount = products.data?.total ?? items.length;

  // Hydrate labels for any compare item initialized from URL query params once loaded.
  useEffect(() => {
    if (!items.length || compareItems.length === 0) return;
    setCompareItems((prev) =>
      prev.map((entry) => {
        const match = items.find((p) => p.id === entry.id);
        if (!match) return entry;
        const label = productDisplayName(match.brand, match.name);
        return entry.label === label ? entry : { ...entry, label };
      }),
    );
  }, [items, compareItems.length]);

  const compareIds = useMemo(() => compareItems.map((c) => c.id), [compareItems]);
  const compareType = compareItems[0]?.type ?? null;

  const getCompareDisabledReason = (id: number, productType: string): string | undefined => {
    if (compareIds.includes(id)) return undefined;
    if (productType !== 'cpu' && productType !== 'gpu') return 'Only CPUs and GPUs can be compared.';
    if (compareItems.length >= 3) return 'Maximum of 3 products selected for comparison.';
    if (compareType && compareType !== productType) {
      return `Cannot mix ${compareType.toUpperCase()} and ${productType.toUpperCase()} in one comparison.`;
    }
    return undefined;
  };

  const toggleCompare = (id: number, label: string, productType: string) => {
    const alreadySelected = compareIds.includes(id);
    if (!alreadySelected) {
      const reason = getCompareDisabledReason(id, productType);
      if (reason) {
        setCompareMessage(reason);
        return;
      }
      if (productType !== 'cpu' && productType !== 'gpu') return;
      const next: CompareSelectionItem[] = [...compareItems, { id, label, type: productType }];
      setCompareItems(next);
      if (next.length >= 3) {
        setCompareMessage('Maximum of 3 products reached. Remove one or click Compare now.');
      } else {
        setCompareMessage(null);
      }
      return;
    }
    const next = compareItems.filter((x) => x.id !== id);
    setCompareItems(next);
    setCompareMessage(null);
  };

  const clearCompare = () => {
    setCompareItems([]);
    setCompareMessage(null);
  };

  const toggleBrandPill = (pill: string) => {
    const next = brand.trim().toLowerCase() === pill.toLowerCase() ? '' : pill;
    setBrand(next);
    setDebouncedFilters((prev) => ({ ...prev, brand: next }));
  };

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setCategoryId(null);
    setType('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setDebouncedFilters({ brand: '', minPrice: '', maxPrice: '', socketType: '', minCores: '', minVramGb: '' });
    setInStock(false);
    setSocketType('');
    setMinCores('');
    setMinVramGb('');
  };

  const activeFilters = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];
    if (q.trim()) {
      chips.push({ key: 'q', label: `Search: "${q.trim()}"`, clear: () => { setQ(''); setDebouncedQ(''); } });
    }
    if (categoryId != null) {
      chips.push({
        key: 'category',
        label: `Category: ${categoryNameById.get(categoryId) ?? `#${categoryId}`}`,
        clear: () => setCategoryId(null),
      });
    }
    if (type) {
      const typeLabel = TYPE_OPTIONS.find((t) => t.value === type)?.label ?? type.toUpperCase();
      chips.push({ key: 'type', label: `Type: ${typeLabel}`, clear: () => setType('') });
    }
    if (brand.trim()) {
      chips.push({
        key: 'brand',
        label: `Brand: ${brand.trim()}`,
        clear: () => { setBrand(''); setDebouncedFilters((p) => ({ ...p, brand: '' })); },
      });
    }
    if (minPrice.trim()) {
      chips.push({
        key: 'minPrice',
        label: `Min: ₱${minPrice.trim()}`,
        clear: () => { setMinPrice(''); setDebouncedFilters((p) => ({ ...p, minPrice: '' })); },
      });
    }
    if (maxPrice.trim()) {
      chips.push({
        key: 'maxPrice',
        label: `Max: ₱${maxPrice.trim()}`,
        clear: () => { setMaxPrice(''); setDebouncedFilters((p) => ({ ...p, maxPrice: '' })); },
      });
    }
    if (inStock) {
      chips.push({ key: 'inStock', label: 'In stock only', clear: () => setInStock(false) });
    }
    if (debouncedFilters.socketType) {
      chips.push({
        key: 'socketType',
        label: `Socket: ${debouncedFilters.socketType}`,
        clear: () => { setSocketType(''); setDebouncedFilters((p) => ({ ...p, socketType: '' })); },
      });
    }
    if (debouncedFilters.minCores) {
      chips.push({
        key: 'minCores',
        label: `Min cores: ${debouncedFilters.minCores}`,
        clear: () => { setMinCores(''); setDebouncedFilters((p) => ({ ...p, minCores: '' })); },
      });
    }
    if (debouncedFilters.minVramGb) {
      chips.push({
        key: 'minVramGb',
        label: `Min VRAM: ${debouncedFilters.minVramGb} GB`,
        clear: () => { setMinVramGb(''); setDebouncedFilters((p) => ({ ...p, minVramGb: '' })); },
      });
    }
    return chips;
  }, [q, categoryId, categoryNameById, type, brand, minPrice, maxPrice, inStock, debouncedFilters]);

  const hasActiveFilters = activeFilters.length > 0;

  return (
    <div
      className={`pckal-view-enter max-w-[1400px] mx-auto px-4 lg:px-6 py-6 ${
        compareItems.length > 0 ? 'pb-28 sm:pb-24' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight">
            Component catalog
          </h1>
          <div className="text-sm text-[var(--pckal-text-muted)] mt-1 flex flex-wrap items-center gap-2">
            <span aria-live="polite">
              {products.data
                ? totalCount > items.length
                  ? `Showing ${items.length} of ${totalCount} products`
                  : `${totalCount} ${totalCount === 1 ? 'product' : 'products'}`
                : 'Live inventory across marketplace vendors'}
            </span>
            <DbBadge obj="vw_product_catalog" />
          </div>
        </div>
        <button
          type="button"
          aria-expanded={mobileFiltersOpen}
          aria-controls="catalog-filter-sidebar"
          onClick={() => setMobileFiltersOpen((o) => !o)}
          className="lg:hidden inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)] font-medium"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Filters{hasActiveFilters ? ` (${activeFilters.length})` : ''}</span>
        </button>
      </div>

      {/* Search + preset brand pills */}
      <div className="space-y-3 mb-5">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pckal-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search catalog products"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search CPUs, GPUs, motherboards, RAM, storage, model numbers…"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-[var(--pckal-surface-1)] border border-[var(--pckal-border-2)] text-[var(--pckal-text-primary)] placeholder:text-[var(--pckal-placeholder)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25 outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Brand quick filters">
          <span className="text-[11px] font-medium text-[var(--pckal-text-muted)] mr-1">Brands:</span>
          {BRAND_PILLS.map((pill) => {
            const active = brand.trim().toLowerCase() === pill.toLowerCase();
            return (
              <button
                key={pill}
                type="button"
                aria-pressed={active}
                onClick={() => toggleBrandPill(pill)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                  active
                    ? 'bg-[#9929EA] text-white ring-[#9929EA]'
                    : 'bg-[var(--pckal-surface-1)] text-[var(--pckal-text-secondary)] ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]'
                }`}
              >
                {pill}
              </button>
            );
          })}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-[var(--pckal-accent-text)] hover:bg-[var(--pckal-purple-soft-bg)]"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>Clear all</span>
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[var(--pckal-text-muted)]">Active:</span>
            {activeFilters.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)] hover:opacity-85"
                title={`Remove ${chip.label}`}
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Comparison status bar */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] px-3.5 py-2.5">
        <div className="text-xs text-[var(--pckal-text-muted)] flex flex-wrap items-center gap-2">
          <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--pckal-accent-text)] shrink-0" aria-hidden="true" />
          <span>
            {compareItems.length > 0
              ? `${compareItems.length}/3 ${compareType?.toUpperCase() ?? ''} selected for side-by-side comparison`
              : 'Compare up to 3 CPUs or GPUs of the same type using the Compare toggle on product cards.'}
          </span>
          {compareMessage && (
            <span role="status" aria-live="polite" className="text-[var(--pckal-amber-text)] font-medium">
              · {compareMessage}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {compareItems.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--pckal-text-muted)] ring-1 ring-[var(--pckal-border-2)] bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            disabled={compareIds.length < 2}
            onClick={() => navigate(`/compare?ids=${compareIds.join(',')}`)}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Compare ({compareIds.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[235px_1fr] gap-6 items-start">
        <aside
          id="catalog-filter-sidebar"
          className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block lg:sticky lg:top-[calc(var(--pckal-header-h)+1rem)]`}
        >
          <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4 space-y-5">
            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Category</div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setCategoryId(null)}
                  className={`block w-full text-left text-xs px-2.5 py-1.5 rounded focus-visible:outline-2 ${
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
                      type="button"
                      onClick={() => setCategoryId(root.id)}
                      className={`block w-full text-left text-xs px-2.5 py-1.5 rounded font-medium focus-visible:outline-2 ${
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
                        type="button"
                        onClick={() => setCategoryId(child.id)}
                        className={`block w-full text-left text-xs pl-5 pr-2.5 py-1.5 rounded focus-visible:outline-2 ${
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
              <label htmlFor="catalog-type-select" className="block text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">
                Type
              </label>
              <select
                id="catalog-type-select"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className={getInputClassName({ className: '!py-1.5 !text-xs' })}
              >
                {TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="catalog-brand-input" className="block text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">
                Brand
              </label>
              <input
                id="catalog-brand-input"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. AMD, NVIDIA"
                className={getInputClassName({ className: '!py-1.5 !text-xs' })}
              />
            </div>

            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Price range (₱)</div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  aria-label="Minimum price"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className={getInputClassName({ mono: true, className: '!py-1.5 !px-2 !text-xs' })}
                  placeholder="Min"
                />
                <span className="text-[var(--pckal-text-muted)]" aria-hidden="true">
                  –
                </span>
                <input
                  type="number"
                  min={0}
                  aria-label="Maximum price"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className={getInputClassName({ mono: true, className: '!py-1.5 !px-2 !text-xs' })}
                  placeholder="Max"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[var(--pckal-text-secondary)] mb-2">Specifications</div>
              <div className="space-y-2.5">
                <div>
                  <label htmlFor="catalog-socket-input" className="block text-[11px] text-[var(--pckal-text-muted)] mb-1">
                    CPU socket
                  </label>
                  <input
                    id="catalog-socket-input"
                    value={socketType}
                    onChange={(e) => setSocketType(e.target.value)}
                    placeholder="e.g. AM5, LGA1700"
                    className={getInputClassName({ className: '!py-1.5 !text-xs' })}
                  />
                </div>
                <div>
                  <label htmlFor="catalog-mincores-input" className="block text-[11px] text-[var(--pckal-text-muted)] mb-1">
                    Min CPU cores
                  </label>
                  <input
                    id="catalog-mincores-input"
                    type="number"
                    min={1}
                    step={1}
                    value={minCores}
                    onChange={(e) => setMinCores(e.target.value)}
                    placeholder="e.g. 8"
                    className={getInputClassName({ mono: true, className: '!py-1.5 !text-xs' })}
                  />
                </div>
                <div>
                  <label htmlFor="catalog-minvram-input" className="block text-[11px] text-[var(--pckal-text-muted)] mb-1">
                    Min GPU VRAM (GB)
                  </label>
                  <input
                    id="catalog-minvram-input"
                    type="number"
                    min={1}
                    step={1}
                    value={minVramGb}
                    onChange={(e) => setMinVramGb(e.target.value)}
                    placeholder="e.g. 12"
                    className={getInputClassName({ mono: true, className: '!py-1.5 !text-xs' })}
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[var(--pckal-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
                className="accent-[#9929EA] w-4 h-4 rounded"
              />
              <span>In stock only</span>
            </label>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="w-full py-1.5 px-3 rounded-md text-xs font-semibold ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-accent-text)] hover:bg-[var(--pckal-purple-soft-bg)] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Clear all filters
            </button>
          </div>
        </aside>

        <div>
          {products.loading ? (
            <ProductCardSkeletonGrid count={8} />
          ) : products.error ? (
            <ErrorState error={products.error} onRetry={products.refetch} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No components match"
              hint="Try widening your filters or clearing the search query."
              action={
                <button
                  type="button"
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
                const disabledReason = getCompareDisabledReason(product.id, product.type);
                const showCompare = product.type === 'cpu' || product.type === 'gpu';
                const label = productDisplayName(product.brand, product.name);
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    compare={
                      showCompare
                        ? {
                            selected,
                            disabled: Boolean(disabledReason),
                            disabledReason,
                            onToggle: () => toggleCompare(product.id, label, product.type),
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky bottom comparison tray */}
      {compareItems.length > 0 && (
        <div
          role="region"
          aria-label="Product comparison tray"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-3xl bg-[var(--pckal-surface-1)]/95 backdrop-blur-md rounded-xl ring-1 ring-[#9929EA]/45 shadow-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {compareItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)] ring-1 ring-[var(--pckal-accent-border)] max-w-[200px]"
                >
                  <span className="truncate">{item.label}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.id, item.label, item.type)}
                    aria-label={`Remove ${item.label} from comparison`}
                    className="hover:text-[var(--pckal-text-primary)] rounded-full p-0.5"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            {compareItems.length < 2 && (
              <div className="text-[11px] text-[var(--pckal-text-muted)] mt-1">
                Select at least 1 more {compareType?.toUpperCase()} to compare.
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--pckal-text-muted)] ring-1 ring-[var(--pckal-border-2)] hover:bg-[var(--pckal-hover)]"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareIds.length < 2}
              onClick={() => navigate(`/compare?ids=${compareIds.join(',')}`)}
              className="px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Compare ({compareIds.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
