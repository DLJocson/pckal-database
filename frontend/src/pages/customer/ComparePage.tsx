/*
    File: frontend/src/pages/customer/ComparePage.tsx
    Target Object(s): GET /api/products/compare?ids=...
    Description: CPU/GPU side-by-side comparison table with product-type-specific headings, linked product headers, responsive mobile stacked cards, and spec rows trimmed to existing CPU_Specifications and GPU_Specifications columns.
    Prerequisites: frontend/src/api/dto-mappers.ts, /api/products/compare endpoint
*/

import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP, productDisplayName } from '../../api/dto-mappers';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import { RatingStars } from '../../components/domain/RatingStars';
import type { ProductDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

interface SpecRow {
  label: string;
  mono?: boolean;
  value: (p: ProductDto) => string;
}

const CPU_ROWS: SpecRow[] = [
  { label: 'Socket', mono: true, value: (p) => p.cpu?.socketType ?? '—' },
  { label: 'Cores / Threads', mono: true, value: (p) => (p.cpu ? `${p.cpu.coreCount} / ${p.cpu.threadCount}` : '—') },
  { label: 'Base clock', mono: true, value: (p) => (p.cpu ? `${p.cpu.baseClockGhz} GHz` : '—') },
  { label: 'Boost clock', mono: true, value: (p) => (p.cpu?.boostClockGhz != null ? `${p.cpu.boostClockGhz} GHz` : '—') },
  { label: 'TDP', mono: true, value: (p) => (p.cpu ? `${p.cpu.tdpWatts} W` : '—') },
];

const GPU_ROWS: SpecRow[] = [
  { label: 'Chipset', mono: true, value: (p) => p.gpu?.chipset ?? '—' },
  { label: 'VRAM', mono: true, value: (p) => (p.gpu ? `${p.gpu.vramCapacityGb} GB` : '—') },
  { label: 'Memory type', mono: true, value: (p) => p.gpu?.memoryType ?? '—' },
  { label: 'Interface', mono: true, value: (p) => p.gpu?.interface ?? '—' },
  { label: 'TDP', mono: true, value: (p) => (p.gpu?.tdpWatts != null ? `${p.gpu.tdpWatts} W` : '—') },
];

function bestInStockOffer(p: ProductDto) {
  const inStock = p.offers.filter((o) => o.quantityOnHand > 0);
  return inStock[0] ?? p.offers[0] ?? null;
}

const COMMON_ROWS_TOP: SpecRow[] = [
  { label: 'Brand', value: (p) => p.brand },
  { label: 'Model', mono: true, value: (p) => p.modelNumber ?? '—' },
  { label: 'Category', value: (p) => p.categoryName },
];

const COMMON_ROWS_BOTTOM: SpecRow[] = [
  {
    label: 'Best offer',
    mono: true,
    value: (p) => {
      const offer = bestInStockOffer(p);
      return offer ? `${formatPHP(offer.effectivePrice)} · ${offer.vendorName}` : 'No offers';
    },
  },
  {
    label: 'Rating',
    value: (p) => (p.rating.reviewCount > 0 ? `${p.rating.average?.toFixed(1)} (${p.rating.reviewCount})` : 'No reviews'),
  },
];

export function ComparePage() {
  const [params] = useSearchParams();
  const idsParam = params.get('ids') ?? '';
  const ids = useMemo(
    () =>
      Array.from(
        new Set(
          idsParam
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isInteger(n) && n > 0),
        ),
      ).slice(0, 3),
    [idsParam],
  );

  const compare = useApi(() => (ids.length >= 2 ? catalogApi.compare(ids) : Promise.resolve([])), [idsParam]);
  const products = compare.data ?? [];
  const distinctTypes = useMemo(() => new Set(products.map((p) => p.type)), [products]);
  const mixedTypes = distinctTypes.size > 1;
  const kind = !mixedTypes ? products[0]?.type : undefined;

  const heading =
    kind === 'cpu'
      ? 'CPU Specification Comparison'
      : kind === 'gpu'
        ? 'GPU Specification Comparison'
        : 'Product Comparison';

  const rows: SpecRow[] = useMemo(() => {
    const specRows = kind === 'cpu' ? CPU_ROWS : kind === 'gpu' ? GPU_ROWS : [];
    return [...COMMON_ROWS_TOP, ...specRows, ...COMMON_ROWS_BOTTOM];
  }, [kind]);

  return (
    <div className="pckal-view-enter max-w-5xl mx-auto px-4 lg:px-6 py-6">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to catalog
      </Link>
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-1">{heading}</h1>
      <p className="text-sm text-[var(--pckal-text-muted)] mb-5 flex flex-wrap items-center gap-2">
        <span>Highlighted rows indicate values that differ across the selected products.</span>
        <DbBadge obj="vw_product_catalog" />
      </p>

      {compare.loading ? (
        <SkeletonRows rows={8} cols={3} />
      ) : compare.error ? (
        <ErrorState error={compare.error} onRetry={compare.refetch} />
      ) : ids.length < 2 || products.length < 2 ? (
        <EmptyState
          title="Select at least two products to compare"
          hint="Use the Compare toggle on CPU or GPU cards in the catalog."
          action={
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#9929EA] text-white text-sm font-medium hover:bg-[#8a1fd4]"
            >
              Browse catalog
            </Link>
          }
        />
      ) : (
        <>
          {mixedTypes && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-lg bg-[var(--pckal-amber-bg)] text-[var(--pckal-amber-text)] ring-1 ring-[var(--pckal-amber-ring)] px-3.5 py-2.5 text-xs"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Selected products have different hardware types. Type-specific CPU/GPU specifications are omitted when comparing across types.
              </span>
            </div>
          )}

          {/* Desktop / tablet table */}
          <div className="hidden md:block bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-x-auto">
            <table className="dashboard-table w-full min-w-[620px] text-xs">
              <caption className="sr-only">{heading}</caption>
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-[var(--pckal-text-muted)] w-44">Specification</th>
                  {products.map((p) => {
                    const display = productDisplayName(p.brand, p.name);
                    return (
                      <th key={p.id} className="px-4 py-3 !text-left font-semibold text-[var(--pckal-text-primary)]">
                        <Link to={`/products/${p.id}`} className="hover:text-[var(--pckal-accent-text)]">
                          {display}
                        </Link>
                        {p.variant && <div className="text-[10px] font-normal text-[var(--pckal-text-muted)]">{p.variant}</div>}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const values = products.map((p) => row.value(p) || '—');
                  const differs = new Set(values).size > 1;
                  return (
                    <tr key={row.label} className={differs ? 'bg-[var(--pckal-amber-bg)]/55' : ''}>
                      <td className="px-4 py-2.5 font-semibold text-[var(--pckal-text-muted)]">{row.label}</td>
                      {products.map((p, i) => (
                        <td
                          key={p.id}
                          className={`px-4 py-2.5 !text-left ${row.mono ? 'font-mono tabular-nums' : ''} ${
                            differs ? 'font-semibold text-[var(--pckal-text-primary)]' : 'text-[var(--pckal-text-secondary)]'
                          }`}
                        >
                          {row.label === 'Rating' && p.rating.reviewCount > 0 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <RatingStars value={p.rating.average ?? 0} size={11} label={`${productDisplayName(p.brand, p.name)} rating`} />
                              <span>{values[i]}</span>
                            </span>
                          ) : (
                            values[i]
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked comparison */}
          <div className="md:hidden space-y-4">
            {products.map((p) => {
              const display = productDisplayName(p.brand, p.name);
              return (
                <div key={p.id} className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-4">
                  <Link to={`/products/${p.id}`} className="text-sm font-semibold text-[var(--pckal-text-primary)] hover:text-[var(--pckal-accent-text)]">
                    {display}
                  </Link>
                  <dl className="mt-3 divide-y divide-[var(--pckal-border-1)] text-xs">
                    {rows.map((row) => (
                      <div key={row.label} className="py-2 flex items-center justify-between gap-3">
                        <dt className="text-[var(--pckal-text-muted)]">{row.label}</dt>
                        <dd className={`text-right text-[var(--pckal-text-primary)] ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                          {row.value(p)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
