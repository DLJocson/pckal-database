/*
    File: frontend/src/api/dto-mappers.ts
    Target Object(s): Presentation helpers — currency/date formatting, payment-method labels, spec chips
    Description: Pure formatting and label-mapping helpers shared by pages and components. The backend already returns camelCase DTOs, so no field renaming is needed here — only display concerns (PHP currency, dates, enum labels, spec summaries).
    Prerequisites: frontend/src/types/api.types.ts
*/

import type { PaymentMethod, ProductDto, ShipmentDto } from '../types/api.types';

export const formatPHP = (n: number | null | undefined): string =>
  `₱${Number(n ?? 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatPHPShort = (n: number | null | undefined): string =>
  `₱${Number(n ?? 0).toLocaleString('en-PH', { maximumFractionDigits: 0 })}`;

export const formatDate = (d: string | Date | null | undefined): string => {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
};

export const formatDateTime = (d: string | Date | null | undefined): string => {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  simulated_card: 'Credit / Debit Card',
  simulated_ewallet: 'E-Wallet',
  cash_on_delivery: 'Cash on Delivery',
};

export const paymentMethodLabel = (method: string | null | undefined): string => {
  if (!method) return '—';
  return PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method;
};

/** Short spec chip shown on product cards: "AM5 · 16C/32T" or "24GB GDDR6". */
export function specChip(product: Pick<ProductDto, 'type' | 'cpu' | 'gpu' | 'modelNumber'>): string {
  if (product.type === 'cpu' && product.cpu) {
    return `${product.cpu.socketType} · ${product.cpu.coreCount}C/${product.cpu.threadCount}T`;
  }
  if (product.type === 'gpu' && product.gpu) {
    return `${product.gpu.vramCapacityGb}GB ${product.gpu.memoryType}`;
  }
  return product.modelNumber ?? '';
}

export const titleCase = (value: string | null | undefined): string => {
  if (!value) return '—';
  return value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

export interface NormalizedShipment {
  shipmentId: number;
  vendorOrderId: number;
  status: string;
  carrierName: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

/** Normalize snake_case Shipments rows returned by GET/PATCH /vendor/orders/:id/shipments. */
export function normalizeShipment(s: ShipmentDto): NormalizedShipment {
  return {
    shipmentId: s.shipment_id,
    vendorOrderId: s.vendor_order_id,
    status: s.shipment_status,
    carrierName: s.carrier_name,
    trackingNumber: s.tracking_number,
    shippedAt: s.shipped_at,
    deliveredAt: s.delivered_at,
  };
}

/** Build a product display title without repeating the brand prefix. */
export function productDisplayName(brand: string | null | undefined, name: string): string {
  const trimmedBrand = brand?.trim() ?? '';
  const trimmedName = name.trim();
  if (!trimmedBrand) return trimmedName;
  if (trimmedName.toLowerCase().startsWith(trimmedBrand.toLowerCase())) {
    return trimmedName;
  }
  return `${trimmedBrand} ${trimmedName}`;
}
