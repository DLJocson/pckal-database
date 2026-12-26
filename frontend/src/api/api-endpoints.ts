/*
    File: frontend/src/api/api-endpoints.ts
    Target Object(s): Typed endpoint functions for every backend /api route
    Description: Single module exporting one function per backend endpoint, grouped by domain (auth, users, catalog, cart, checkout, orders, reviews, vendor, admin, reports). Pages call these instead of raw fetch so the contract lives in one place.
    Prerequisites: frontend/src/api/api-client.ts; backend/src/routes/*.routes.ts
*/

import { api, downloadCsv } from './api-client';
import type {
  AdminCategoryDto,
  AdminListingDto,
  AdminOrderDetailDto,
  AdminOrderListItemDto,
  AdminProductDto,
  AdminUserDto,
  AdminVendorDto,
  CartDto,
  CategoryDto,
  CheckoutRequest,
  CreateReviewRequest,
  InventoryRowDto,
  InventoryTransactionDto,
  OfferDto,
  OrderDto,
  OrderListItemDto,
  OrderSummaryDto,
  ProductDto,
  PromotionDto,
  ReportName,
  ReportResult,
  ReviewDto,
  UpdateReviewRequest,
  ShipmentDto,
  StorefrontDto,
  VendorListingDto,
  VendorOrderDto,
  VendorProfileDto,
  VendorPromotionDto,
  VendorSalesSummaryDto,
} from '../types/api.types';
import type { AuthMeResponse, LoginResponse, RoleName, SwitchContextResponse } from '../types/auth.types';

// ---------- Auth & profile ----------

export const authApi = {
  login: (identifier: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { identifier, password }, false),
  me: () => api.get<AuthMeResponse>('/auth/me'),
  switchContext: (role: RoleName) =>
    api.post<SwitchContextResponse>('/auth/switch-context', { role }),
};

export const usersApi = {
  getMe: () => api.get<AuthMeResponse>('/users/me'),
  updateMe: (body: {
    fullName?: string;
    email?: string;
    phone?: string | null;
    address?: string | null;
    currentPassword?: string;
    newPassword?: string;
  }) => api.patch<AuthMeResponse>('/users/me', body),
};

// ---------- Catalog (public) ----------

export interface ProductQuery {
  q?: string;
  categoryId?: number;
  type?: 'cpu' | 'gpu' | 'other';
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: 'true' | 'false';
  socketType?: string;
  minCores?: number;
  minVramGb?: number;
  limit?: number;
  offset?: number;
}

export const catalogApi = {
  categories: () => api.get<CategoryDto[]>('/categories', undefined, false),
  products: (query: ProductQuery = {}) =>
    api.get<{ items: ProductDto[]; total: number }>('/products', { ...query }, false),
  compare: (ids: number[]) =>
    api.get<ProductDto[]>('/products/compare', { ids: ids.join(',') }, false),
  product: (id: number) => api.get<ProductDto>(`/products/${id}`, undefined, false),
  productOffers: (id: number) => api.get<OfferDto[]>(`/products/${id}/offers`, undefined, false),
  productReviews: (id: number) => api.get<ReviewDto[]>(`/products/${id}/reviews`, undefined, false),
  promotions: () => api.get<PromotionDto[]>('/promotions', undefined, false),
  storefront: (vendorId: number) => api.get<StorefrontDto>(`/vendors/${vendorId}/storefront`, undefined, false),
  vendorReviews: (vendorId: number) => api.get<ReviewDto[]>(`/vendors/${vendorId}/reviews`, undefined, false),
};

// ---------- Cart & checkout ----------

export const cartApi = {
  get: () => api.get<CartDto>('/cart'),
  addItem: (vendorProductId: number, quantity = 1) =>
    api.post<CartDto>('/cart/items', { vendorProductId, quantity }),
  updateItem: (cartItemId: number, quantity: number) =>
    api.patch<CartDto>(`/cart/items/${cartItemId}`, { quantity }),
  removeItem: (cartItemId: number) => api.delete<CartDto>(`/cart/items/${cartItemId}`),
};

export const checkoutApi = {
  checkout: (body: CheckoutRequest) => api.post<OrderSummaryDto>('/checkout', body),
};

// ---------- Orders & reviews ----------

export const ordersApi = {
  list: () => api.get<OrderListItemDto[]>('/orders'),
  get: (id: number) => api.get<OrderDto>(`/orders/${id}`),
};

export const reviewsApi = {
  create: (orderItemId: number, body: CreateReviewRequest) =>
    api.post<ReviewDto>(`/order-items/${orderItemId}/reviews`, body),
  update: (reviewId: number, body: UpdateReviewRequest) =>
    api.patch<ReviewDto>(`/reviews/${reviewId}`, body),
};

// ---------- Vendor ----------

export const vendorApi = {
  getMe: () => api.get<VendorProfileDto>('/vendor/me'),
  updateMe: (body: {
    storeName?: string;
    description?: string | null;
    address?: string | null;
    phone?: string | null;
  }) => api.patch<VendorProfileDto>('/vendor/me', body),

  listListings: () => api.get<VendorListingDto[]>('/vendor/listings'),
  createListing: (body: {
    productId: number;
    vendorSku: string;
    price: number;
    status?: 'active' | 'inactive' | 'discontinued';
    quantityOnHand?: number;
    lowStockThreshold?: number;
  }) => api.post<VendorListingDto>('/vendor/listings', body),
  updateListing: (
    id: number,
    body: Partial<{
      productId: number;
      vendorSku: string;
      price: number;
      status: 'active' | 'inactive' | 'discontinued';
      quantityOnHand: number;
      lowStockThreshold: number;
    }>,
  ) => api.patch<VendorListingDto>(`/vendor/listings/${id}`, body),
  deleteListing: (id: number) => api.delete<void>(`/vendor/listings/${id}`),

  inventory: () => api.get<InventoryRowDto[]>('/vendor/inventory'),
  inventoryTransactions: (vendorProductId: number) =>
    api.get<InventoryTransactionDto[]>(`/vendor/inventory/${vendorProductId}/transactions`),
  adjustInventory: (
    vendorProductId: number,
    body: { transactionType: 'restock' | 'adjustment' | 'return'; quantityChange: number; reason?: string },
  ) => api.post<InventoryRowDto | null>(`/vendor/inventory/${vendorProductId}/adjust`, body),

  orders: () => api.get<VendorOrderDto[]>('/vendor/orders'),
  updateOrderStatus: (
    vendorOrderId: number,
    body: {
      status: 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled';
      carrierName?: string | null;
      trackingNumber?: string | null;
    },
  ) => api.post<void>(`/vendor/orders/${vendorOrderId}/status`, body),
  shipments: (vendorOrderId: number) =>
    api.get<ShipmentDto[]>(`/vendor/orders/${vendorOrderId}/shipments`),
  updateShipment: (
    vendorOrderId: number,
    shipmentId: number,
    body: {
      carrierName?: string | null;
      trackingNumber?: string | null;
      status?: 'pending' | 'packed' | 'shipped' | 'delivered' | 'returned' | 'cancelled';
    },
  ) => api.patch<ShipmentDto>(`/vendor/orders/${vendorOrderId}/shipments/${shipmentId}`, body),

  promotions: () => api.get<VendorPromotionDto[]>('/vendor/promotions'),
  createPromotion: (body: {
    vendorProductId: number;
    type: 'fixed_amount' | 'percentage';
    value: number;
    startDate: string;
    endDate: string;
  }) => api.post<VendorPromotionDto>('/vendor/promotions', body),
  updatePromotion: (
    id: number,
    body: Partial<{
      vendorProductId: number;
      type: 'fixed_amount' | 'percentage';
      value: number;
      startDate: string;
      endDate: string;
    }>,
  ) => api.patch<VendorPromotionDto>(`/vendor/promotions/${id}`, body),
  deletePromotion: (id: number) => api.delete<void>(`/vendor/promotions/${id}`),

  salesSummary: () => api.get<VendorSalesSummaryDto>('/vendor/sales-summary'),
};

// ---------- Admin ----------

export const adminApi = {
  users: {
    list: () => api.get<AdminUserDto[]>('/admin/users'),
    create: (body: {
      username: string;
      email: string;
      password: string;
      fullName: string;
      phone?: string | null;
      address?: string | null;
      status?: 'active' | 'suspended' | 'deactivated';
      roles: RoleName[];
    }) => api.post<AdminUserDto>('/admin/users', body),
    update: (
      id: number,
      body: Partial<{
        email: string;
        password: string;
        fullName: string;
        phone: string | null;
        address: string | null;
        status: 'active' | 'suspended' | 'deactivated';
        roles: RoleName[];
      }>,
    ) => api.patch<AdminUserDto>(`/admin/users/${id}`, body),
    delete: (id: number) => api.delete<void>(`/admin/users/${id}`),
  },

  vendors: {
    list: () => api.get<AdminVendorDto[]>('/admin/vendors'),
    create: (body: {
      userId: number;
      storeName: string;
      description?: string | null;
      address?: string | null;
      phone?: string | null;
      status?: 'active' | 'suspended' | 'deactivated';
    }) => api.post<AdminVendorDto>('/admin/vendors', body),
    update: (
      id: number,
      body: Partial<{
        storeName: string;
        description: string | null;
        address: string | null;
        phone: string | null;
        status: 'active' | 'suspended' | 'deactivated';
      }>,
    ) => api.patch<AdminVendorDto>(`/admin/vendors/${id}`, body),
    delete: (id: number) => api.delete<void>(`/admin/vendors/${id}`),
  },

  categories: {
    list: () => api.get<AdminCategoryDto[]>('/admin/categories'),
    create: (body: { name: string; parentId?: number | null; description?: string | null }) =>
      api.post<AdminCategoryDto>('/admin/categories', body),
    update: (
      id: number,
      body: Partial<{ name: string; parentId: number | null; description: string | null }>,
    ) => api.patch<AdminCategoryDto>(`/admin/categories/${id}`, body),
    delete: (id: number) => api.delete<void>(`/admin/categories/${id}`),
  },

  products: {
    list: () => api.get<AdminProductDto[]>('/admin/products'),
    get: (id: number) => api.get<AdminProductDto>(`/admin/products/${id}`),
    create: (body: {
      name: string;
      brand: string;
      modelNumber?: string | null;
      variant?: string | null;
      description?: string | null;
      categoryId: number;
      type?: 'cpu' | 'gpu' | 'other';
      cpu?: {
        socketType: string;
        coreCount: number;
        threadCount: number;
        baseClockGhz: number;
        boostClockGhz?: number | null;
        tdpWatts: number;
      };
      gpu?: {
        chipset: string;
        vramCapacityGb: number;
        memoryType: string;
        interface: string;
        tdpWatts?: number | null;
      };
    }) => api.post<AdminProductDto>('/admin/products', body),
    update: (
      id: number,
      body: Partial<{
        name: string;
        brand: string;
        modelNumber: string | null;
        variant: string | null;
        description: string | null;
        categoryId: number;
        type: 'cpu' | 'gpu' | 'other';
        cpu: Record<string, unknown>;
        gpu: Record<string, unknown>;
      }>,
    ) => api.patch<AdminProductDto>(`/admin/products/${id}`, body),
    delete: (id: number) => api.delete<void>(`/admin/products/${id}`),
  },

  listings: {
    list: () => api.get<AdminListingDto[]>('/admin/listings'),
    create: (body: {
      vendorId: number;
      productId: number;
      vendorSku: string;
      price: number;
      status?: 'active' | 'inactive' | 'discontinued';
      quantityOnHand?: number;
      lowStockThreshold?: number;
    }) => api.post<AdminListingDto>('/admin/listings', body),
    update: (
      vendorProductId: number,
      body: Partial<{
        vendorSku: string;
        price: number;
        status: 'active' | 'inactive' | 'discontinued';
        quantityOnHand: number;
        lowStockThreshold: number;
      }>,
    ) => api.patch<AdminListingDto>(`/admin/listings/${vendorProductId}`, body),
    delete: (vendorProductId: number) => api.delete<void>(`/admin/listings/${vendorProductId}`),
  },

  orders: {
    list: () => api.get<AdminOrderListItemDto[]>('/admin/orders'),
    get: (id: number) => api.get<AdminOrderDetailDto>(`/admin/orders/${id}`),
  },

  reports: {
    get: (name: ReportName | string) => api.get<ReportResult>(`/admin/reports/${name}`),
    downloadCsv: (name: ReportName | string) => downloadCsv(`/admin/reports/${name}.csv`, `${name}.csv`),
  },
};
