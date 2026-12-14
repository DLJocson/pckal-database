# Integration & End-to-End Test Results — Prompt 2

**Date:** 2026-12-14 · **DB:** MySQL 8.0.46 `pckal_db` @ 127.0.0.1:3306 · **Backend:** Express on :4000 (tsx watch) · **Frontend:** Vite/React (typecheck + build verified; no browser automation in repo)

---

## 1. Automated suites

| Suite | Command | Result |
|---|---|---|
| Backend Vitest (real MySQL, supertest) | `cd backend && npm.cmd test` | **85/85 PASS** — 6 files (auth 13, catalog 20, cart-checkout 10, orders-reviews 11, vendor 15, admin-reports 16) |
| Backend TypeScript build | `npm.cmd run build` | PASS |
| Frontend typecheck + production build | `cd frontend && npm.cmd run build` | PASS (`tsc` clean; vite build 1635 modules, 615.94 kB bundle) |
| Database SQL tests (Prompt 1) | `database/08_tests/*.sql` via Workbench | schema/constraint/business-rule/transaction PASS; security 43/43 PASS (after `REVOKE` + `GRANT LOCK TABLES` as root) |

## 2. Live API smoke tests (curl, real JWTs, real DB)

Seed accounts: `juan_dc` (customer), `pixelforge_rina` (vendor), `admin_marco` (admin) — password `Pckal#Demo2026`.

| Check | Result |
|---|---|
| `GET /api/health` | `{"status":"ok"}` — all 5 pools true |
| `POST /api/auth/login` ×3 | 200 + JWT; correct `roles`/`activeRole` per user |
| `GET /api/products?type=cpu&minCores=8&socketType=AM5` | 200, `total=6`, CPU specs + `offers[].vendorRating` populated |
| `GET /api/products?type=gpu&minVramGb=12` | 200, `total=12`, `gpu.vramCapacityGb` ≥ 12 |
| `GET /api/vendor/sales-summary` (vendor JWT) | 200 — `monthlySales`×3, `salesByProduct`×3 populated |
| `GET /api/vendor/orders` | 200 — 5 suborders with `orderId`/`orderDate`/`customerName`/`paymentStatus`/`paymentMethod` |
| `GET /api/vendor/inventory/1/transactions` | 200 — `balanceAfter` present (e.g. `balanceAfter:20`) |
| `GET /api/admin/vendors` | 200 — `avgSellerRating`, `sellerRatingCount` populated |
| `GET /api/admin/listings` | 200 — `effectivePrice`/`discountPerUnit`/`hasPromotion` populated (e.g. `CZ-MON-27GP850`: 17900 → 15215) |
| `POST /api/admin/listings` | 201 — created `vendorProductId=97` (`PCKAL-TEST-CONN-001`), verified persisted in list + Inventory row |
| `DELETE /api/admin/listings/97` | **409** `CONFLICT` — "Operation blocked because this record is referenced by existing data." (correct: initial restock transaction exists; FK RESTRICT) |
| `PATCH /api/reviews/14` (customer JWT) | 200 — rating/text updated, verified on `GET /api/orders/13` refetch, then restored to seed values |
| `PATCH /api/reviews/14` (admin JWT) | 403 `FORBIDDEN` — role guard enforced |

## 3. Defect regression check

FK-violation error mapping (`error-handler.middleware.ts`): before fix, `DELETE` of a referenced listing returned `409 "A record with the same unique value already exists."` (misleading — mysql2 errno 1217 was swallowed by the generic SQLSTATE-23000 branch). After fix: `409 "Operation blocked because this record is referenced by existing data."` ✅. Backend suite re-run after change: 85/85 PASS.

## 4. Data hygiene

- Test listing `PCKAL-TEST-CONN-001` (vp 97) and its inventory transaction were removed manually post-test; `Vendor_Products` count for id 97 = 0.
- Review 14 restored to seed values (`productRating=5`, original text).
- No seed/demo data modified; no credentials or secrets added to the repo.

## 5. Manual browser checklist (no E2E framework in repo)

Run `cd backend && npm run dev` + `cd frontend && npm run dev`, then verify:

- [ ] Login as customer → catalog shows seller ratings on product offers; spec filters (socket/cores/VRAM) narrow results and appear as chips
- [ ] Add to cart → checkout → order appears in Orders; order detail shows review button on completed+paid items
- [ ] Edit an existing review → stars/comment persist after reload
- [ ] Login as vendor → Sales page shows "Sales by month" and "Sales by product" tables; Fulfillment cards show Order #/customer/payment; Inventory history modal shows Balance column
- [ ] Login as admin → Listings page "New listing" creates a listing; price column shows promo effective price; Vendors page shows Seller rating column
- [ ] SQL trace drawer (`X-PCKAL-SQL-Trace`) still populates on API calls
