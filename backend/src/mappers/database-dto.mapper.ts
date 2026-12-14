/*
    File: backend/src/mappers/database-dto.mapper.ts
    Target Object(s): All pckal_db tables exposed through the API
    Description: Anti-corruption layer mapping DB column names to public DTO field names: seller_sku→vendor_sku, listing_status→status, low_stock_threshold→reorder_threshold, product_name→name, account_status→status, payment_method→method, payment_status→status, transaction_reference→reference, review_text→comment, reviewed_at→created_at. Single place for field-name drift.
    Prerequisites: database/01_schema column names; backend/src/types/dto.types.ts
*/

import type { RowDataPacket } from 'mysql2';
import type {
  AdminCategoryDto,
  AdminListingDto,
  AdminProductDto,
  AdminUserDto,
  AdminVendorDto,
  CartItemDto,
  CategoryDto,
  InventoryTransactionDto,
  OfferDto,
  OrderDto,
  OrderItemDto,
  ProductDto,
  PromotionDto,
  ReviewDto,
  VendorListingDto,
  VendorOrderDto,
  VendorProfileDto,
  VendorPromotionDto,
} from '../types/dto.types';
import type { RoleName } from '../types/auth.types';

const num = (v: unknown): number => Number(v ?? 0);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const dateStr = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  return String(v);
};

export function toDateOnly(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}

// ---------- Users / Auth ----------

export interface UserRow extends RowDataPacket {
  user_id: number;
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone_number: string | null;
  default_shipping_address: string | null;
  account_status: string;
  created_at: Date | string;
}

export function mapAuthUser(row: UserRow, roles: RoleName[], vendorId: number | null, vendorName: string | null) {
  return {
    id: row.user_id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone_number,
    address: row.default_shipping_address,
    status: row.account_status,
    roles,
    activeRole: roles[0] ?? 'customer',
    vendorId,
    vendorName,
  };
}

// ---------- Vendors ----------

export interface VendorRow extends RowDataPacket {
  vendor_id: number;
  user_id: number;
  store_name: string;
  store_description: string | null;
  business_address: string | null;
  contact_number: string | null;
  account_status: string;
  created_at: Date | string;
}

export function mapVendor(row: VendorRow): VendorProfileDto {
  return {
    id: row.vendor_id,
    userId: row.user_id,
    storeName: row.store_name,
    description: row.store_description,
    address: row.business_address,
    phone: row.contact_number,
    status: row.account_status,
    createdAt: dateStr(row.created_at) ?? '',
  };
}

// ---------- Categories ----------

export interface CategoryRow extends RowDataPacket {
  category_id: number;
  category_name: string;
  parent_category_id: number | null;
  parent_category_name?: string | null;
  description: string | null;
}

export function mapCategory(row: CategoryRow): CategoryDto {
  return {
    id: row.category_id,
    name: row.category_name,
    parentId: row.parent_category_id,
    parentName: row.parent_category_name ?? null,
    description: row.description,
  };
}

// ---------- Products / Offers ----------

export interface ProductCatalogRow extends RowDataPacket {
  product_id: number;
  product_name: string;
  brand: string;
  model_number: string | null;
  product_description: string | null;
  category_id: number;
  category_name: string;
  parent_category_name: string | null;
  socket_type: string | null;
  core_count: number | null;
  thread_count: number | null;
  base_clock_ghz: number | null;
  boost_clock_ghz: number | null;
  cpu_tdp_watts: number | null;
  gpu_chipset: string | null;
  vram_capacity_gb: number | null;
  gpu_memory_type: string | null;
  gpu_interface: string | null;
  gpu_tdp_watts: number | null;
  variant?: string | null;
  vendor_product_id: number | null;
  vendor_id: number | null;
  vendor_name: string | null;
  vendor_status: string | null;
  seller_sku: string | null;
  regular_price: number | null;
  listing_status: string | null;
  quantity_on_hand: number | null;
  low_stock_threshold: number | null;
}

export function deriveProductType(row: {
  socket_type?: unknown;
  gpu_chipset?: unknown;
}): 'cpu' | 'gpu' | 'other' {
  if (row.socket_type != null) return 'cpu';
  if (row.gpu_chipset != null) return 'gpu';
  return 'other';
}

export interface OfferRow extends RowDataPacket {
  vendor_product_id: number;
  vendor_id: number;
  vendor_name: string;
  vendor_status?: string;
  product_id: number;
  product_name?: string;
  brand?: string;
  model_number?: string | null;
  seller_sku: string;
  listing_status: string;
  quantity_on_hand: number;
  low_stock_threshold?: number;
  regular_price: number;
  effective_price: number;
  discount_per_unit: number;
  promotion_id: number | null;
  discount_type: 'fixed_amount' | 'percentage' | null;
  discount_value: number | null;
  promo_start_date?: unknown;
  promo_end_date?: unknown;
  avg_seller_rating?: number | null;
  seller_rating_count?: number | null;
}

export function mapOffer(row: OfferRow): OfferDto {
  return {
    vendorProductId: row.vendor_product_id,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    vendorSku: row.seller_sku,
    productId: row.product_id,
    productName: row.product_name ?? '',
    brand: row.brand ?? '',
    modelNumber: row.model_number ?? null,
    status: row.listing_status,
    quantityOnHand: num(row.quantity_on_hand),
    lowStockThreshold: num(row.low_stock_threshold ?? 5),
    regularPrice: num(row.regular_price),
    effectivePrice: num(row.effective_price),
    discountPerUnit: num(row.discount_per_unit),
    hasPromotion: row.promotion_id != null,
    promotion:
      row.promotion_id != null
        ? {
            id: row.promotion_id,
            type: row.discount_type ?? 'fixed_amount',
            value: num(row.discount_value),
            startDate: toDateOnly(row.promo_start_date),
            endDate: toDateOnly(row.promo_end_date),
          }
        : undefined,
    vendorRating:
      row.seller_rating_count !== undefined
        ? {
            average: numOrNull(row.avg_seller_rating),
            count: num(row.seller_rating_count),
          }
        : undefined,
  };
}

export function mapProduct(row: ProductCatalogRow, rating: { average: number | null; reviewCount: number }, offers: OfferDto[]): ProductDto {
  const type = deriveProductType(row);
  return {
    id: row.product_id,
    name: row.product_name,
    brand: row.brand,
    modelNumber: row.model_number,
    variant: row.variant ?? null,
    description: row.product_description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    parentCategoryName: row.parent_category_name,
    type,
    cpu:
      type === 'cpu'
        ? {
            socketType: String(row.socket_type),
            coreCount: num(row.core_count),
            threadCount: num(row.thread_count),
            baseClockGhz: num(row.base_clock_ghz),
            boostClockGhz: numOrNull(row.boost_clock_ghz),
            tdpWatts: num(row.cpu_tdp_watts),
          }
        : undefined,
    gpu:
      type === 'gpu'
        ? {
            chipset: String(row.gpu_chipset),
            vramCapacityGb: num(row.vram_capacity_gb),
            memoryType: String(row.gpu_memory_type),
            interface: String(row.gpu_interface),
            tdpWatts: numOrNull(row.gpu_tdp_watts),
          }
        : undefined,
    rating,
    offers,
  };
}

// ---------- Promotions ----------

export interface PromotionViewRow extends RowDataPacket {
  promotion_id: number;
  vendor_product_id: number;
  vendor_id: number;
  vendor_name: string;
  product_id: number;
  product_name: string;
  brand: string;
  seller_sku: string;
  listing_status: string;
  discount_type: 'fixed_amount' | 'percentage';
  discount_value: number;
  start_date: unknown;
  end_date: unknown;
  regular_price: number;
  promotional_price: number;
  savings_per_unit: number;
}

export function mapPromotion(row: PromotionViewRow): PromotionDto {
  return {
    id: row.promotion_id,
    vendorProductId: row.vendor_product_id,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    productId: row.product_id,
    productName: row.product_name,
    brand: row.brand,
    vendorSku: row.seller_sku,
    status: row.listing_status,
    type: row.discount_type,
    value: num(row.discount_value),
    startDate: toDateOnly(row.start_date),
    endDate: toDateOnly(row.end_date),
    regularPrice: num(row.regular_price),
    promotionalPrice: num(row.promotional_price),
    savingsPerUnit: num(row.savings_per_unit),
  };
}

// ---------- Reviews ----------

export interface ReviewRow extends RowDataPacket {
  review_id: number;
  order_item_id: number;
  product_rating: number;
  seller_rating: number | null;
  review_text: string | null;
  reviewed_at: Date | string;
  product_id?: number;
  product_name?: string;
  vendor_id?: number;
  vendor_name?: string;
  user_name?: string;
}

export function mapReview(row: ReviewRow): ReviewDto {
  return {
    id: row.review_id,
    orderItemId: row.order_item_id,
    productId: row.product_id ?? 0,
    productName: row.product_name ?? '',
    vendorId: row.vendor_id ?? 0,
    vendorName: row.vendor_name ?? '',
    userName: row.user_name ?? '',
    productRating: row.product_rating,
    sellerRating: row.seller_rating,
    comment: row.review_text,
    createdAt: dateStr(row.reviewed_at) ?? '',
  };
}

// ---------- Cart ----------

export interface CartItemRow extends RowDataPacket {
  cart_item_id: number;
  vendor_product_id: number;
  quantity: number;
  product_name: string;
  brand: string;
  vendor_id: number;
  vendor_name: string;
  seller_sku: string;
  listing_status: string;
  quantity_on_hand: number;
  low_stock_threshold?: number;
  regular_price: number;
  effective_price: number;
  discount_per_unit: number;
}

export function mapCartItem(row: CartItemRow): CartItemDto {
  const effective = num(row.effective_price);
  const qty = num(row.quantity);
  return {
    cartItemId: row.cart_item_id,
    vendorProductId: row.vendor_product_id,
    quantity: qty,
    productName: row.product_name,
    brand: row.brand,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    vendorSku: row.seller_sku,
    regularPrice: num(row.regular_price),
    effectivePrice: effective,
    discountPerUnit: num(row.discount_per_unit),
    lineTotal: Math.round(effective * qty * 100) / 100,
    quantityOnHand: num(row.quantity_on_hand),
    listingStatus: row.listing_status,
  };
}

// ---------- Orders ----------

export interface OrderRow extends RowDataPacket {
  order_id: number;
  order_status: string;
  shipping_address: string;
  order_date: Date | string;
  completion_date: Date | string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  transaction_reference?: string | null;
  amount_paid?: number | null;
  paid_at?: Date | string | null;
}

export interface VendorOrderRow extends RowDataPacket {
  vendor_order_id: number;
  order_id: number;
  vendor_id: number;
  vendor_order_status: string;
  vendor_name?: string;
  order_date?: Date | string;
  customer_name?: string;
  payment_status?: string | null;
  payment_method?: string | null;
  shipment_id?: number | null;
  shipment_status?: string | null;
  carrier_name?: string | null;
  tracking_number?: string | null;
  shipped_at?: Date | string | null;
  delivered_at?: Date | string | null;
}

export interface OrderItemRow extends RowDataPacket {
  order_item_id: number;
  vendor_order_id: number;
  vendor_product_id: number;
  quantity: number;
  unit_price_before_discount: number;
  discount_applied_per_unit: number;
  product_name?: string;
  seller_sku?: string;
  review_id?: number | null;
  product_rating?: number | null;
  seller_rating?: number | null;
  review_text?: string | null;
  reviewed_at?: Date | string | null;
}

export function mapOrderItem(row: OrderItemRow): OrderItemDto {
  const unit = num(row.unit_price_before_discount);
  const discount = num(row.discount_applied_per_unit);
  return {
    orderItemId: row.order_item_id,
    vendorProductId: row.vendor_product_id,
    productName: row.product_name ?? '',
    vendorSku: row.seller_sku ?? '',
    quantity: num(row.quantity),
    unitPrice: unit,
    discountPerUnit: discount,
    lineTotal: Math.round((unit - discount) * num(row.quantity) * 100) / 100,
    review:
      row.review_id != null
        ? {
            id: row.review_id,
            orderItemId: row.order_item_id,
            productId: 0,
            productName: row.product_name ?? '',
            vendorId: 0,
            vendorName: '',
            userName: '',
            productRating: num(row.product_rating),
            sellerRating: numOrNull(row.seller_rating),
            comment: row.review_text ?? null,
            createdAt: dateStr(row.reviewed_at) ?? '',
          }
        : null,
  };
}

export function mapVendorOrder(row: VendorOrderRow, items: OrderItemDto[]): VendorOrderDto {
  return {
    vendorOrderId: row.vendor_order_id,
    orderId: row.order_id,
    orderDate: row.order_date != null ? dateStr(row.order_date) ?? undefined : undefined,
    customerName: row.customer_name,
    paymentStatus: row.payment_status !== undefined ? row.payment_status : undefined,
    paymentMethod: row.payment_method !== undefined ? row.payment_method : undefined,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name ?? '',
    status: row.vendor_order_status,
    shipment:
      row.shipment_id != null
        ? {
            shipmentId: row.shipment_id,
            status: row.shipment_status ?? 'pending',
            carrierName: row.carrier_name ?? null,
            trackingNumber: row.tracking_number ?? null,
            shippedAt: dateStr(row.shipped_at),
            deliveredAt: dateStr(row.delivered_at),
          }
        : null,
    items,
  };
}

// ---------- Vendor listings / inventory / promotions ----------

export interface VendorListingRow extends RowDataPacket {
  vendor_product_id: number;
  product_id: number;
  product_name: string;
  brand: string;
  model_number: string | null;
  variant?: string | null;
  category_name?: string;
  seller_sku: string;
  price: number;
  listing_status: string;
  listed_at: Date | string;
  quantity_on_hand?: number | null;
  low_stock_threshold?: number | null;
}

export function mapVendorListing(row: VendorListingRow): VendorListingDto {
  return {
    vendorProductId: row.vendor_product_id,
    productId: row.product_id,
    productName: row.product_name,
    brand: row.brand,
    modelNumber: row.model_number,
    variant: row.variant ?? null,
    categoryName: row.category_name ?? '',
    vendorSku: row.seller_sku,
    price: num(row.price),
    status: row.listing_status,
    listedAt: dateStr(row.listed_at) ?? '',
    quantityOnHand: num(row.quantity_on_hand ?? 0),
    lowStockThreshold: num(row.low_stock_threshold ?? 5),
  };
}

export interface InventoryTxnRow extends RowDataPacket {
  inventory_transaction_id: number;
  vendor_product_id: number;
  transaction_type: string;
  quantity_change: number;
  balance_after?: number | null;
  reason: string | null;
  transaction_date: Date | string;
}

export function mapInventoryTransaction(row: InventoryTxnRow): InventoryTransactionDto {
  return {
    id: row.inventory_transaction_id,
    vendorProductId: row.vendor_product_id,
    transactionType: row.transaction_type,
    quantityChange: num(row.quantity_change),
    balanceAfter: row.balance_after !== undefined && row.balance_after !== null ? num(row.balance_after) : undefined,
    reason: row.reason,
    transactionDate: dateStr(row.transaction_date) ?? '',
  };
}

export interface VendorPromotionRow extends RowDataPacket {
  promotion_id: number;
  vendor_product_id: number;
  product_name?: string;
  discount_type: 'fixed_amount' | 'percentage';
  discount_value: number;
  start_date: unknown;
  end_date: unknown;
  created_at: Date | string;
  promo_state?: 'active' | 'upcoming' | 'expired' | string | null;
}

export function mapVendorPromotion(row: VendorPromotionRow): VendorPromotionDto {
  return {
    id: row.promotion_id,
    vendorProductId: row.vendor_product_id,
    productName: row.product_name ?? '',
    type: row.discount_type,
    value: num(row.discount_value),
    startDate: toDateOnly(row.start_date),
    endDate: toDateOnly(row.end_date),
    createdAt: dateStr(row.created_at) ?? '',
    state: (row.promo_state as VendorPromotionDto['state']) ?? derivePromoState(row.start_date, row.end_date),
  };
}

function derivePromoState(start: unknown, end: unknown): VendorPromotionDto['state'] {
  const today = new Date().toISOString().slice(0, 10);
  const s = toDateOnly(start);
  const e = toDateOnly(end);
  if (today >= s && today <= e) return 'active';
  return today < s ? 'upcoming' : 'expired';
}

// ---------- Admin ----------

export interface AdminUserRow extends RowDataPacket {
  user_id: number;
  username: string;
  email: string;
  full_name: string;
  phone_number: string | null;
  default_shipping_address: string | null;
  account_status: string;
  created_at: Date | string;
  roles?: string | null;
  vendor_id?: number | null;
}

export function mapAdminUser(row: AdminUserRow): AdminUserDto {
  return {
    id: row.user_id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone_number,
    address: row.default_shipping_address,
    status: row.account_status,
    roles: (row.roles ? String(row.roles).split(',') : []) as AdminUserDto['roles'],
    vendorId: row.vendor_id ?? null,
    createdAt: dateStr(row.created_at) ?? '',
  };
}

export interface AdminVendorRow extends RowDataPacket {
  vendor_id: number;
  user_id: number;
  store_name: string;
  store_description: string | null;
  business_address: string | null;
  contact_number: string | null;
  account_status: string;
  created_at: Date | string;
  owner_username?: string;
  owner_email?: string;
  listing_count?: number;
  avg_seller_rating?: number | null;
  seller_rating_count?: number | null;
}

export function mapAdminVendor(row: AdminVendorRow): AdminVendorDto {
  return {
    id: row.vendor_id,
    userId: row.user_id,
    ownerUsername: row.owner_username ?? '',
    ownerEmail: row.owner_email ?? '',
    storeName: row.store_name,
    description: row.store_description,
    address: row.business_address,
    phone: row.contact_number,
    status: row.account_status,
    createdAt: dateStr(row.created_at) ?? '',
    listingCount: num(row.listing_count),
    avgSellerRating: numOrNull(row.avg_seller_rating),
    sellerRatingCount: num(row.seller_rating_count),
  };
}

export interface AdminProductRow extends RowDataPacket {
  product_id: number;
  product_name: string;
  brand: string;
  model_number: string | null;
  variant?: string | null;
  description: string | null;
  category_id: number;
  category_name?: string;
  socket_type?: string | null;
  core_count?: number | null;
  thread_count?: number | null;
  base_clock_ghz?: number | null;
  boost_clock_ghz?: number | null;
  cpu_tdp_watts?: number | null;
  gpu_chipset?: string | null;
  vram_capacity_gb?: number | null;
  gpu_memory_type?: string | null;
  gpu_interface?: string | null;
  gpu_tdp_watts?: number | null;
  created_at: Date | string;
  listing_count?: number;
}

export function mapAdminProduct(row: AdminProductRow): AdminProductDto {
  const type = deriveProductType(row);
  return {
    id: row.product_id,
    name: row.product_name,
    brand: row.brand,
    modelNumber: row.model_number,
    variant: row.variant ?? null,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name ?? '',
    type,
    cpu:
      type === 'cpu' && row.core_count != null
        ? {
            socketType: String(row.socket_type),
            coreCount: num(row.core_count),
            threadCount: num(row.thread_count),
            baseClockGhz: num(row.base_clock_ghz),
            boostClockGhz: numOrNull(row.boost_clock_ghz),
            tdpWatts: num(row.cpu_tdp_watts),
          }
        : undefined,
    gpu:
      type === 'gpu' && row.vram_capacity_gb != null
        ? {
            chipset: String(row.gpu_chipset),
            vramCapacityGb: num(row.vram_capacity_gb),
            memoryType: String(row.gpu_memory_type),
            interface: String(row.gpu_interface),
            tdpWatts: numOrNull(row.gpu_tdp_watts),
          }
        : undefined,
    listingCount: num(row.listing_count),
    createdAt: dateStr(row.created_at) ?? '',
  };
}

export interface AdminCategoryRow extends RowDataPacket {
  category_id: number;
  category_name: string;
  parent_category_id: number | null;
  parent_category_name?: string | null;
  description: string | null;
  product_count?: number;
}

export function mapAdminCategory(row: AdminCategoryRow): AdminCategoryDto {
  return {
    id: row.category_id,
    name: row.category_name,
    parentId: row.parent_category_id,
    parentName: row.parent_category_name ?? null,
    description: row.description,
    productCount: num(row.product_count),
  };
}

export interface AdminListingRow extends RowDataPacket {
  vendor_product_id: number;
  vendor_id: number;
  vendor_name?: string;
  product_id: number;
  product_name: string;
  brand: string;
  seller_sku: string;
  price: number;
  effective_price?: number | null;
  discount_per_unit?: number | null;
  promotion_id?: number | null;
  listing_status: string;
  quantity_on_hand?: number | null;
  low_stock_threshold?: number | null;
}

export function mapAdminListing(row: AdminListingRow): AdminListingDto {
  const regularPrice = num(row.price);
  const effectivePrice =
    row.effective_price !== undefined && row.effective_price !== null
      ? num(row.effective_price)
      : regularPrice;
  const discountPerUnit =
    row.discount_per_unit !== undefined && row.discount_per_unit !== null
      ? num(row.discount_per_unit)
      : 0;
  return {
    vendorProductId: row.vendor_product_id,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name ?? '',
    productId: row.product_id,
    productName: row.product_name,
    brand: row.brand,
    vendorSku: row.seller_sku,
    price: regularPrice,
    effectivePrice,
    discountPerUnit,
    hasPromotion: row.promotion_id != null || discountPerUnit > 0,
    status: row.listing_status,
    quantityOnHand: num(row.quantity_on_hand ?? 0),
    lowStockThreshold: num(row.low_stock_threshold ?? 5),
  };
}

export { strOrNull };
