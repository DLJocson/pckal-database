# PCKAL Backend & Database Audit Report

**Stage:** Prompt 1 — Backend and Database Audit, Revision, and Hardening  
**Branch:** `feat/pckal-frontend-revisions`  
**Database Engine:** MySQL 8.0.46 (`pckal_db`, InnoDB, `utf8mb4_unicode_ci`)  
**Backend Stack:** Node.js + Express + TypeScript + `mysql2/promise` + Zod + `bcrypt` + `jsonwebtoken`

---

## 1. Architecture Map

| Layer | Directory / Entry Point | Responsibility |
|---|---|---|
| **HTTP Shell** | `backend/src/server.ts`, `backend/src/app.ts` | Express app factory, `helmet`, `cors`, 1MB JSON parser, conditional `sqlTraceMiddleware`, `/api/health` pool check, `/api/*` routers, `notFoundHandler`, `errorHandlerMiddleware` |
| **Config & DB Pools** | `backend/src/config/environment.config.ts`, `backend/src/config/database.config.ts` | Zod-validated env vars; 5 instrumented least-privilege `mysql2/promise` pools (`readonlyPool`, `appPool`, `inventoryPool`, `vendorPool`, `adminPool`) with `decimalNumbers: true` |
| **Middleware** | `backend/src/middleware/authentication.middleware.ts`, `validation.middleware.ts`, `error-handler.middleware.ts` | JWT verification + live DB user/role/vendor active check; Zod `body`/`query`/`params` validation; SQLSTATE `45000`/`23000`/HTTP error translation |
| **Routes** | `backend/src/routes/*.routes.ts` | Thin REST controllers (`auth`, `users`, `catalog`, `cart`, `checkout`, `orders`, `reviews`, `vendor`, `admin`) |
| **Services** | `backend/src/services/*.service.ts` | Domain logic, ownership/RBAC enforcement, transaction boundaries, stored procedure calls, CSV serialization |
| **Query Modules & Mappers** | `backend/src/queries/*.queries.ts`, `backend/src/mappers/database-dto.mapper.ts` | Parameterized SQL statements and snake_case DB-to-camelCase DTO anti-corruption layer |
| **Database Schema** | `database/01_schema/` (`00`..`20`) | 20 normalized InnoDB tables with PK/FK/UNIQUE/CHECK/ENUM constraints and `Shopping_Carts.active_user_id` generated column |
| **Programmability** | `database/04_programmability/` | 2 functions (`fn_calculate_order_total`, `fn_calculate_promotional_price`), 3 procedures (`sp_checkout_cart`, `sp_adjust_inventory`, `sp_update_vendor_order_status`), 3 triggers, 9 views |
| **Security & Indexes** | `database/05_security/`, `database/06_performance/indexes/` | 6 MySQL roles mapped 1:1 to service accounts; catalog, inventory, and orders/reporting secondary indexes |
| **Sample Data & Tests** | `database/02_sample_data/`, `database/08_tests/`, `backend/tests/` | Idempotent 1,044-row dev/test dataset (`run_all/00_seed_all_sample_data.sql`), SQL validation/constraint/business/transaction suites, and 85 Vitest integration tests |

---

## 2. API-to-Database Traceability Matrix

| Domain | HTTP Method & Path | Middleware / Guards | Service & Queries | DB Objects Touched |
|---|---|---|---|---|
| **Auth** | `POST /api/auth/login` | `validate(loginSchema)` | `auth.service.login` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| **Auth** | `GET /api/auth/me` | `authenticate`, `requireAuth` | `auth.service.me` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| **Auth** | `POST /api/auth/switch-context` | `authenticate`, `requireAuth`, `validate(switchContextSchema)` | `auth.service.switchContext` | `Users`, `User_Roles`, `Roles`, `Vendors` (`readonlyPool`) |
| **Users** | `GET/PATCH /api/users/me` | `authenticate`, `requireAuth`, `validate(updateProfileSchema)` | `users.service` | `Users` (`readonlyPool`/`appPool`) |
| **Catalog** | `GET /api/categories` | Public | `catalog.service.listCategories` | `Categories` (`readonlyPool`) |
| **Catalog** | `GET /api/products` | `validate(productQuerySchema)` | `catalog.service.searchProducts`, `catalogQueries` | `Products`, `Categories` (recursive CTE), `CPU_Specifications`, `GPU_Specifications`, `vw_vendor_listing_pricing`, `vw_product_ratings`, `vw_vendor_ratings`, `Inventory` |
| **Catalog** | `GET /api/products/compare` | `validate(compareQuerySchema)` | `catalog.service.compareProducts` | `Products`, `Categories`, `CPU_Specifications`, `GPU_Specifications`, `vw_vendor_listing_pricing`, `vw_product_ratings`, `vw_vendor_ratings` |
| **Catalog** | `GET /api/products/:id` | `validate(idParamSchema)` | `catalog.service.getProduct` | `Products`, `Categories`, `CPU_Specifications`, `GPU_Specifications`, `vw_product_ratings`, `vw_vendor_listing_pricing`, `vw_vendor_ratings`, `Inventory` |
| **Catalog** | `GET /api/products/:id/offers` | `validate(idParamSchema)` | `catalog.service.getProductOffers` | `vw_vendor_listing_pricing`, `Products`, `Inventory`, `vw_vendor_ratings` |
| **Catalog** | `GET /api/products/:id/reviews` | `validate(idParamSchema)` | `catalog.service.listProductReviews` | `Reviews`, `Order_Items`, `Vendor_Products`, `Products`, `Vendor_Orders`, `Vendors`, `Orders`, `Users` |
| **Catalog** | `GET /api/promotions` | Public | `catalog.service.listPromotions` | `vw_active_promotions` |
| **Catalog** | `GET /api/vendors/:id/storefront` | `validate(idParamSchema)` | `catalog.service.getStorefront` | `Vendors`, `vw_vendor_ratings`, `vw_vendor_sales_summary`, `vw_vendor_listing_pricing`, `Products`, `Inventory` |
| **Catalog** | `GET /api/vendors/:id/reviews` | `validate(idParamSchema)` | `catalog.service.listVendorReviews` | `Reviews`, `Order_Items`, `Vendor_Orders`, `Vendors`, `Vendor_Products`, `Products`, `Orders`, `Users` |
| **Cart** | `GET /api/cart` | `authenticate`, `requireAuth`, `requireActiveRole('customer')` | `cart.service.getCart` | `Shopping_Carts`, `Cart_Items`, `Vendor_Products`, `Products`, `Vendors`, `Inventory`, `vw_vendor_listing_pricing` (`appPool`) |
| **Cart** | `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:id` | `authenticate`, `requireAuth`, `requireActiveRole('customer')`, `validate` | `cart.service` | `Shopping_Carts`, `Cart_Items`, `Vendor_Products`, `Vendors`, `Inventory` (`appPool`, `FOR UPDATE` txns) |
| **Checkout** | `POST /api/checkout` | `authenticate`, `requireAuth`, `requireActiveRole('customer')`, `validate(checkoutSchema)` | `checkout.service.checkout` | `sp_checkout_cart` (`Shopping_Carts`, `Cart_Items`, `Users`, `Vendors`, `Vendor_Products`, `Inventory`, `Inventory_Transactions`, `Orders`, `Vendor_Orders`, `Order_Items`, `Payments`, `Shipments`), `fn_calculate_order_total` (`appPool`) |
| **Orders** | `GET /api/orders`, `GET /api/orders/:id` | `authenticate`, `requireAuth`, `requireActiveRole('customer')` | `orders.service` | `Orders`, `Payments`, `Vendor_Orders`, `Vendors`, `Order_Items`, `Shipments`, `Reviews`, `fn_calculate_order_total` (`readonlyPool` + `appPool` for routine) |
| **Reviews** | `POST /api/order-items/:id/reviews` | `authenticate`, `requireAuth`, `requireActiveRole('customer')`, `validate` | `reviews.service.createReview` | `Order_Items`, `Vendor_Orders`, `Orders`, `Payments`, `Reviews` (`readonlyPool` + `appPool`) |
| **Reviews** | `PATCH /api/reviews/:id` | `authenticate`, `requireAuth`, `requireActiveRole('customer')`, `validate` | `reviews.service.updateReview` | `Reviews`, `Order_Items`, `Vendor_Orders`, `Orders` (`readonlyPool` + `appPool`) |
| **Vendor** | `GET/PATCH /api/vendor/me` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service` | `Vendors` (`vendorPool`) |
| **Vendor** | `GET/POST/PATCH/DELETE /api/vendor/listings(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory`, `Inventory_Transactions`, `Order_Items`, `Cart_Items`, `Promotions` (`vendorPool`) |
| **Vendor** | `GET /api/vendor/inventory`, `GET .../transactions`, `POST .../adjust` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service` | `Inventory`, `Vendor_Products`, `Products`, `Inventory_Transactions` (window fn), `sp_adjust_inventory` (`vendorPool`) |
| **Vendor** | `GET /api/vendor/orders`, `POST .../status`, `GET/PATCH .../shipments(/:shipmentId)` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service` | `Vendor_Orders`, `Orders`, `Users`, `Payments`, `Order_Items`, `Shipments`, `sp_update_vendor_order_status` (`vendorPool`) |
| **Vendor** | `GET/POST/PATCH/DELETE /api/vendor/promotions(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service` | `Promotions`, `Vendor_Products`, `Products`, `trg_promotion_before_*` (`vendorPool`) |
| **Vendor** | `GET /api/vendor/sales-summary` | `authenticate`, `requireAuth`, `requireActiveRole('vendor')` | `vendor.service.getSalesSummary` | `vw_vendor_sales_summary`, `vw_vendor_ratings`, `vw_low_stock_inventory`, `Vendor_Orders`, `Orders`, `Payments`, `Order_Items`, `Products` (`vendorPool`) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/users(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `admin.service` | `Users`, `User_Roles`, `Roles`, `Vendors` (`adminPool`) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/vendors(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `admin.service` | `Vendors`, `Users`, `Vendor_Products`, `vw_vendor_ratings` (`adminPool`) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/categories(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `admin.service` | `Categories` (recursive cycle CTE) (`adminPool`) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/products(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `admin.service` | `Products`, `Categories`, `CPU_Specifications`, `GPU_Specifications`, `Vendor_Products` (`adminPool`) |
| **Admin** | `GET/POST/PATCH/DELETE /api/admin/listings(/:id)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `admin.service` | `Vendor_Products`, `Vendors`, `Products`, `Inventory`, `vw_vendor_listing_pricing`, `sp_adjust_inventory` (`adminPool`) |
| **Reports** | `GET /api/admin/reports/:name(.csv)` | `authenticate`, `requireAuth`, `requireActiveRole('administrator')` | `reports.service` | `vw_best_selling_products`, `vw_monthly_sales`, `vw_vendor_sales_summary`, `vw_low_stock_inventory`, `vw_product_ratings`, `vw_vendor_ratings`, `Orders`, `Vendor_Orders`, `Order_Items`, `Payments`, `Users`, `User_Roles`, `Roles` (`adminPool`) |

---

## 3. Findings & Fixes Implemented (By Severity)

### Critical
1. **Product PATCH wiped CPU/GPU specifications (`productPatchSchema` + `admin.service.ts`)**
   - *Evidence:* `backend/src/types/dto.types.ts` (`productPatchSchema = productSchema.partial()` inherited `.default('other')` on `type`); `backend/src/services/admin.service.ts` (`updateProduct` fell into `else` and executed `deleteCpuSpec` + `deleteGpuSpec` whenever `type` was omitted).
   - *Impact:* Updating a CPU or GPU's name, description, or category silently deleted its `CPU_Specifications` / `GPU_Specifications` row.
   - *Fix:* Removed `.default('other')` from `productPatchSchema.type` and updated `updateProduct` to modify spec tables only when `type` (or `cpu`/`gpu`) is explicitly supplied.
   - *Verification:* Added regression test in `backend/tests/admin-reports.integration.test.ts` (`preserves CPU_Specifications when PATCH /api/admin/products/:id omits type`).

2. **Vendor & Admin listing creation/updates bypassed `Inventory_Transactions` ledger**
   - *Evidence:* `backend/src/services/vendor.service.ts` (`createListing`, `updateListing`) and `backend/src/services/admin.service.ts` (`updateListing` ignored `quantityOnHand`/`lowStockThreshold` completely).
   - *Impact:* Creating a listing with stock > 0 or patching `quantityOnHand` broke `Inventory.quantity_on_hand = SUM(Inventory_Transactions.quantity_change)`.
   - *Fix:* Initialized `Inventory` at `0` inside the transaction and recorded initial stock / stock deltas through `sp_adjust_inventory` (`restock` / `adjustment`), keeping `Inventory` and `Inventory_Transactions` 100% reconciled.
   - *Verification:* Added ledger reconciliation test in `vendor.integration.test.ts` and `admin-reports.integration.test.ts`, plus reconciliation check in `02_verify_referential_integrity.sql`.

3. **Missing last-administrator and self-lockout safeguards in `admin.service.ts`**
   - *Evidence:* `backend/src/services/admin.service.ts` (`updateUser`, `deleteUser` had no checks against deleting/suspending/demoting the last active administrator or acting on oneself).
   - *Impact:* An administrator could delete or suspend the sole active administrator account, permanently locking out the admin console.
   - *Fix:* Wrapped `createUser`/`updateUser`/`deleteUser` in transactions, locked active admin rows `FOR UPDATE`, passed `actingAdminId = req.user!.sub` from `admin.routes.ts`, and rejected self-lockout (`400 SELF_ACTION_FORBIDDEN`) and last-admin removal (`400 LAST_ADMIN_PROTECTED`).
   - *Verification:* Tested in `admin-reports.integration.test.ts`.

### High
4. **JWT tokens accepted for suspended/deactivated users & revoked roles (`authentication.middleware.ts`)**
   - *Evidence:* `backend/src/middleware/authentication.middleware.ts` (`authenticate`) previously trusted JWT claims until expiration without checking DB status, and `auth.service.ts` `login` checked `account_status` before `bcrypt.compare` (status oracle) while `me`/`switchContext` skipped `account_status`.
   - *Fix:* Made `authenticate` verify live `Users.account_status === 'active'`, active role membership in `User_Roles`, and active `Vendors` status when `activeRole === 'vendor'`. Ordered `bcrypt.compare` before `account_status` in `login`, and enforced `account_status === 'active'` in `me`/`switchContext`.
   - *Verification:* Added tests in `auth.integration.test.ts`.

5. **Overbroad MySQL privileges on `pckal_app_readwrite` (`database/05_security/02_grant_privileges.sql`)**
   - *Evidence:* `GRANT SELECT, INSERT, UPDATE ON pckal_db.* TO 'pckal_app_readwrite'` allowed direct `INSERT`/`UPDATE` on `Orders`, `Payments`, `Inventory`, `User_Roles`, etc.
   - *Fix:* Replaced schema-wide writes with `GRANT SELECT ON pckal_db.*` plus table-specific grants (`UPDATE` on `Users`, `INSERT, UPDATE` on `Shopping_Carts`, `INSERT, UPDATE, DELETE` on `Cart_Items`, `INSERT, UPDATE` on `Reviews`), and updated `database/08_tests/security_tests.sql`. *(Note: requires MySQL `root`/`ROLE_ADMIN` to apply live to `pckal_db`; see Section 5.)*

6. **Catalog `maxPrice`-only filter bug, non-hierarchical `categoryId`, and fake `total` count (`catalog.queries.ts`, `catalog.service.ts`)**
   - *Evidence:* `(? IS NULL OR ... BETWEEN ? AND ?)` skipped `maxPrice` whenever `minPrice` was omitted; `p.category_id = ?` missed child categories when filtering by parent (`categoryId=1`); `total` was fabricated as `offset + items.length + 1`.
   - *Fix:* Replaced price predicate with independent `minPrice`/`maxPrice` bounds, added `WITH RECURSIVE cat_tree` CTE, and added `catalogQueries.countProducts` for authoritative pagination totals.
   - *Verification:* Tested in `catalog.integration.test.ts`.

7. **Cart / Checkout concurrency, role scoping, and status-transition gaps**
   - *Evidence:* `cart.routes.ts`/`orders.routes.ts`/`reviews.routes.ts` did not enforce `requireActiveRole('customer')`; `cart.service.ts` lacked `FOR UPDATE` locking and `updateItem` lacked listing-active verification; `checkout.service.ts` wrapped `CALL sp_checkout_cart` in a redundant outer transaction; `sp_checkout_cart.sql` did not lock `Vendor_Products` deterministically; `sp_update_vendor_order_status.sql` allowed `shipped -> cancelled`, promoted parent `Orders` to `'processing'` on `pending -> pending`, and left COD payments `'pending'` when all suborders cancelled.
   - *Fix:* Hardened all routes/services (`cart.service.ts` transactions + `FOR UPDATE` + `1062` race retry; `checkout.service.ts` single-connection proc call + COD `transactionReference` normalization + `fn_calculate_order_total`; `orders.service.ts` `fn_calculate_order_total` via `appPool`), updated `sp_checkout_cart.sql` & `sp_update_vendor_order_status.sql`, and added service-layer defense-in-depth guards in `vendor.service.ts`.

8. **`admin.service.ts` `listingById` missing joins & `vendor.service.ts` N+1 / raw snake_case inventory response**
   - *Evidence:* `adminQueries.listingById` omitted `Vendors` and `Products` joins (`vendorName`, `productName`, `brand` returned empty strings on `PATCH /api/admin/listings/:id`); `vendor.service.ts` `listVendorOrders` issued 1 query per suborder and `adjustInventory` returned raw snake_case columns.
   - *Fix:* Fixed `adminQueries.listingById`, batch-fetched vendor order items via `ordersQueries.itemsForVendorOrders`, and returned mapped camelCase `InventoryRowDto` from `adjustInventory`.

### Medium
9. **True PATCH `null`-clearing semantics across `vendor.service.ts` and `admin.service.ts`**: Replaced `COALESCE(?, col)` updates in `updateMyVendor`, `updateUser`, `updateVendor`, `updateCategory`, and `updateProduct` with dynamic `SET` clauses so explicit `null` clears nullable fields while omitted keys preserve existing values.
10. **Vendor `deleteListing` ownership ordering & cart check**: Verified listing existence (404) and ownership (403) before reference checks, and included `Cart_Items` in blocking references.
11. **Report accuracy & CSV formula-injection neutralization (`reports.queries.ts`, `reports.service.ts`)**: Scoped `never-ordered-customers` to role `'customer'`, joined `Payments(succeeded)` on `unreviewed-completed-items` and `discount-impact`, added deterministic ordering on `vendor-ratings`, and escaped leading `=`, `+`, `-`, `@`, `\t`, `\r` formula cells in `toCsvValue` (while leaving finite negative numbers untouched).
12. **Production observability & health endpoint (`environment.config.ts`, `app.ts`, `error-handler.middleware.ts`)**: Added `ENABLE_SQL_TRACE` (disabled by default when `NODE_ENV === 'production'`), returned HTTP `503` on degraded `/api/health`, and sanitized unexpected 500 and MySQL 1062/1451/1452 messages.
13. **View & index optimizations (`database/`)**: Added `p.variant` to `vw_product_catalog`, avoided double `fn_calculate_promotional_price` invocation per row in `vw_vendor_listing_pricing` and full-table scan in `vw_active_promotions`, added `chk_cpu_specifications_threads_ge_cores`, added `idx_promotions_listing_dates`, and replaced redundant `idx_vendor_orders_order_vendor` with `idx_vendor_orders_vendor_status`.

---

## 4. Stage E Contract Gaps — Disposition Summary

| # | Item | Disposition | Implementation / Reason |
|---|---|---|---|
| 1 | CPU socket, min CPU cores, GPU VRAM catalog filters | **Implemented** | Added optional `socketType`, `minCores`, `minVramGb` query params to `GET /api/products` |
| 2 | Authoritative active-vendor / product total counts | **Implemented** | Added `catalogQueries.countProducts` returning exact filtered `total` in `GET /api/products` |
| 3 | Aggregate vendor rating on offer DTOs | **Implemented** | Joined `vw_vendor_ratings` in offer queries; added optional `vendorRating: { average, count }` on `OfferDto` |
| 4 | Monthly vendor sales & sales-by-product breakdowns | **Implemented** | Added optional `monthlySales` and `salesByProduct` arrays to `VendorSalesSummaryDto` (`GET /api/vendor/sales-summary`) |
| 5 | Inventory transaction `balanceAfter` | **Implemented** | Added MySQL 8 window running sum `balanceAfter` to `InventoryTransactionDto` (`GET /api/vendor/inventory/:id/transactions`) |
| 6 | Customer name and parent order ID in vendor fulfillment data | **Implemented** | Exposed additive `orderId`, `orderDate`, `customerName`, `paymentStatus`, `paymentMethod` on `VendorOrderDto` (`GET /api/vendor/orders`) |
| 7 | Review update endpoint | **Implemented** | Added `PATCH /api/reviews/:id` (`updateReviewSchema`, owner-only via `appPool`) |
| 8 | Admin CPU/GPU specification summaries | **Implemented** | Embedded optional `cpu` / `gpu` spec objects in `AdminProductDto` (`GET /api/admin/products`) |
| 9 | Aggregate vendor rating on admin vendor DTO | **Implemented** | Joined `vw_vendor_ratings` in `adminQueries`; added `avgSellerRating` and `sellerRatingCount` to `AdminVendorDto` |
| 10 | Admin listing creation & promotion-price fields | **Implemented** | Added `POST /api/admin/listings` and joined `vw_vendor_listing_pricing` for `effectivePrice`, `discountPerUnit`, `hasPromotion` on `AdminListingDto` |

*Note:* `GET/PATCH /api/vendor/orders/:id/shipments` intentionally retains its legacy snake_case `ShipmentDto` response shape so existing frontend `normalizeShipment()` (`frontend/src/api/dto-mappers.ts`) remains unbroken; see `backend-database-contract-baseline.md` for Prompt 2 handoff notes.

---

## 5. Remaining / Deferred Items Requiring Privileged DB Execution

In the local development MySQL 8.0.46 instance (`127.0.0.1:3306`), `dba_pckal@localhost` applied schema constraints, views, indexes, and expanded sample data successfully, but could not execute two privileged operations because existing routines were originally defined with `DEFINER = 'root'@'127.0.0.1'` (`SYSTEM_USER`) and role grants require `ROLE_ADMIN`:

1. **Apply updated stored procedures (`sp_checkout_cart.sql`, `sp_update_vendor_order_status.sql`) as MySQL `root`**:
   - Until applied by `root`, the backend enforces the same guards (COD `transactionReference` normalization, `pending -> pending` idempotency, blocking `shipped -> cancelled`) at the service layer.
2. **Apply tightened least-privilege grants (`database/05_security/02_grant_privileges.sql`) and run `database/08_tests/security_tests.sql` as MySQL `root`**.
3. **Frontend wiring (Prompt 2)**: New additive DTO fields, `PATCH /api/reviews/:id`, `POST /api/admin/listings`, and `socketType`/`minCores`/`minVramGb` catalog filters are ready on the backend and documented in `backend-database-contract-baseline.md`.
