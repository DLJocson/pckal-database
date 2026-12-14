# PCKAL Verified Backend & Database Contract Baseline

**Purpose:** Authoritative backend API contract verified against live code and MySQL 8.0.46 (`pckal_db`) for Prompt 2 frontend connectivity.  
**Base URL:** `/api`  
**Error Envelope:** `{ "error": { "code": string, "message": string, "details"?: unknown } }`

---

## 1. Authentication, Context & User Profile

| Method & Path | Auth / Role | Request Validation | Success Status & Response DTO | Errors | DB Objects |
|---|---|---|---|---|---|
| `POST /api/auth/login` | Public | `{ identifier: string, password: string }` | `200`: `{ token: string, user: { id, username, fullName, email, roles: RoleName[], activeRole: RoleName, vendorId: number \| null, vendorName: string \| null } }` | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE` / `NO_ROLES` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| `GET /api/auth/me` | Bearer JWT (live active check) | — | `200`: `{ id, username, fullName, email, phone: string \| null, address: string \| null, status, roles: RoleName[], activeRole: RoleName, vendorId: number \| null, vendorName: string \| null }` | `401 UNAUTHENTICATED`, `403 ACCOUNT_INACTIVE` / `FORBIDDEN` / `VENDOR_INACTIVE`, `404 NOT_FOUND` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| `POST /api/auth/switch-context` | Bearer JWT | `{ role: 'customer' \| 'vendor' \| 'administrator' }` | `200`: `{ token: string, activeRole: RoleName }` | `401`, `403 ACCOUNT_INACTIVE` / `FORBIDDEN` / `NO_VENDOR` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| `GET /api/users/me` | Bearer JWT | — | `200`: `AuthMeResponse` | `401`, `403` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| `PATCH /api/users/me` | Bearer JWT | `{ fullName?, email?, phone?: string \| null, address?: string \| null, currentPassword?, newPassword? }` | `200`: `AuthMeResponse` (omitted keys preserved; explicit `null` clears nullable fields) | `400 VALIDATION` / `VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `409 CONFLICT` | `Users` (`appPool`) |

---

## 2. Public Catalog & Storefronts

| Method & Path | Auth | Query / Params | Success Status & Response DTO | Errors | DB Objects |
|---|---|---|---|---|---|
| `GET /api/categories` | Public | — | `200`: `CategoryDto[]` (`{ id, name, parentId, parentName, description }`) | `500` | `Categories` |
| `GET /api/products` | Public | `?q&categoryId&type=cpu\|gpu\|other&brand&minPrice&maxPrice&inStock=true\|false&socketType&minCores&minVramGb&limit=1..100&offset>=0` (`minPrice <= maxPrice`) | `200`: `{ items: ProductDto[], total: number }` (authoritative filtered count; hierarchical `categoryId`) | `400 VALIDATION_ERROR` | `Products`, `Categories` (recursive CTE), `CPU_Specifications`, `GPU_Specifications`, `vw_vendor_listing_pricing`, `vw_product_ratings`, `vw_vendor_ratings`, `Inventory` |
| `GET /api/products/compare` | Public | `?ids=1,2,3` (1–10 positive integer IDs) | `200`: `ProductDto[]` (includes `categoryId`, `parentCategoryName`, `cpu`/`gpu`, `rating`, `offers`) | `400 VALIDATION`, `404 NOT_FOUND` | Same as above |
| `GET /api/products/:id` | Public | `:id` positive int | `200`: `ProductDto` | `400`, `404 NOT_FOUND` | Same as above |
| `GET /api/products/:id/offers` | Public | `:id` positive int | `200`: `OfferDto[]` (includes `vendorRating?: { average: number \| null, count: number }`) | `400` | `vw_vendor_listing_pricing`, `Products`, `Inventory`, `vw_vendor_ratings` |
| `GET /api/products/:id/reviews` | Public | `:id` positive int | `200`: `ReviewDto[]` | `400` | `Reviews`, `Order_Items`, `Vendor_Products`, `Products`, `Vendor_Orders`, `Vendors`, `Orders`, `Users` |
| `GET /api/promotions` | Public | — | `200`: `PromotionDto[]` | `500` | `vw_active_promotions` |
| `GET /api/vendors/:id/storefront` | Public | `:id` positive int | `200`: `StorefrontDto` (`{ vendor, rating, sales, listings: OfferDto[] }`) | `400`, `404 NOT_FOUND` | `Vendors`, `vw_vendor_ratings`, `vw_vendor_sales_summary`, `vw_vendor_listing_pricing`, `Products`, `Inventory` |
| `GET /api/vendors/:id/reviews` | Public | `:id` positive int | `200`: `ReviewDto[]` | `400` | `Reviews`, `Order_Items`, `Vendor_Orders`, `Vendors`, `Vendor_Products`, `Products`, `Orders`, `Users` |

---

## 3. Customer Cart, Checkout, Orders & Reviews

All routes below require **Bearer JWT + `activeRole === 'customer'`** (`403 FORBIDDEN` if active role is `vendor` or `administrator`).

| Method & Path | Validation | Success Status & Response DTO | Errors | DB Objects |
|---|---|---|---|---|
| `GET /api/cart` | — | `200`: `CartDto` (`{ cartId, status, groups: CartGroupDto[], itemCount, grandTotal }`) | `401`, `403` | `Shopping_Carts`, `Cart_Items`, `Vendor_Products`, `Products`, `Vendors`, `Inventory`, `vw_vendor_listing_pricing` (`appPool`) |
| `POST /api/cart/items` | `{ vendorProductId: int>0, quantity?: 1..32767 }` | `200`: `CartDto` | `400 LISTING_UNAVAILABLE` / `INSUFFICIENT_STOCK`, `404 NOT_FOUND` | Same (`appPool`, txn + `FOR UPDATE`) |
| `PATCH /api/cart/items/:id` | `:id` int>0, `{ quantity: 1..32767 }` | `200`: `CartDto` | `400 LISTING_UNAVAILABLE` / `INSUFFICIENT_STOCK`, `403 FORBIDDEN`, `404 NOT_FOUND` | Same (`appPool`, txn + `FOR UPDATE`) |
| `DELETE /api/cart/items/:id` | `:id` int>0 | `200`: `CartDto` | `403 FORBIDDEN`, `404 NOT_FOUND` | `Cart_Items`, `Shopping_Carts` (`appPool`) |
| `POST /api/checkout` | `{ shippingAddress: 1..255, paymentMethod: 'simulated_card'\|'simulated_ewallet'\|'cash_on_delivery', transactionReference?: string \| null }` | `201`: `OrderSummaryDto` (`{ orderId, status, overallStatus, itemCount, grandTotal, vendorCount }`) | `400 EMPTY_CART` / `VALIDATION` / `BUSINESS_RULE_VIOLATION` | `sp_checkout_cart`, `fn_calculate_order_total`, `Orders`, `Vendor_Orders`, `Order_Items`, `Payments`, `Shipments`, `Inventory`, `Inventory_Transactions`, `Shopping_Carts` (`appPool`) |
| `GET /api/orders` | — | `200`: `OrderListItemDto[]` | `401`, `403` | `Orders`, `Payments`, `Order_Items`, `Vendor_Orders` (`readonlyPool`) |
| `GET /api/orders/:id` | `:id` int>0 | `200`: `OrderDto` (nested `vendorOrders`, `shipment`, `items` with `reviewable` & `review`, `grandTotal` via `fn_calculate_order_total`) | `404 NOT_FOUND` | `Orders`, `Payments`, `Vendor_Orders`, `Vendors`, `Order_Items`, `Shipments`, `Reviews`, `fn_calculate_order_total` |
| `POST /api/order-items/:id/reviews` | `:id` int>0, `{ productRating: 1..5, sellerRating?: 1..5 \| null, reviewText?: string \| null }` | `201`: `ReviewDto` | `400 PAYMENT_NOT_SETTLED` / `ORDER_NOT_COMPLETED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` | `Order_Items`, `Vendor_Orders`, `Orders`, `Payments`, `Reviews` |
| `PATCH /api/reviews/:id` *(new)* | `:id` int>0, `{ productRating?: 1..5, sellerRating?: 1..5 \| null, reviewText?: string \| null }` (min 1 field) | `200`: `ReviewDto` | `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND` | `Reviews`, `Order_Items`, `Vendor_Orders`, `Orders` |

---

## 4. Vendor Workspace (`/api/vendor/*`)

All routes require **Bearer JWT + `activeRole === 'vendor'` + active linked `Vendors` row** (`403 VENDOR_INACTIVE` if suspended/deactivated). All queries execute on `vendorPool`.

| Method & Path | Validation | Success Status & Response DTO | Errors | DB Objects |
|---|---|---|---|---|
| `GET /api/vendor/me` | — | `200`: `VendorProfileDto` | `403`, `404` | `Vendors` |
| `PATCH /api/vendor/me` | `{ storeName?, description?, address?, phone? }` | `200`: `VendorProfileDto` (supports `null` clearing) | `400`, `409 CONFLICT` | `Vendors` |
| `GET /api/vendor/listings` | — | `200`: `VendorListingDto[]` | `403` | `Vendor_Products`, `Products`, `Categories`, `Inventory` |
| `POST /api/vendor/listings` | `{ productId, vendorSku, price>0, status?, quantityOnHand>=0?, lowStockThreshold>=0? }` | `201`: `VendorListingDto` (initial stock via `sp_adjust_inventory`) | `400`, `409 CONFLICT` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory`, `Inventory_Transactions` |
| `PATCH /api/vendor/listings/:id` | `:id` int>0, partial `listingSchema` | `200`: `VendorListingDto` (stock delta via `sp_adjust_inventory`) | `400`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory` |
| `DELETE /api/vendor/listings/:id` | `:id` int>0 | `204` | `403 FORBIDDEN`, `404 NOT_FOUND`, `409 LISTING_IN_USE` | `Vendor_Products`, `Order_Items`, `Inventory_Transactions`, `Cart_Items`, `Promotions` |
| `GET /api/vendor/inventory` | — | `200`: `InventoryRowDto[]` | `403` | `Inventory`, `Vendor_Products`, `Products` |
| `GET /api/vendor/inventory/:vendorProductId/transactions` | `:vendorProductId` int>0 | `200`: `InventoryTransactionDto[]` (includes `balanceAfter: number`) | `403 FORBIDDEN` | `Inventory_Transactions`, `Vendor_Products` |
| `POST /api/vendor/inventory/:vendorProductId/adjust` | `{ transactionType: 'restock'\|'adjustment'\|'return', quantityChange != 0, reason? }` | `200`: `InventoryRowDto \| null` *(changed from raw snake_case DB row to camelCase DTO)* | `400 BUSINESS_RULE_VIOLATION`, `403 FORBIDDEN`, `404 NOT_FOUND` | `sp_adjust_inventory`, `Inventory_Transactions`, `Inventory`, `Vendor_Products`, `Products` |
| `GET /api/vendor/orders` | — | `200`: `VendorOrderDto[]` (includes `orderId`, `orderDate`, `customerName`, `paymentStatus`, `paymentMethod`) | `403` | `Vendor_Orders`, `Orders`, `Users`, `Payments`, `Shipments`, `Order_Items`, `Vendor_Products`, `Products` |
| `POST /api/vendor/orders/:vendorOrderId/status` | `{ status, carrierName?, trackingNumber? }` (`shipped` requires both) | `204` | `400 BUSINESS_RULE_VIOLATION` / `VALIDATION`, `403 FORBIDDEN`, `404 NOT_FOUND` | `sp_update_vendor_order_status`, `Vendor_Orders`, `Orders`, `Payments`, `Shipments`, `Inventory_Transactions` |
| `GET /api/vendor/orders/:vendorOrderId/shipments` | `:vendorOrderId` int>0 | `200`: `ShipmentDto[]` *(legacy snake_case fields preserved)* | `403`, `404` | `Shipments`, `Vendor_Orders` |
| `PATCH /api/vendor/orders/:vendorOrderId/shipments/:shipmentId` | `{ carrierName?, trackingNumber?, status? }` | `200`: `ShipmentDto` *(legacy snake_case fields preserved)* | `400 BUSINESS_RULE_VIOLATION` / `VALIDATION`, `403`, `404` | `Shipments`, `Vendor_Orders` |
| `GET/POST/PATCH/DELETE /api/vendor/promotions(/:id)` | `promotionSchema` / `promotionPatchSchema` (`endDate >= startDate`, `percentage <= 100`) | `200`/`201`/`204`: `VendorPromotionDto` | `400 BUSINESS_RULE_VIOLATION` (overlap trigger), `403`, `404` | `Promotions`, `Vendor_Products`, `Products`, `trg_promotion_before_*` |
| `GET /api/vendor/sales-summary` | — | `200`: `VendorSalesSummaryDto` (includes `monthlySales[]` and `salesByProduct[]`) | `403` | `vw_vendor_sales_summary`, `vw_vendor_ratings`, `vw_low_stock_inventory`, `Vendor_Orders`, `Orders`, `Payments`, `Order_Items`, `Products` |

---

## 5. Admin Console & Reports (`/api/admin/*`)

All routes require **Bearer JWT + `activeRole === 'administrator'`**. All queries execute on `adminPool`.

| Method & Path | Validation | Success Status & Response DTO | Errors | DB Objects |
|---|---|---|---|---|
| `GET/POST/PATCH/DELETE /api/admin/users(/:id)` | `adminUserSchema` / `adminUserPatchSchema` | `200`/`201`/`204`: `AdminUserDto` | `400 SELF_ACTION_FORBIDDEN` / `LAST_ADMIN_PROTECTED`, `404`, `409` | `Users`, `User_Roles`, `Roles`, `Vendors` |
| `GET/POST/PATCH/DELETE /api/admin/vendors(/:id)` | `adminVendorSchema` / `adminVendorPatchSchema` | `200`/`201`/`204`: `AdminVendorDto` (includes `avgSellerRating`, `sellerRatingCount`) | `400`, `404`, `409` | `Vendors`, `Users`, `Vendor_Products`, `vw_vendor_ratings` |
| `GET/POST/PATCH/DELETE /api/admin/categories(/:id)` | `categorySchema` / `categoryPatchSchema` | `200`/`201`/`204`: `AdminCategoryDto` | `400 CATEGORY_CYCLE`, `404`, `409` | `Categories` |
| `GET/POST/PATCH/DELETE /api/admin/products(/:id)` | `productSchema` / `productPatchSchema` (`type` optional on PATCH) | `200`/`201`/`204`: `AdminProductDto` (includes `cpu?`/`gpu?` specs) | `400`, `404`, `409` | `Products`, `Categories`, `CPU_Specifications`, `GPU_Specifications`, `Vendor_Products` |
| `GET /api/admin/listings` | — | `200`: `AdminListingDto[]` (includes `effectivePrice`, `discountPerUnit`, `hasPromotion`) | `403` | `Vendor_Products`, `Vendors`, `Products`, `Inventory`, `vw_vendor_listing_pricing` |
| `POST /api/admin/listings` *(new)* | `adminListingCreateSchema` (`vendorId`, `productId`, `vendorSku`, `price`, `status?`, `quantityOnHand?`, `lowStockThreshold?`) | `201`: `AdminListingDto` | `400`, `409` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory`, `vw_vendor_listing_pricing` |
| `PATCH /api/admin/listings/:id` | partial `listingSchema` | `200`: `AdminListingDto` (full joined DTO; reconciles `quantityOnHand` via `sp_adjust_inventory`) | `400`, `404`, `409` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory`, `vw_vendor_listing_pricing` |
| `DELETE /api/admin/listings/:id` | `:id` int>0 | `204` | `404`, `409` | `Vendor_Products` |
| `GET /api/admin/reports/:reportName` | `reportName` in 11 allowlisted keys | `200`: `{ report: ReportName, columns: string[], rows: Record<string, unknown>[] }` | `404 NOT_FOUND` | Views & analytical queries |
| `GET /api/admin/reports/:reportName.csv` | `reportName` in 11 allowlisted keys | `200`: RFC-4180 CSV (`Content-Type: text/csv; charset=utf-8`, formula-injection neutralized) | `404 NOT_FOUND` | Same |

---

## 6. Prompt 2 Frontend Handoff Notes

No breaking changes were introduced to existing frontend API consumers. Prompt 2 can optionally connect these additive enhancements and account for one intentional legacy shape:

1. **New Catalog Filters:** `CatalogPage.tsx` and `catalogApi.products` can pass `socketType`, `minCores`, and `minVramGb` to `GET /api/products`. `total` is now exact across pages.
2. **Offer Vendor Ratings:** `OfferDto.vendorRating` (`{ average, count }`) is now returned by `GET /api/products/:id`, `GET /api/products/:id/offers`, and `GET /api/vendors/:id/storefront` and can be passed directly into `<OfferCard vendorRating={offer.vendorRating} />`.
3. **Review Editing:** `PATCH /api/reviews/:id` is available for `OrderDetailPage.tsx` if review editing is surfaced.
4. **Vendor Enhancements:**
   - `POST /api/vendor/inventory/:id/adjust` now returns a camelCase `InventoryRowDto` (instead of raw snake_case columns).
   - `GET /api/vendor/inventory/:id/transactions` now returns `balanceAfter` on every `InventoryTransactionDto`.
   - `GET /api/vendor/orders` now returns `orderId`, `orderDate`, `customerName`, `paymentStatus`, and `paymentMethod` on each `VendorOrderDto`.
   - `GET /api/vendor/sales-summary` now returns `monthlySales` and `salesByProduct` arrays on `VendorSalesSummaryDto`.
   - `GET/PATCH /api/vendor/orders/:id/shipments` intentionally retains snake_case `ShipmentDto` (`shipment_id`, `shipment_status`, `carrier_name`, `tracking_number`, `shipped_at`, `delivered_at`) matching `frontend/src/api/dto-mappers.ts` `normalizeShipment()`.
5. **Admin Enhancements:**
   - `GET /api/admin/vendors` now returns `avgSellerRating` and `sellerRatingCount`.
   - `GET /api/admin/products` now embeds `cpu` / `gpu` specification objects directly on each `AdminProductDto` (eliminating the extra `catalogApi.product(p.id)` prefill round-trip if desired).
   - `GET /api/admin/listings`, `POST /api/admin/listings`, and `PATCH /api/admin/listings/:id` now return `effectivePrice`, `discountPerUnit`, and `hasPromotion`, and `POST /api/admin/listings` enables admin listing creation.
6. **Admin Safeguards & Auth Errors:** Frontend can rely on `400 SELF_ACTION_FORBIDDEN`, `400 LAST_ADMIN_PROTECTED`, `403 ACCOUNT_INACTIVE`, and `403 VENDOR_INACTIVE` error codes.

---

## 7. Prompt 2 Frontend Alignment Status (2026-12-14)

All handoff items above are now **implemented in the frontend** — see `frontend-backend-database-connectivity.md` for the full matrix:

- `ProductQuery` includes `socketType`/`minCores`/`minVramGb`; `CatalogPage` exposes them as debounced sidebar filters with URL-param sync and filter chips.
- `OfferDto.vendorRating` is typed and `OfferCard` falls back to `offer.vendorRating`, so seller ratings render on product detail and storefront listings without caller changes.
- `reviewsApi.update` → `PATCH /api/reviews/:id` is wired; `OrderDetailPage` review modal supports edit mode for existing reviews.
- `InventoryTransactionDto.balanceAfter`, `VendorOrderDto` order/customer/payment metadata, `VendorSalesSummaryDto.monthlySales`/`salesByProduct`, `AdminVendorDto.avgSellerRating`/`sellerRatingCount`, `AdminProductDto.cpu`/`gpu`, and `AdminListingDto.effectivePrice`/`discountPerUnit`/`hasPromotion` are all typed and rendered.
- `adminApi.listings.create` → `POST /api/admin/listings` is wired via a new "New listing" modal on `AdminListingsPage`.
- `AdminProductsPage` edit prefill now uses `GET /api/admin/products/:id` embedded specs instead of the extra `catalogApi.product` call.

**Backend fix landed during Prompt 2:** `error-handler.middleware.ts` now maps mysql2 FK errnos 1216/1217 (and 1451/1452) before the generic SQLSTATE-23000 branch, so referenced-record deletes return the intended "referenced by existing data" 409 message instead of a misleading duplicate-key message.
