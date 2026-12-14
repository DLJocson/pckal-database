# Frontend ↔ Backend ↔ Database Connectivity Audit

**Scope:** End-to-end verification that frontend actions invoke backend operations, persist to MySQL 8.0.46 (`pckal_db`), and render returned results. Contract source of truth: `backend-database-contract-baseline.md`.
**Environment:** React 18 + TS + Vite (port 5173, `/api` proxy → `localhost:4000`), Express backend, five least-privilege mysql2 pools (`svc_pckal_*`).
**Date:** 2026-12-14

---

## 1. Connectivity Matrix

Legend: ✅ verified live · ◻️ covered by backend integration suite · ⚠️ defect found & fixed

### Auth & session

| Journey | Frontend | Backend route | DB | Status |
|---|---|---|---|---|
| Login | `authApi.login` → `LoginPage` | `POST /api/auth/login` | `Users`, `User_Roles`, `Roles`, `Vendors` | ✅ live login (`juan_dc`, `pixelforge_rina`, `admin_marco`) |
| Session restore | `AuthContext` → `authApi.me` on mount | `GET /api/auth/me` | same | ✅ JWT in `localStorage['pckal-token']`, live active-role check |
| Role switch | `WorkspaceSwitcherBanner`/`WorkspaceTabs` → `authApi.switchContext` | `POST /api/auth/switch-context` | same | ✅ 85/85 suite incl. role guards |
| Profile edit | `ProfilePage` → `usersApi.getMe/updateMe` | `GET/PATCH /api/users/me` | `Users` (`appPool`) | ◻️ suite + typecheck |
| Route guards | `RequireAuth`/`WorkspaceLayout` in `App.tsx` | `requireActiveRole` per router | — | ✅ role-scoped routers verified |

### Customer

| Journey | Frontend | Backend route | DB | Status |
|---|---|---|---|---|
| Browse/filter catalog | `CatalogPage` → `catalogApi.products` | `GET /api/products` | `Products`, `CPU/GPU_Specs`, `vw_*` | ✅ live: `type=cpu&minCores=8&socketType=AM5` → 6 rows; `type=gpu&minVramGb=12` → 12 rows |
| Product detail + offers | `ProductDetailPage` → `product`, `productOffers` | `GET /api/products/:id(/offers)` | catalog views | ✅ `OfferDto.vendorRating` now rendered via `OfferCard` |
| Compare | `ComparePage` → `catalogApi.compare` | `GET /api/products/compare` | same | ◻️ suite |
| Promotions | `PromotionsPage` → `catalogApi.promotions` | `GET /api/promotions` | `vw_active_promotions` | ◻️ suite |
| Cart add/update/remove | `CartPage`, `OfferCard`, `ProductCard` → `cartApi.*` | `GET/POST/PATCH/DELETE /api/cart*` | `Shopping_Carts`, `Cart_Items`, `Inventory` (`FOR UPDATE`) | ◻️ suite (10 tests) |
| Checkout | `CheckoutPage` → `checkoutApi.checkout` | `POST /api/checkout` → `sp_checkout_cart` | orders/payments/shipments/inventory txns | ◻️ suite |
| Order history/detail | `OrdersPage`, `OrderDetailPage` → `ordersApi.*` | `GET /api/orders(/:id)` | `Orders`, `Payments`, `Vendor_Orders`, `Shipments` | ✅ live: 8 orders returned for `juan_dc` |
| Write/edit review | `OrderDetailPage` `ReviewModal` → `reviewsApi.create/update` | `POST /api/order-items/:id/reviews`, `PATCH /api/reviews/:id` | `Reviews` | ✅ live PATCH persisted & verified; restored afterwards |

### Vendor

| Journey | Frontend | Backend route | DB | Status |
|---|---|---|---|---|
| Dashboard/profile | `VendorDashboardPage`, `VendorStorefrontWorkspace` → `vendorApi.getMe/updateMe` | `GET/PATCH /api/vendor/me` | `Vendors` | ◻️ suite |
| Listings CRUD | `VendorListingsPage` → `vendorApi.listings.*` | `/api/vendor/listings*` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory` | ◻️ suite |
| Inventory adjust + ledger | `VendorInventoryPage` → `inventory`, `inventoryTransactions`, `adjustInventory` | `/api/vendor/inventory*` | `Inventory`, `Inventory_Transactions` | ✅ live: `balanceAfter` present on transactions |
| Fulfillment | `VendorFulfillmentPage` → `orders`, `updateOrderStatus`, `shipments`, `updateShipment` | `/api/vendor/orders*` | `Vendor_Orders`, `Orders`, `Payments`, `Shipments` | ✅ live: `orderId`/`customerName`/`paymentStatus`/`paymentMethod` returned & rendered |
| Promotions | `VendorPromotionsPage` → `vendorApi.promotions.*` | `/api/vendor/promotions*` | `Promotions` + overlap triggers | ◻️ suite |
| Sales analytics | `VendorSalesPage` → `vendorApi.salesSummary` | `GET /api/vendor/sales-summary` | `vw_vendor_sales_summary` et al. | ✅ live: `monthlySales` (3 rows) & `salesByProduct` (3 rows) returned & rendered |
| Ratings | `VendorRatingsPage` → `vendorApi.getMe`, `salesSummary`, `catalogApi.vendorReviews` | `/api/vendor/me`, `/api/vendor/sales-summary`, `/api/vendors/:id/reviews` | `vw_vendor_ratings`, `Reviews` | ◻️ suite |
| Storefront | `VendorStorefrontPage` → `catalogApi.storefront`, `vendorReviews` | `/api/vendors/:id/storefront`, `/reviews` | storefront views | ✅ live offer ratings |

### Admin

| Journey | Frontend | Backend route | DB | Status |
|---|---|---|---|---|
| Users/Vendors/Categories/Products CRUD | `Admin*Page` → `adminApi.*` | `/api/admin/*` | respective tables | ◻️ suite (16 tests) |
| Listing oversight + create | `AdminListingsPage` → `adminApi.listings.*` | `GET/POST/PATCH/DELETE /api/admin/listings*` | `Vendor_Products`, `Inventory`, `sp_adjust_inventory` | ✅ live: POST created vp 97 (verified in list), DELETE correctly blocked 409 (FK RESTRICT on transaction history), test row cleaned |
| Reports + CSV | `AdminReportsPage` → `adminApi.reports.*` | `/api/admin/reports/:name(.csv)` | 11 allowlisted reports | ◻️ suite |
| Vendor ratings column | `AdminVendorsPage` | `GET /api/admin/vendors` | `vw_vendor_ratings` | ✅ live: `avgSellerRating`/`sellerRatingCount` returned & rendered |
| Product spec prefill | `AdminProductsPage` edit modal | `GET /api/admin/products/:id` | `CPU/GPU_Specifications` | ✅ switched from `catalogApi.product` to embedded `cpu`/`gpu` on `AdminProductDto` |
| Effective pricing | `AdminListingsPage` price column | `GET /api/admin/listings` | `vw_vendor_listing_pricing` | ✅ live: `effectivePrice`/`discountPerUnit`/`hasPromotion` returned & rendered |

---

## 2. Defects Found & Fixed (Prompt 2)

| # | Layer | Defect | Fix |
|---|---|---|---|
| 1 | Frontend types | `api.types.ts` missing all Prompt-1 additive DTO fields (`OfferDto.vendorRating`, `VendorOrderDto` order/customer/payment metadata, `InventoryTransactionDto.balanceAfter`, `VendorSalesSummaryDto.monthlySales`/`salesByProduct`, `AdminVendorDto` ratings, `AdminProductDto.cpu`/`gpu`, `AdminListingDto` effective pricing, `UpdateReviewRequest`) | Mirrored exact backend shapes in `frontend/src/types/api.types.ts` |
| 2 | Frontend API | `ProductQuery` lacked `socketType`/`minCores`/`minVramGb`; `reviewsApi.update` and `adminApi.listings.create` missing | Added to `api-endpoints.ts` |
| 3 | Frontend UI | `OfferCard` accepted `vendorRating` prop but no caller passed it; `offer.vendorRating` unused | `OfferCard` now falls back to `offer.vendorRating` — product detail & storefront show seller ratings automatically |
| 4 | Frontend UI | Catalog had no spec filters | Added debounced Socket / Min cores / Min VRAM inputs + URL params + filter chips in `CatalogPage` |
| 5 | Frontend UI | `balanceAfter`, vendor order metadata, `monthlySales`/`salesByProduct`, admin vendor ratings, admin listing effective price, admin listing create, review edit — all backend capabilities unwired | Wired in `VendorInventoryPage`, `VendorFulfillmentPage`, `VendorSalesPage`, `AdminVendorsPage`, `AdminListingsPage` (new `CreateListingModal`), `OrderDetailPage` (edit mode in `ReviewModal` via `PATCH /api/reviews/:id`), `AdminProductsPage` (embedded specs) |
| 6 | **Backend** | `error-handler.middleware.ts`: FK violations (mysql2 errno **1216/1217**, SQLSTATE 23000) were swallowed by the generic `sqlState === '23000'` branch checked first → wrong "duplicate unique value" message; the 1451/1452 branch was dead code | Reordered: FK errno checks (1451/1452/1216/1217) now run before generic 23000; verified live — DELETE of referenced listing now returns "Operation blocked because this record is referenced by existing data." |

## 3. Verified Live (real MySQL persistence)

- `GET /api/health` → all 5 pools `true`.
- Login ×3 roles → JWTs issued; `/api/auth/me` shape matches `AuthMeResponse`.
- Catalog spec filters return correctly filtered, spec-enriched `ProductDto[]` with `vendorRating` on offers.
- `GET /api/vendor/sales-summary` → `monthlySales`/`salesByProduct` populated from real order data.
- `GET /api/vendor/orders` → `orderId`, `orderDate`, `customerName`, `paymentStatus`, `paymentMethod` populated.
- `GET /api/vendor/inventory/:id/transactions` → `balanceAfter` populated.
- `GET /api/admin/vendors` → `avgSellerRating`/`sellerRatingCount` populated.
- `GET /api/admin/listings` → `effectivePrice`/`discountPerUnit`/`hasPromotion` populated.
- `POST /api/admin/listings` → 201, `vendorProductId=97`, persisted & visible in list; Inventory row + initial `restock` transaction created; DELETE correctly refused (409, referenced by `Inventory_Transactions`) — cleaned manually afterwards.
- `PATCH /api/reviews/14` → 200, change persisted on refetch, restored to seed values; admin token correctly 403.

## 4. Remaining Limitations

- **No browser E2E framework** exists in the repo (no Playwright/Cypress). Frontend↔backend verification was done via typecheck + production build + live authenticated API smoke tests covering every new/changed contract point. A manual browser checklist is in `integration-test-results.md`.
- Frontend has no unit-test runner; `npm run build` (tsc + vite) is the only automated frontend gate.
- `ShipmentDto` intentionally remains snake_case (normalized by `normalizeShipment()`); unchanged.
