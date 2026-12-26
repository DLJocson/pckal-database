/*
    File: frontend/src/types/api.types.ts
    Target Object(s): API DTO types for every /api domain (catalog, cart, checkout, orders, reviews, vendor, admin, reports)
    Description: Frontend TypeScript contracts mirroring backend/src/types/dto.types.ts and the mapper output. All monetary, quantity, ID, and rating fields are JSON numbers — the API client never receives numeric strings.
    Prerequisites: backend/src/types/dto.types.ts; backend/src/mappers/database-dto.mapper.ts
*/

import type { RoleName } from './auth.types';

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

export interface CartGroupDto {
  vendorId: number;
  vendorName: string;
  items: CartItemDto[];
  subtotal: number;
}

export interface CartDto {
  cartId: number;
  status: string;
  groups: CartGroupDto[];
  itemCount: number;
  grandTotal: number;
}

export type PaymentMethod = 'simulated_card' | 'simulated_ewallet' | 'cash_on_delivery';

export interface CheckoutRequest {
  shippingAddress: string;
  paymentMethod: PaymentMethod;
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

export interface OrderListItemDto {
  id: number;
  status: string;
  orderDate: string;
  completionDate: string | null;
  itemCount: number;
  payment: {
    method: string;
    status: string;
    reference: string | null;
    amount: number;
    paidAt: string | null;
  } | null;
}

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
  reviewable?: boolean;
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

export interface InventoryRowDto {
  vendorProductId: number;
  productId: number;
  productName: string;
  brand: string;
  vendorSku: string;
  listingStatus: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  updatedAt: string | null;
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

export interface ShipmentDto {
  shipment_id: number;
  vendor_order_id: number;
  shipment_status: string;
  carrier_name: string | null;
  tracking_number: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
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
  roles: RoleName[];
  vendorId: number | null;
  createdAt: string;
}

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
