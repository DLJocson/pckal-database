/*
    File: frontend/src/pages/customer/ComparePage.tsx
    Target Object(s): GET /api/products/compare?ids=...
    Description: CPU/GPU side-by-side comparison table. Spec rows trimmed to the columns that actually exist in CPU_Specifications and GPU_Specifications (no fabricated fields).
    Prerequisites: frontend/src/api/dto-mappers.ts spec-row trimming, /api/products/compare endpoint
*/

import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { catalogApi } from '../../api/api-endpoints';
import { useApi } from '../../hooks/useApi';
import { formatPHP } from '../../api/dto-mappers';
import { ErrorState, SkeletonRows } from '../../components/ui/EmptyState';
import type { ProductDto } from '../../types/api.types';
import { DbBadge } from '../../components/ui/DbBadge';

interface SpecRow {
  label: string;
  value: (p: ProductDto) => string;
}

const CPU_ROWS: SpecRow[] = [
  { label: 'Socket', value: (p) => p.cpu?.socketType ?? '—' },
  { label: 'Cores / Threads', value: (p) => (p.cpu ? `${p.cpu.coreCount} / ${p.cpu.threadCount}` : '—') },
  { label: 'Base clock', value: (p) => (p.cpu ? `${p.cpu.baseClockGhz} GHz` : '—') },
  { label: 'Boost clock', value: (p) => (p.cpu?.boostClockGhz != null ? `${p.cpu.boostClockGhz} GHz` : '—') },
  { label: 'TDP', value: (p) => (p.cpu ? `${p.cpu.tdpWatts} W` : '—') },
];

const GPU_ROWS: SpecRow[] = [
  { label: 'Chipset', value: (p) => p.gpu?.chipset ?? '—' },
  { label: 'VRAM', value: (p) => (p.gpu ? `${p.gpu.vramCapacityGb} GB` : '—') },
  { label: 'Memory type', value: (p) => p.gpu?.memoryType ?? '—' },
  { label: 'Interface', value: (p) => p.gpu?.interface ?? '—' },
  { label: 'TDP', value: (p) => (p.gpu?.tdpWatts != null ? `${p.gpu.tdpWatts} W` : '—') },
];

const COMMON_ROWS: SpecRow[] = [
  { label: 'Brand', value: (p) => p.brand },
  { label: 'Model', value: (p) => p.modelNumber ?? p.name },
  { label: 'Category', value: (p) => p.categoryName },
  { label: 'Best offer', value: (p) => (p.offers[0] ? formatPHP(p.offers[0].effectivePrice) : '—') },
  { label: 'Rating', value: (p) => (p.rating.reviewCount > 0 ? `${p.rating.average?.toFixed(1)} (${p.rating.reviewCount})` : 'No reviews') },
];

export function ComparePage() {
  const [params] = useSearchParams();
  const idsParam = params.get('ids') ?? '';
  const ids = useMemo(
    () => idsParam.split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0).slice(0, 3),
    [idsParam],
  );

  const compare = useApi(() => catalogApi.compare(ids), [idsParam]);
  const products = compare.data ?? [];
  const kind = products[0]?.type;
  const rows: SpecRow[] = useMemo(() => {
    const specRows = kind === 'cpu' ? CPU_ROWS : kind === 'gpu' ? GPU_ROWS : [];
    return [...COMMON_ROWS.slice(0, 3), ...specRows, ...COMMON_ROWS.slice(3)];
  }, [kind]);

  return (
    <div className="pckal-view-enter max-w-6xl mx-auto px-4 lg:px-6 py-6">
      <Link to="/catalog" className="inline-flex items-center gap-1.5 text-sm text-[var(--pckal-text-muted)] hover:text-[var(--pckal-text-primary)] mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to catalog
      </Link>
      <h1 className="text-xl font-bold text-[var(--pckal-text-primary)] tracking-tight mb-1">
        {kind === 'cpu' ? 'CPU' : kind === 'gpu' ? 'GPU' : 'Product'} comparison
        <DbBadge obj="vw_product_catalog" className="ml-2 align-middle" />
      </h1>
      <p className="text-sm text-[var(--pckal-text-muted)] mb-5">Highlighted rows indicate values that differ across the selected products.</p>

      {compare.loading ? (
        <SkeletonRows rows={8} cols={3} />
      ) : compare.error ? (
        <ErrorState error={compare.error} onRetry={compare.refetch} />
      ) : products.length < 2 ? (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] p-10 text-center text-sm text-[var(--pckal-text-muted)]">
          Select at least two products to compare from the catalog.
        </div>
      ) : (
        <div className="bg-[var(--pckal-surface-1)] rounded-lg ring-1 ring-[var(--pckal-border-1)] overflow-x-auto">
          <table className="w-full min-w-[620px] text-xs">
            <thead>
              <tr className="bg-[var(--pckal-surface-2)] text-left">
                <th className="px-3 py-2 font-semibold text-[var(--pckal-text-muted)]">Specification</th>
                {products.map((p) => (
                  <th key={p.id} className="px-3 py-2 font-semibold text-[var(--pckal-text-primary)]">
                    {p.brand} {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const values = products.map(row.value);
                const differs = new Set(values.map(String)).size > 1;
                return (
                  <tr key={row.label} className={`border-t border-[var(--pckal-border-1)] ${differs ? 'bg-[var(--pckal-amber-bg)]/70' : ''}`}>
                    <td className="px-3 py-2.5 font-semibold text-[var(--pckal-text-muted)]">{row.label}</td>
                    {values.map((v, i) => (
                      <td key={i} className={`px-3 py-2.5 ${differs ? 'font-semibold text-[var(--pckal-text-primary)]' : 'text-[var(--pckal-text-muted)]'}`}>
                        {v === '' || v == null ? '—' : String(v)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
