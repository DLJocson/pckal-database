/*
    File: backend/src/types/dto.types.ts
    Target Object(s): API request/response DTOs and Zod schemas for all /api domains
    Description: Public DTO contracts mirroring backend/src/mappers/database-dto.mapper.ts output plus Zod request schemas consumed by validation.middleware.ts: catalog filters, cart/checkout, orders/reviews, vendor CRUD, admin CRUD, and report params.
    Prerequisites: database/01_schema column names; Phase 1 DTO mapping decisions
*/

import { z } from 'zod';

// ---------- Shared ----------

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// ---------- Catalog ----------

export interface CategoryDto {
  id: number;
  name: string;
  parentId: number | null;
  parentName: string | null;
  description: string | null;
}

export interface ProductSpecDto {
  type: 'cpu' | 'gpu' | 'other';
  cpu?: {
    socketType: string;
    coreCount: number;
    threadCount: number;
    baseClockGhz: number;
    boostClockGhz: number | null;
    tdpWatts: number;
  };
  gpu?: {
    chipset: string;
    vramCapacityGb: number;
    memoryType: string;
    interface: string;
    tdpWatts: number | null;
  };
}

export interface ProductDto extends ProductSpecDto {
  id: number;
  name: string;
  brand: string;
  modelNumber: string | null;
  variant: string | null;
  description: string | null;
  categoryId: number;
  categoryName: string;
  parentCategoryName: string | null;
  rating: {
    average: number | null;
    reviewCount: number;
  };
  offers: OfferDto[];
}

export interface OfferDto {
  vendorProductId: number;
  vendorId: number;
  vendorName: string;
  vendorSku: string;
  productId: number;
  productName: string;
  brand: string;
  modelNumber: string | null;
  status: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  regularPrice: number;
  effectivePrice: number;
  discountPerUnit: number;
  hasPromotion: boolean;
  promotion?: {
    id: number;
    type: 'fixed_amount' | 'percentage';
    value: number;
    startDate: string;
    endDate: string;
  };
  vendorRating?: {
    average: number | null;
    count: number;
  };
}

export interface PromotionDto {
  id: number;
  vendorProductId: number;
  vendorId: number;
  vendorName: string;
  productId: number;
  productName: string;
  brand: string;
  vendorSku: string;
  status: string;
  type: 'fixed_amount' | 'percentage';
  value: number;
  startDate: string;
  endDate: string;
  regularPrice: number;
  promotionalPrice: number;
  savingsPerUnit: number;
}

export interface ReviewDto {
  id: number;
  orderItemId: number;
  productId: number;
  productName: string;
  vendorId: number;
  vendorName: string;
  userName: string;
  productRating: number;
  sellerRating: number | null;
  comment: string | null;
  createdAt: string;
}

export interface StorefrontDto {
  vendor: {
    id: number;
    storeName: string;
    description: string | null;
    address: string | null;
    phone: string | null;
    status: string;
  };
  rating: {
    averageSellerRating: number | null;
    sellerRatingCount: number;
  };
  sales: {
    completedSuborders: number;
    unitsSold: number;
    netSales: number;
  };
  listings: OfferDto[];
}

// ---------- Cart / Checkout ----------

export interface CartItemDto {
  cartItemId: number;
  vendorProductId: number;
  quantity: number;
  productName: string;
  brand: string;
  vendorId: number;
  vendorName: string;
  vendorSku: string;
  regularPrice: number;
  effectivePrice: number;
  discountPerUnit: number;
  lineTotal: number;
  quantityOnHand: number;
  listingStatus: string;
}

export interface CartDto {
  cartId: number;
  status: string;
  groups: {
    vendorId: number;
    vendorName: string;
    items: CartItemDto[];
    subtotal: number;
  }[];
  itemCount: number;
  grandTotal: number;
}

export interface CheckoutRequest {
  shippingAddress: string;
  paymentMethod: 'simulated_card' | 'simulated_ewallet' | 'cash_on_delivery';
  transactionReference?: string | null;
}

export interface OrderSummaryDto {
  orderId: number;
  status: string;
  overallStatus: string;
  itemCount: number;
  grandTotal: number;
  vendorCount: number;
}

// ---------- Orders / Reviews ----------

export type OverallStatus =
  | 'pending'
  | 'processing'
  | 'partially_shipped'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface OrderItemDto {
  orderItemId: number;
  vendorProductId: number;
  productName: string;
  vendorSku: string;
  quantity: number;
  unitPrice: number;
  discountPerUnit: number;
  lineTotal: number;
  review: ReviewDto | null;
  reviewable?: boolean; // true when the item is eligible for a verified-buyer review
}

export interface VendorOrderDto {
  vendorOrderId: number;
  orderId?: number;
  orderDate?: string;
  customerName?: string;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  vendorId: number;
  vendorName: string;
  status: string;
  shipment: {
    shipmentId: number;
    status: string;
    carrierName: string | null;
    trackingNumber: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
  } | null;
  items: OrderItemDto[];
}

export interface OrderDto {
  id: number;
  status: string;
  overallStatus: OverallStatus;
  shippingAddress: string;
  orderDate: string;
  completionDate: string | null;
  payment: {
    method: string;
    status: string;
    reference: string | null;
    amount: number;
    paidAt: string | null;
  } | null;
  grandTotal: number;
  vendorOrders: VendorOrderDto[];
}

export interface CreateReviewRequest {
  productRating: number;
  sellerRating?: number | null;
  reviewText?: string | null;
}

export interface UpdateReviewRequest {
  productRating?: number;
  sellerRating?: number | null;
  reviewText?: string | null;
}

// ---------- Vendor ----------

export interface VendorProfileDto {
  id: number;
  userId: number;
  storeName: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
}

export interface VendorListingDto {
  vendorProductId: number;
  productId: number;
  productName: string;
  brand: string;
  modelNumber: string | null;
  variant: string | null;
  categoryName: string;
  vendorSku: string;
  price: number;
  status: string;
  listedAt: string;
  quantityOnHand: number;
  lowStockThreshold: number;
}

export interface InventoryTransactionDto {
  id: number;
  vendorProductId: number;
  transactionType: string;
  quantityChange: number;
  balanceAfter?: number;
  reason: string | null;
  transactionDate: string;
}

export interface VendorPromotionDto {
  id: number;
  vendorProductId: number;
  productName: string;
  type: 'fixed_amount' | 'percentage';
  value: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  state: 'active' | 'upcoming' | 'expired';
}

export interface VendorMonthlySalesDto {
  year: number;
  month: number;
  label: string;
  completedSuborders: number;
  unitsSold: number;
  grossSales: number;
  totalDiscounts: number;
  netSales: number;
}

export interface VendorProductSalesDto {
  productId: number;
  productName: string;
  brand: string;
  unitsSold: number;
  netSales: number;
}

export interface VendorSalesSummaryDto {
  vendorId: number;
  vendorName: string;
  status: string;
  completedSuborders: number;
  totalUnitsSold: number;
  grossSales: number;
  totalDiscounts: number;
  netSales: number;
  avgSellerRating: number | null;
  sellerRatingCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  monthlySales?: VendorMonthlySalesDto[];
  salesByProduct?: VendorProductSalesDto[];
}

// ---------- Admin ----------

export interface AdminUserDto {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  status: string;
  roles: RoleNameLite[];
  vendorId: number | null;
  createdAt: string;
}

type RoleNameLite = 'customer' | 'vendor' | 'administrator';

export interface AdminVendorDto {
  id: number;
  userId: number;
  ownerUsername: string;
  ownerEmail: string;
  storeName: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
  listingCount: number;
  avgSellerRating?: number | null;
  sellerRatingCount?: number;
}

export interface AdminProductDto extends ProductSpecDto {
  id: number;
  name: string;
  brand: string;
  modelNumber: string | null;
  variant: string | null;
  description: string | null;
  categoryId: number;
  categoryName: string;
  listingCount: number;
  createdAt: string;
}

export interface AdminCategoryDto {
  id: number;
  name: string;
  parentId: number | null;
  parentName: string | null;
  description: string | null;
  productCount: number;
}

export interface AdminListingDto {
  vendorProductId: number;
  vendorId: number;
  vendorName: string;
  productId: number;
  productName: string;
  brand: string;
  vendorSku: string;
  price: number;
  effectivePrice?: number;
  discountPerUnit?: number;
  hasPromotion?: boolean;
  status: string;
  quantityOnHand: number;
  lowStockThreshold: number;
}

export interface AdminOrderListItemDto {
  id: number;
  customerName: string;
  customerUsername: string;
  status: string;
  orderDate: string;
  completionDate: string | null;
  itemCount: number;
  vendorCount: number;
  vendors: string | null;
  payment: {
    method: string;
    status: string;
    reference: string | null;
    amount: number;
    paidAt: string | null;
  } | null;
}

export interface AdminOrderDetailDto extends OrderDto {
  customerName: string;
  customerUsername: string;
}

// ---------- Reports ----------

export type ReportName =
  | 'best-selling-products'
  | 'monthly-sales'
  | 'vendor-sales-summary'
  | 'low-stock-inventory'
  | 'product-ratings'
  | 'vendor-ratings'
  | 'multi-vendor-orders'
  | 'never-ordered-customers'
  | 'unreviewed-completed-items'
  | 'discount-impact'
  | 'top-customers';

export interface ReportResult {
  report: ReportName;
  columns: string[];
  rows: Record<string, unknown>[];
}

// ---------- Zod request schemas ----------

export const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

export const switchContextSchema = z.object({
  role: z.enum(['customer', 'vendor', 'administrator']),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(100).optional(),
  email: z.string().email().max(100).optional(),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
});

export const productQuerySchema = z
  .object({
    q: z.string().max(150).optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    type: z.enum(['cpu', 'gpu', 'other']).optional(),
    brand: z.string().max(50).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    inStock: z.enum(['true', 'false']).optional(),
    socketType: z.string().max(30).optional(),
    minCores: z.coerce.number().int().positive().optional(),
    minVramGb: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .refine(
    (d) => d.minPrice === undefined || d.maxPrice === undefined || d.minPrice <= d.maxPrice,
    { message: 'minPrice must be less than or equal to maxPrice', path: ['minPrice'] },
  );

export const compareQuerySchema = z.object({
  ids: z.string().min(1), // comma-separated product ids
});

export const addCartItemSchema = z.object({
  vendorProductId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(32767).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(32767),
});

export const checkoutSchema = z.object({
  shippingAddress: z.string().min(1).max(255),
  paymentMethod: z.enum(['simulated_card', 'simulated_ewallet', 'cash_on_delivery']),
  transactionReference: z.string().max(100).nullable().optional(),
});

export const createReviewSchema = z.object({
  productRating: z.number().int().min(1).max(5),
  sellerRating: z.number().int().min(1).max(5).nullable().optional(),
  reviewText: z.string().max(5000).nullable().optional(),
});

export const updateReviewSchema = z
  .object({
    productRating: z.number().int().min(1).max(5).optional(),
    sellerRating: z.number().int().min(1).max(5).nullable().optional(),
    reviewText: z.string().max(5000).nullable().optional(),
  })
  .refine(
    (d) => d.productRating !== undefined || d.sellerRating !== undefined || d.reviewText !== undefined,
    { message: 'At least one review field must be provided.' },
  );

export const vendorProfileSchema = z.object({
  storeName: z.string().min(1).max(100).optional(),
  description: z.string().max(10000).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
});

export const listingSchema = z.object({
  productId: z.number().int().positive(),
  vendorSku: z.string().min(1).max(50),
  price: z.number().positive().max(99999999.99),
  status: z.enum(['active', 'inactive', 'discontinued']).optional(),
  quantityOnHand: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
});

export const listingPatchSchema = listingSchema.partial();

export const adminListingCreateSchema = listingSchema.extend({
  vendorId: z.number().int().positive(),
});

export const inventoryAdjustSchema = z.object({
  transactionType: z.enum(['restock', 'adjustment', 'return']),
  quantityChange: z.number().int().refine((v) => v !== 0, 'quantityChange must be non-zero'),
  reason: z.string().max(255).optional(),
});

export const vendorOrderStatusSchema = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'completed', 'cancelled']),
  carrierName: z.string().max(50).nullable().optional(),
  trackingNumber: z.string().max(100).nullable().optional(),
});

export const shipmentPatchSchema = z.object({
  carrierName: z.string().max(50).nullable().optional(),
  trackingNumber: z.string().max(100).nullable().optional(),
  status: z.enum(['pending', 'packed', 'shipped', 'delivered', 'returned', 'cancelled']).optional(),
});

const promotionBaseSchema = z.object({
  vendorProductId: z.number().int().positive(),
  type: z.enum(['fixed_amount', 'percentage']),
  value: z.number().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const promotionSchema = promotionBaseSchema
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  })
  .refine((d) => d.type !== 'percentage' || d.value <= 100, {
    message: 'Percentage discount cannot exceed 100%',
    path: ['value'],
  });

export const promotionPatchSchema = promotionBaseSchema
  .partial()
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  })
  .refine((d) => d.type !== 'percentage' || d.value === undefined || d.value <= 100, {
    message: 'Percentage discount cannot exceed 100%',
    path: ['value'],
  });

const cpuSpecSchema = z
  .object({
    socketType: z.string().min(1).max(30),
    coreCount: z.number().int().positive(),
    threadCount: z.number().int().positive(),
    baseClockGhz: z.number().positive(),
    boostClockGhz: z.number().positive().nullable().optional(),
    tdpWatts: z.number().int().min(0),
  })
  .refine((d) => d.threadCount >= d.coreCount, {
    message: 'threadCount must be greater than or equal to coreCount',
    path: ['threadCount'],
  })
  .refine((d) => d.boostClockGhz == null || d.boostClockGhz >= d.baseClockGhz, {
    message: 'boostClockGhz must be greater than or equal to baseClockGhz',
    path: ['boostClockGhz'],
  });

const gpuSpecSchema = z.object({
  chipset: z.string().min(1).max(50),
  vramCapacityGb: z.number().int().positive(),
  memoryType: z.string().min(1).max(20),
  interface: z.string().min(1).max(30),
  tdpWatts: z.number().int().min(0).nullable().optional(),
});

const productBaseSchema = z.object({
  name: z.string().min(1).max(150),
  brand: z.string().min(1).max(50),
  modelNumber: z.string().max(50).nullable().optional(),
  variant: z.string().max(100).nullable().optional(),
  description: z.string().max(10000).nullable().optional(),
  categoryId: z.number().int().positive(),
  type: z.enum(['cpu', 'gpu', 'other']).default('other'),
  cpu: cpuSpecSchema.optional(),
  gpu: gpuSpecSchema.optional(),
});

export const productSchema = productBaseSchema;

export const productPatchSchema = productBaseSchema.partial().extend({
  type: z.enum(['cpu', 'gpu', 'other']).optional(),
});

export const categorySchema = z.object({
  name: z.string().min(1).max(50),
  parentId: z.number().int().positive().nullable().optional(),
  description: z.string().max(255).nullable().optional(),
});

export const categoryPatchSchema = categorySchema.partial();

export const adminUserSchema = z.object({
  username: z.string().min(1).max(50),
  email: z.string().email().max(100),
  password: z.string().min(8).max(100),
  fullName: z.string().min(1).max(100),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
  status: z.enum(['active', 'suspended', 'deactivated']).optional(),
  roles: z.array(z.enum(['customer', 'vendor', 'administrator'])).min(1),
});

export const adminUserPatchSchema = adminUserSchema.partial().omit({ username: true });

export const adminVendorSchema = z.object({
  userId: z.number().int().positive(),
  storeName: z.string().min(1).max(100),
  description: z.string().max(10000).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  status: z.enum(['active', 'suspended', 'deactivated']).optional(),
});

export const adminVendorPatchSchema = adminVendorSchema.partial().omit({ userId: true });

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
export const vpParamSchema = z.object({ vendorProductId: z.coerce.number().int().positive() });
export const orderItemParamSchema = z.object({ orderItemId: z.coerce.number().int().positive() });
export const vendorOrderParamSchema = z.object({ vendorOrderId: z.coerce.number().int().positive() });
export const reportParamSchema = z.object({
  // Validated against ReportName inside reports.service so unknown names yield 404.
  reportName: z.string().min(1).max(100),
});
export const csvQuerySchema = z.object({
  format: z.literal('csv').optional(),
});
