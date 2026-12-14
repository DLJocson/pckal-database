# PCKAL Development & Test Sample Data Inventory

> **CRITICAL WARNING:** This sample dataset is strictly for **disposable local development and test databases (`pckal_db`) ONLY**. **NEVER** execute seed scripts against a production or user-data database.

---

## 1. Seed Mechanism & File Paths

- **Master Idempotent Seed Script:** `database/02_sample_data/run_all/00_seed_all_sample_data.sql`
- **Modular Numbered Parts (kept 1:1 with master script):**
  1. `database/02_sample_data/parts/01_roles.sql`
  2. `database/02_sample_data/parts/02_categories.sql`
  3. `database/02_sample_data/parts/03_users_and_vendors.sql`
  4. `database/02_sample_data/parts/04_products_and_specs.sql`
  5. `database/02_sample_data/parts/05_vendor_listings_and_inventory.sql`
  6. `database/02_sample_data/parts/06_promotions_and_carts.sql`
  7. `database/02_sample_data/parts/07_orders_and_transactions.sql`
- **Verification & Execution Docs:**
  - `database/02_sample_data/execution_order.md`
  - `database/02_sample_data/verification/00_check_schema_ready.sql`
  - `database/02_sample_data/verification/01_verify_row_counts.sql`
  - `database/02_sample_data/verification/02_verify_referential_integrity.sql`

---

## 2. Execution Prerequisites & Command

### Prerequisites
1. Local disposable MySQL 8.0+ database `pckal_db` initialized with `database/01_schema/` (20 tables) and `database/04_programmability/` (functions, procedures, triggers, views).
2. Confirm schema readiness via `database/02_sample_data/verification/00_check_schema_ready.sql`.

### Execution Command (PowerShell — Disposable Dev/Test DB Only)
```powershell
$env:MYSQL_PWD = 'Pckal_Dba_Test#2026'
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
Get-Content database/02_sample_data/run_all/00_seed_all_sample_data.sql -Raw | & $mysql -h 127.0.0.1 -P 3306 -u dba_pckal pckal_db
Get-Content database/02_sample_data/verification/01_verify_row_counts.sql -Raw | & $mysql -h 127.0.0.1 -P 3306 -u dba_pckal pckal_db
Get-Content database/02_sample_data/verification/02_verify_referential_integrity.sql -Raw | & $mysql -h 127.0.0.1 -P 3306 -u dba_pckal pckal_db
Remove-Item Env:MYSQL_PWD
```

All inserts use either `ON DUPLICATE KEY UPDATE` or `INSERT INTO ... SELECT ... WHERE NOT EXISTS` so re-running `00_seed_all_sample_data.sql` is idempotent and does not trigger duplicate rows or double-counted stock.

---

## 3. Verified Per-Entity Row Counts (Total: 1,044 Rows)

| Table | Baseline | Final Seeded Count | Coverage Notes |
|---|---:|---:|---|
| `Roles` | 3 | **3** | Reference table (`customer`, `vendor`, `administrator`) |
| `Categories` | 10 | **14** | 2 parent categories + 12 child categories (`Motherboards`, `Memory (RAM)`, `PC Cases`, `Headsets & Audio` added) |
| `Users` | 19 | **48** | 1 admin (`admin_marco`), 15 vendor owners (3 dual-role), 32 customers (`active`, `suspended`, `deactivated`); users `20..48` have unique synthetic non-shared bcrypt hashes |
| `User_Roles` | 20 | **51** | Role assignments across 48 users; no extra admin accounts added |
| `Vendors` | 10 | **15** | 14 active storefronts + 1 suspended storefront (`vendor_id = 15`, `LegacyParts PH`) |
| `Products` | 27 | **50** | 16 CPUs, 16 GPUs, 18 other components/peripherals (`product_id = 27` remains unlisted for safe DELETE tests) |
| `CPU_Specifications` | 10 | **16** | Sockets `AM4`, `AM5`, `LGA1700`, `LGA1851`; 6–24 cores |
| `GPU_Specifications` | 10 | **16** | `GDDR6`, `GDDR6X`, `GDDR7`; 8–32 GB VRAM |
| `Vendor_Products` | 36 | **80** | Multi-vendor competing offers at different prices; `active`, `inactive`, `discontinued` statuses |
| `Inventory` | 36 | **80** | Healthy, low-stock (`1..threshold`), and out-of-stock (`0`) listings |
| `Inventory_Transactions` | 65 | **191** | Chronological `restock`, `sale_deduction`, `return`, and `adjustment` ledger; 100% reconciled with `Inventory.quantity_on_hand` |
| `Promotions` | 10 | **42** | 10 fixed baseline promos + 32 relative-date (`CURDATE()`) promos: active (~15 live), upcoming (9), expired (9+); zero overlaps |
| `Shopping_Carts` | 10 | **26** | Active, checked-out, and abandoned carts (`user_id = 9` kept without active cart for `transaction_tests.sql`) |
| `Cart_Items` | 19 | **45** | Active and historical cart line items |
| `Orders` | 13 | **45** | Single-vendor and multi-vendor orders across `Aug–Dec 2026` (`completed`, `processing`, `pending`, `cancelled`) |
| `Vendor_Orders` | 17 | **69** | Per-vendor suborders across all 5 statuses (`pending`, `processing`, `shipped`, `completed`, `cancelled`) |
| `Order_Items` | 25 | **92** | Regular and promotional-discounted line items |
| `Payments` | 13 | **45** | `simulated_card`, `simulated_ewallet`, `cash_on_delivery` (`succeeded`, `pending`, `failed`); totals match `fn_calculate_order_total` |
| `Shipments` | 16 | **68** | `pending`, `packed`, `shipped`, `delivered`, `cancelled` shipments |
| `Reviews` | 14 | **48** | Verified-buyer reviews (`product_rating` 2–5, varied `seller_rating` including `NULL`) strictly on completed + paid items; 21 completed items left unreviewed |
| **Total** | **383** | **1,044** | Verified twice via idempotent re-run (`20/20 PASS`) |

---

## 4. Verification Summary

- `01_verify_row_counts.sql`: **20/20 tables PASS**, total **1,044 PASS**.
- `02_verify_referential_integrity.sql`: **27/27 diagnostic checks = 0** (zero FK orphans, zero inventory ledger reconciliation mismatches, zero non-failed payment amount mismatches, zero ineligible reviews, zero overlapping promotions).
- All **9 views** (`vw_product_catalog`: 81, `vw_vendor_listing_pricing`: 80, `vw_active_promotions`: 15, `vw_low_stock_inventory`: 25, `vw_product_ratings`: 50, `vw_vendor_ratings`: 15, `vw_best_selling_products`: 50, `vw_monthly_sales`: 5, `vw_vendor_sales_summary`: 15) and all **11 Admin Reports** return populated, coherent rows.
- *Validation scope:* Database-level and backend API integration validation performed; interactive browser UI inspection is deferred to Prompt 2.
