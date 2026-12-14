/*
    File: frontend/src/data/databaseReference.ts
    Target Object(s): Static read-only reference catalog derived from database/01_schema, database/03_queries, database/04_programmability, and database/05_security
    Description: Authoritative frontend reference for pckal_db objects (20 tables, 9 views, 3 procedures, 2 functions, 3 triggers), MySQL least-privilege roles/grants (05_security), and curated verbatim SQL examples (03_queries, 04_programmability, 05_security).
    Prerequisites: Verified against repository SQL files under database/
*/

import type { ReportName } from '../types/api.types';

export type DbObjectKind = 'TABLE' | 'VIEW' | 'PROCEDURE' | 'FUNCTION' | 'TRIGGER';

export interface DbObjectReference {
  name: string;
  kind: DbObjectKind;
  sourceFile: string;
  purpose: string;
  details: string;
  frontendModules: string[];
  operation: string;
  sqlKind: 'Schema DDL' | 'View Definition' | 'Routine Signature & Call' | 'Trigger Definition';
  sampleSql: string;
}

export interface MySqlRoleReference {
  roleName: string;
  serviceAccount: string;
  purpose: string;
  schemaGrants: string;
  tableGrants: string;
  routineGrants: string;
  ddlAllowed: boolean;
}

export interface CuratedSqlExample {
  id: string;
  title: string;
  category: 'Joins & Subqueries' | 'Catalog Search' | 'Sales Reports' | 'Inventory & Ledger' | 'Ratings' | 'Concurrency & Security';
  sourceFile: string;
  purpose: string;
  sql: string;
  relatedReport?: ReportName;
}

export const DB_OBJECT_REFERENCES: DbObjectReference[] = [
  // -------------------- 20 Base Tables (database/01_schema/) --------------------
  {
    name: 'Users',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/a_identity_and_access/01_users.sql',
    purpose: 'Stores customer, vendor-account owner, and administrator account credentials and contact details.',
    details: 'PK: user_id (AUTO_INCREMENT). UNIQUE(username) [uq_users_username], UNIQUE(email) [uq_users_email]. account_status ENUM(active, suspended, deactivated).',
    frontendModules: ['LoginPage', 'ProfilePage', 'AdminUsersPage'],
    operation: 'Authentication, profile self-service, and admin account governance.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20) NULL,
    default_shipping_address VARCHAR(255) NULL,
    account_status ENUM('active','suspended','deactivated') NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
  },
  {
    name: 'Roles',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/a_identity_and_access/02_roles.sql',
    purpose: 'Defines the three application-level RBAC roles assigned through User_Roles.',
    details: "PK: role_id. UNIQUE(role_name) [uq_roles_role_name]. CHECK (role_name IN ('customer', 'vendor', 'administrator')).",
    frontendModules: ['AppNavbar', 'WorkspaceSwitcherBanner', 'AdminUsersPage'],
    operation: 'Application role definitions and active role context switching.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Roles (
    role_id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(30) NOT NULL UNIQUE,
    description VARCHAR(255) NULL,
    CONSTRAINT chk_roles_role_name CHECK (role_name IN ('customer', 'vendor', 'administrator'))
);`,
  },
  {
    name: 'User_Roles',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/a_identity_and_access/03_user_roles.sql',
    purpose: 'Many-to-many junction table associating users with one or more application roles.',
    details: 'PK: user_role_id. UNIQUE(user_id, role_id). FK user_id -> Users(user_id) ON DELETE CASCADE, FK role_id -> Roles(role_id) ON DELETE RESTRICT.',
    frontendModules: ['WorkspaceSwitcherBanner', 'AdminUsersPage', 'ProfilePage'],
    operation: 'Dual-role switching (/auth/switch-context) and admin role assignment.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT u.user_id, u.username, r.role_name
FROM Users u
JOIN User_Roles ur ON ur.user_id = u.user_id
JOIN Roles r ON r.role_id = ur.role_id
ORDER BY u.user_id, r.role_name;`,
  },
  {
    name: 'Vendors',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/a_identity_and_access/04_vendors.sql',
    purpose: 'Stores seller storefront profile linked 1:1 to a user account.',
    details: 'PK: vendor_id. UNIQUE(user_id) [uq_vendors_user_id], UNIQUE(store_name) [uq_vendors_store_name]. FK user_id -> Users(user_id) ON DELETE RESTRICT.',
    frontendModules: ['VendorDashboardPage', 'VendorStorefrontPage', 'AdminVendorsPage'],
    operation: 'Storefront profile management, store pages, and admin vendor lifecycle.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Vendors (
    vendor_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    store_name VARCHAR(100) NOT NULL UNIQUE,
    store_description TEXT NULL,
    business_address VARCHAR(255) NULL,
    contact_number VARCHAR(20) NULL,
    account_status ENUM('active','suspended','deactivated') NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
  },
  {
    name: 'Categories',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/b_product_catalog/05_categories.sql',
    purpose: 'Maintains product classifications with optional self-referencing parent-child hierarchy.',
    details: 'PK: category_id. UNIQUE(category_name). Self-FK parent_category_id -> Categories(category_id) ON DELETE RESTRICT.',
    frontendModules: ['CatalogPage', 'AdminCategoriesPage'],
    operation: 'Hierarchical catalog sidebar filtering and admin category management.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT c.category_id, c.category_name, p.category_name AS parent_category
FROM Categories c
LEFT JOIN Categories p ON p.category_id = c.parent_category_id
ORDER BY COALESCE(p.category_name, c.category_name), c.category_name;`,
  },
  {
    name: 'Products',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/b_product_catalog/06_products.sql',
    purpose: 'Stores shared catalog product definitions independently of vendor listings, prices, and stock.',
    details: 'PK: product_id. FK category_id -> Categories(category_id) ON DELETE RESTRICT. Columns: product_name, brand, model_number, variant, description.',
    frontendModules: ['CatalogPage', 'ProductDetailPage', 'AdminProductsPage'],
    operation: 'Shared marketplace catalog and product creation/editing.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Products (
    product_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    brand VARCHAR(50) NOT NULL,
    model_number VARCHAR(50) NULL,
    variant VARCHAR(100) NULL,
    description TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
  },
  {
    name: 'CPU_Specifications',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/b_product_catalog/07_cpu_specifications.sql',
    purpose: '1:1 subtype table storing structured technical specifications for CPU products.',
    details: 'PK/FK: product_id -> Products(product_id) ON DELETE CASCADE. CHECK core_count > 0, thread_count > 0, base_clock_ghz > 0, boost_clock_ghz >= base_clock_ghz, tdp_watts >= 0.',
    frontendModules: ['ProductDetailPage', 'ComparePage', 'AdminProductsPage'],
    operation: 'CPU specification rendering, side-by-side CPU comparison, and admin CPU editing.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE CPU_Specifications (
    product_id INT PRIMARY KEY,
    socket_type VARCHAR(30) NOT NULL,
    core_count SMALLINT NOT NULL,
    thread_count SMALLINT NOT NULL,
    base_clock_ghz DECIMAL(4,2) NOT NULL,
    boost_clock_ghz DECIMAL(4,2) NULL,
    tdp_watts SMALLINT NOT NULL
);`,
  },
  {
    name: 'GPU_Specifications',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/b_product_catalog/08_gpu_specifications.sql',
    purpose: '1:1 subtype table storing structured technical specifications for GPU products.',
    details: 'PK/FK: product_id -> Products(product_id) ON DELETE CASCADE. CHECK vram_capacity_gb > 0, tdp_watts IS NULL OR tdp_watts >= 0.',
    frontendModules: ['ProductDetailPage', 'ComparePage', 'AdminProductsPage'],
    operation: 'GPU specification rendering, side-by-side GPU comparison, and admin GPU editing.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE GPU_Specifications (
    product_id INT PRIMARY KEY,
    chipset VARCHAR(50) NOT NULL,
    vram_capacity_gb SMALLINT NOT NULL,
    memory_type VARCHAR(20) NOT NULL,
    interface VARCHAR(30) NOT NULL,
    tdp_watts SMALLINT NULL
);`,
  },
  {
    name: 'Vendor_Products',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/c_vendor_listings_inventory/09_vendor_products.sql',
    purpose: 'Vendor-specific listing of a shared catalog product with seller SKU, regular price, and listing status.',
    details: 'PK: vendor_product_id. UNIQUE(vendor_id, product_id), UNIQUE(vendor_id, seller_sku). CHECK(price >= 0). Status ENUM(active, inactive, discontinued).',
    frontendModules: ['VendorListingsPage', 'AdminListingsPage', 'OfferCard'],
    operation: 'Vendor listing CRUD, quick activate/deactivate, inline pricing, and admin listing oversight.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Vendor_Products (
    vendor_product_id INT AUTO_INCREMENT PRIMARY KEY,
    vendor_id INT NOT NULL,
    product_id INT NOT NULL,
    seller_sku VARCHAR(50) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    listing_status ENUM('active','inactive','discontinued') NOT NULL DEFAULT 'active',
    listed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
  },
  {
    name: 'Inventory',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/c_vendor_listings_inventory/10_inventory.sql',
    purpose: '1:1 current stock balance and low-stock alert threshold per vendor listing.',
    details: 'PK/FK: vendor_product_id -> Vendor_Products(vendor_product_id) ON DELETE CASCADE. CHECK(quantity_on_hand >= 0 AND low_stock_threshold >= 0).',
    frontendModules: ['VendorInventoryPage', 'VendorListingsPage', 'StockBadge'],
    operation: 'Live stock levels updated exclusively via trigger on Inventory_Transactions.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Inventory (
    vendor_product_id INT PRIMARY KEY,
    quantity_on_hand INT NOT NULL DEFAULT 0,
    low_stock_threshold INT NOT NULL DEFAULT 5,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);`,
  },
  {
    name: 'Inventory_Transactions',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/c_vendor_listings_inventory/11_inventory_transactions.sql',
    purpose: 'Append-only ledger recording restocks, sales deductions, returns, and manual stock adjustments.',
    details: "PK: inventory_transaction_id. ENUM('restock','sale_deduction','adjustment','return') with sign-enforcing CHECK constraint.",
    frontendModules: ['VendorInventoryPage', 'VendorFulfillmentPage'],
    operation: 'Audit ledger modal, sp_adjust_inventory inserts, sp_checkout_cart deductions, and cancellation returns.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT inventory_transaction_id, transaction_type, quantity_change, reason, transaction_date
FROM Inventory_Transactions
WHERE vendor_product_id = 12
ORDER BY transaction_date DESC, inventory_transaction_id DESC;`,
  },
  {
    name: 'Promotions',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/d_promotions_and_carts/12_promotions.sql',
    purpose: 'Time-bounded fixed-amount or percentage discounts for individual vendor listings.',
    details: 'PK: promotion_id. CHECK(discount_value > 0 AND (discount_type <> "percentage" OR discount_value <= 100)), CHECK(end_date >= start_date).',
    frontendModules: ['VendorPromotionsPage', 'PromotionsPage'],
    operation: 'Vendor promotion CRUD guarded by non-overlap triggers.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Promotions (
    promotion_id INT AUTO_INCREMENT PRIMARY KEY,
    vendor_product_id INT NOT NULL,
    discount_type ENUM('fixed_amount','percentage') NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL
);`,
  },
  {
    name: 'Shopping_Carts',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/d_promotions_and_carts/13_shopping_carts.sql',
    purpose: 'Customer shopping cart records supporting active/checked_out/abandoned lifecycle.',
    details: "PK: cart_id. Generated column active_user_id = IF(cart_status='active', user_id, NULL) with UNIQUE(active_user_id) enforcing at most one active cart per user.",
    frontendModules: ['CartPage', 'CheckoutPage', 'AppNavbar'],
    operation: 'Active cart lookup and atomic transition to checked_out inside sp_checkout_cart.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Shopping_Carts (
    cart_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    cart_status ENUM('active','checked_out','abandoned') NOT NULL DEFAULT 'active',
    active_user_id INT GENERATED ALWAYS AS (IF(cart_status = 'active', user_id, NULL)) VIRTUAL,
    UNIQUE KEY uq_shopping_carts_active_user (active_user_id)
);`,
  },
  {
    name: 'Cart_Items',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/d_promotions_and_carts/14_cart_items.sql',
    purpose: 'Vendor listings and quantities currently selected inside a shopping cart.',
    details: 'PK: cart_item_id. UNIQUE(cart_id, vendor_product_id). CHECK(quantity > 0). FK cart_id ON DELETE CASCADE.',
    frontendModules: ['CartPage', 'OfferCard', 'PromotionsPage'],
    operation: 'Add/update/remove cart items via /api/cart/items.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT ci.cart_item_id, ci.vendor_product_id, ci.quantity, ci.added_at
FROM Cart_Items ci
JOIN Shopping_Carts sc ON sc.cart_id = ci.cart_id
WHERE sc.cart_status = 'active';`,
  },
  {
    name: 'Orders',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/15_orders.sql',
    purpose: 'Parent customer checkout transaction capturing shipping address, timestamps, and overall order status.',
    details: "PK: order_id (BIGINT). order_status ENUM('pending','processing','completed','cancelled'). FK user_id -> Users(user_id) ON DELETE RESTRICT.",
    frontendModules: ['CheckoutPage', 'OrdersPage', 'OrderDetailPage'],
    operation: 'Order creation via sp_checkout_cart and customer order history.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Orders (
    order_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    shipping_address VARCHAR(255) NOT NULL,
    order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completion_date DATETIME NULL,
    order_status ENUM('pending','processing','completed','cancelled') NOT NULL DEFAULT 'pending'
);`,
  },
  {
    name: 'Vendor_Orders',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/16_vendor_orders.sql',
    purpose: 'Splits a multi-vendor customer order into seller-specific fulfillment suborders.',
    details: "PK: vendor_order_id. UNIQUE(order_id, vendor_id). vendor_order_status ENUM('pending','processing','shipped','completed','cancelled').",
    frontendModules: ['VendorDashboardPage', 'VendorFulfillmentPage', 'OrderDetailPage'],
    operation: 'Per-vendor suborder fulfillment workflow and multi-vendor order reporting.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT o.order_id, COUNT(vo.vendor_order_id) AS vendor_count
FROM Orders o
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
GROUP BY o.order_id
HAVING COUNT(vo.vendor_order_id) > 1;`,
  },
  {
    name: 'Order_Items',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/17_order_items.sql',
    purpose: 'Purchased line items freezing purchase-time unit price and applied per-unit promotional discount.',
    details: 'PK: order_item_id. CHECK(quantity > 0 AND unit_price_before_discount >= 0 AND discount_applied_per_unit BETWEEN 0 AND unit_price_before_discount).',
    frontendModules: ['OrderDetailPage', 'VendorFulfillmentPage', 'AdminReportsPage'],
    operation: 'Historical purchase snapshots and fn_calculate_order_total summation.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT order_item_id, vendor_order_id, quantity,
       unit_price_before_discount, discount_applied_per_unit
FROM Order_Items
ORDER BY order_item_id DESC;`,
  },
  {
    name: 'Payments',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/18_payments.sql',
    purpose: 'Stores one simulated payment record per parent customer order.',
    details: "PK: payment_id. UNIQUE(order_id). payment_method ENUM('simulated_card','simulated_ewallet','cash_on_delivery'). payment_status ENUM('pending','succeeded','failed').",
    frontendModules: ['CheckoutPage', 'OrdersPage', 'OrderDetailPage'],
    operation: 'Checkout payment capture and COD settlement upon suborder completion.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Payments (
    payment_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE,
    payment_method ENUM('simulated_card','simulated_ewallet','cash_on_delivery') NOT NULL,
    transaction_reference VARCHAR(100) NULL,
    amount_paid DECIMAL(10,2) NOT NULL,
    payment_status ENUM('pending','succeeded','failed') NOT NULL DEFAULT 'pending',
    paid_at DATETIME NULL
);`,
  },
  {
    name: 'Shipments',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/19_shipments.sql',
    purpose: 'Tracks carrier, tracking number, status, and shipped/delivered timestamps per vendor suborder.',
    details: "PK: shipment_id. shipment_status ENUM('pending','packed','shipped','delivered','returned','cancelled'). FK vendor_order_id -> Vendor_Orders.",
    frontendModules: ['VendorFulfillmentPage', 'OrderDetailPage'],
    operation: 'Automatic status sync in sp_update_vendor_order_status and PATCH tracking updates.',
    sqlKind: 'Schema DDL',
    sampleSql: `SELECT shipment_id, vendor_order_id, shipment_status,
       carrier_name, tracking_number, shipped_at, delivered_at
FROM Shipments
ORDER BY shipment_id DESC;`,
  },
  {
    name: 'Reviews',
    kind: 'TABLE',
    sourceFile: 'database/01_schema/e_orders_and_fulfillment/20_reviews.sql',
    purpose: 'Verified purchase reviews storing required product rating (1–5) and optional seller rating (1–5) per order item.',
    details: 'PK: review_id. UNIQUE(order_item_id). CHECK(product_rating BETWEEN 1 AND 5 AND (seller_rating IS NULL OR seller_rating BETWEEN 1 AND 5)).',
    frontendModules: ['ProductDetailPage', 'OrderDetailPage', 'VendorRatingsPage'],
    operation: 'Verified buyer review creation on completed, paid order items.',
    sqlKind: 'Schema DDL',
    sampleSql: `CREATE TABLE Reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id BIGINT NOT NULL UNIQUE,
    product_rating TINYINT NOT NULL,
    seller_rating TINYINT NULL,
    review_text TEXT NULL,
    reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`,
  },

  // -------------------- 9 Views (database/04_programmability/views/) --------------------
  {
    name: 'vw_product_catalog',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_product_catalog.sql',
    purpose: 'Unified catalog combining products, parent/leaf categories, optional CPU/GPU specs, vendor listings, and inventory.',
    details: 'Sources: Products, Categories (c & pc), CPU_Specifications, GPU_Specifications, Vendor_Products, Vendors, Inventory.',
    frontendModules: ['CatalogPage', 'ProductDetailPage', 'ComparePage'],
    operation: 'Product discovery, detail specs, and hardware comparison.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_product_catalog AS
SELECT p.product_id, p.product_name, p.brand, c.category_name,
       pc.category_name AS parent_category_name,
       cpu.socket_type, cpu.core_count, gpu.chipset AS gpu_chipset,
       gpu.vram_capacity_gb, vp.vendor_product_id, v.store_name AS vendor_name,
       vp.price AS regular_price, COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand
FROM Products p
JOIN Categories c ON c.category_id = p.category_id
LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
LEFT JOIN Vendor_Products vp ON vp.product_id = p.product_id
LEFT JOIN Vendors v ON v.vendor_id = vp.vendor_id
LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id;`,
  },
  {
    name: 'vw_vendor_listing_pricing',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_vendor_listing_pricing.sql',
    purpose: 'Computes each vendor listing regular price, active promotion discount, and effective price as of CURDATE().',
    details: 'Sources: Vendor_Products, Products, Vendors, Inventory, Promotions + fn_calculate_promotional_price().',
    frontendModules: ['ProductDetailPage', 'VendorStorefrontPage', 'VendorListingsPage'],
    operation: 'Live offer pricing and vendor storefront display.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_vendor_listing_pricing AS
SELECT vp.vendor_product_id, v.store_name AS vendor_name, p.product_name,
       vp.price AS regular_price, promo.discount_type, promo.discount_value,
       ROUND(vp.price - COALESCE(fn_calculate_promotional_price(vp.vendor_product_id, CURDATE()), vp.price), 2) AS discount_per_unit,
       COALESCE(fn_calculate_promotional_price(vp.vendor_product_id, CURDATE()), vp.price) AS effective_price
FROM Vendor_Products vp
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v ON v.vendor_id = vp.vendor_id
LEFT JOIN Promotions promo ON promo.vendor_product_id = vp.vendor_product_id
       AND CURDATE() BETWEEN promo.start_date AND promo.end_date;`,
  },
  {
    name: 'vw_active_promotions',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_active_promotions.sql',
    purpose: 'Lists all currently active promotions for active vendor listings and active storefronts.',
    details: 'Sources: Promotions, Vendor_Products, Products, Vendors + derived fn_calculate_promotional_price().',
    frontendModules: ['PromotionsPage', 'VendorPromotionsPage'],
    operation: 'Public Deals / Promotions page and active deal discovery.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_active_promotions AS
SELECT pr.promotion_id, pr.vendor_product_id, v.store_name AS vendor_name,
       p.product_name, pr.discount_type, pr.discount_value,
       vp.price AS regular_price, pricing.promotional_price,
       ROUND(vp.price - pricing.promotional_price, 2) AS savings_per_unit
FROM Promotions pr
JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v ON v.vendor_id = vp.vendor_id
JOIN (
    SELECT vp2.vendor_product_id,
           fn_calculate_promotional_price(vp2.vendor_product_id, CURDATE()) AS promotional_price
    FROM Vendor_Products vp2
) pricing ON pricing.vendor_product_id = vp.vendor_product_id
WHERE CURDATE() BETWEEN pr.start_date AND pr.end_date
  AND vp.listing_status = 'active' AND v.account_status = 'active';`,
  },
  {
    name: 'vw_low_stock_inventory',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_low_stock_inventory.sql',
    purpose: 'Flags listings where quantity_on_hand <= low_stock_threshold and classifies out_of_stock vs low_stock.',
    details: 'Sources: Inventory, Vendor_Products, Vendors, Products, Categories.',
    frontendModules: ['VendorDashboardPage', 'VendorInventoryPage', 'AdminReportsPage'],
    operation: 'Vendor stock-alert queues and Admin low-stock reporting.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_low_stock_inventory AS
SELECT inv.vendor_product_id, v.store_name AS vendor_name, p.product_name,
       c.category_name, vp.seller_sku, inv.quantity_on_hand, inv.low_stock_threshold,
       (inv.low_stock_threshold - inv.quantity_on_hand) AS units_below_threshold,
       CASE WHEN inv.quantity_on_hand = 0 THEN 'out_of_stock' ELSE 'low_stock' END AS stock_alert_status
FROM Inventory inv
JOIN Vendor_Products vp ON vp.vendor_product_id = inv.vendor_product_id
JOIN Vendors v ON v.vendor_id = vp.vendor_id
JOIN Products p ON p.product_id = vp.product_id
JOIN Categories c ON c.category_id = p.category_id
WHERE inv.quantity_on_hand <= inv.low_stock_threshold;`,
  },
  {
    name: 'vw_product_ratings',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_product_ratings.sql',
    purpose: 'Aggregates verified review_count and average product_rating across all vendors carrying a product.',
    details: 'Sources: Products, Categories, Vendor_Products, Order_Items, Reviews.',
    frontendModules: ['ProductDetailPage', 'AdminReportsPage'],
    operation: 'Product rating summary and Admin product-ratings report.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_product_ratings AS
SELECT p.product_id, p.product_name, p.brand, c.category_name,
       COUNT(r.review_id) AS review_count,
       ROUND(AVG(r.product_rating), 2) AS avg_product_rating
FROM Products p
JOIN Categories c ON c.category_id = p.category_id
LEFT JOIN Vendor_Products vp ON vp.product_id = p.product_id
LEFT JOIN Order_Items oi ON oi.vendor_product_id = vp.vendor_product_id
LEFT JOIN Reviews r ON r.order_item_id = oi.order_item_id
GROUP BY p.product_id, p.product_name, p.brand, c.category_name;`,
  },
  {
    name: 'vw_vendor_ratings',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_vendor_ratings.sql',
    purpose: 'Aggregates non-null seller_rating count and average score per vendor storefront.',
    details: 'Sources: Vendors, Vendor_Orders, Order_Items, Reviews.',
    frontendModules: ['VendorRatingsPage', 'VendorStorefrontPage', 'AdminReportsPage'],
    operation: 'Storefront seller rating summary and Admin vendor-ratings report.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_vendor_ratings AS
SELECT v.vendor_id, v.store_name AS vendor_name, v.account_status AS vendor_status,
       COUNT(r.seller_rating) AS seller_rating_count,
       ROUND(AVG(r.seller_rating), 2) AS avg_seller_rating
FROM Vendors v
LEFT JOIN Vendor_Orders vo ON vo.vendor_id = v.vendor_id
LEFT JOIN Order_Items oi ON oi.vendor_order_id = vo.vendor_order_id
LEFT JOIN Reviews r ON r.order_item_id = oi.order_item_id
GROUP BY v.vendor_id, v.store_name, v.account_status;`,
  },
  {
    name: 'vw_best_selling_products',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_best_selling_products.sql',
    purpose: 'Ranks shared products by completed, paid units sold and net revenue.',
    details: "Sources: Products, Categories, Vendor_Products, Order_Items, Vendor_Orders, Orders, Payments (filtered to completed + succeeded).",
    frontendModules: ['AdminReportsPage'],
    operation: 'Admin best-selling-products report and overview summary.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_best_selling_products AS
SELECT p.product_id, p.product_name, p.brand, c.category_name,
       COALESCE(SUM(CASE WHEN o.order_status = 'completed' AND o.completion_date IS NOT NULL
            AND vo.vendor_order_status = 'completed' AND pay.payment_status = 'succeeded'
            THEN oi.quantity ELSE 0 END), 0) AS total_units_sold
FROM Products p
JOIN Categories c ON c.category_id = p.category_id
LEFT JOIN Vendor_Products vp ON vp.product_id = p.product_id
LEFT JOIN Order_Items oi ON oi.vendor_product_id = vp.vendor_product_id
LEFT JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
LEFT JOIN Orders o ON o.order_id = vo.order_id
LEFT JOIN Payments pay ON pay.order_id = o.order_id
GROUP BY p.product_id, p.product_name, p.brand, c.category_name;`,
  },
  {
    name: 'vw_monthly_sales',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_monthly_sales.sql',
    purpose: 'Summarizes completed orders, units sold, gross sales, discounts, and net sales grouped by YYYY-MM.',
    details: 'Sources: Orders, Payments, Vendor_Orders, Order_Items (completed orders with succeeded payments).',
    frontendModules: ['AdminReportsPage'],
    operation: 'Admin monthly-sales report and KPI overview revenue calculation.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_monthly_sales AS
SELECT YEAR(o.completion_date) AS sales_year, MONTH(o.completion_date) AS sales_month,
       DATE_FORMAT(o.completion_date, '%Y-%m') AS year_month_label,
       COUNT(DISTINCT o.order_id) AS completed_orders_count,
       COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
       ROUND(COALESCE(SUM(oi.unit_price_before_discount * oi.quantity), 0.00), 2) AS gross_sales,
       ROUND(COALESCE(SUM(oi.discount_applied_per_unit * oi.quantity), 0.00), 2) AS total_discounts,
       ROUND(COALESCE(SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity), 0.00), 2) AS net_sales
FROM Orders o
JOIN Payments pay ON pay.order_id = o.order_id
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed' AND o.completion_date IS NOT NULL
  AND vo.vendor_order_status = 'completed' AND pay.payment_status = 'succeeded'
GROUP BY YEAR(o.completion_date), MONTH(o.completion_date), DATE_FORMAT(o.completion_date, '%Y-%m');`,
  },
  {
    name: 'vw_vendor_sales_summary',
    kind: 'VIEW',
    sourceFile: 'database/04_programmability/views/vw_vendor_sales_summary.sql',
    purpose: 'Aggregates completed suborders, units sold, gross sales, discounts, and net sales per vendor.',
    details: 'Sources: Vendors, Vendor_Orders, Orders, Payments, Order_Items.',
    frontendModules: ['VendorDashboardPage', 'VendorSalesPage', 'VendorStorefrontPage', 'AdminReportsPage'],
    operation: 'Vendor sales analytics, storefront sales counters, and Admin vendor summary.',
    sqlKind: 'View Definition',
    sampleSql: `CREATE OR REPLACE VIEW vw_vendor_sales_summary AS
SELECT v.vendor_id, v.store_name AS vendor_name, v.account_status AS vendor_status,
       COUNT(DISTINCT CASE WHEN o.order_status = 'completed' AND o.completion_date IS NOT NULL
            AND vo.vendor_order_status = 'completed' AND pay.payment_status = 'succeeded'
            THEN vo.vendor_order_id END) AS completed_suborders_count
FROM Vendors v
LEFT JOIN Vendor_Orders vo ON vo.vendor_id = v.vendor_id
LEFT JOIN Orders o ON o.order_id = vo.order_id
LEFT JOIN Payments pay ON pay.order_id = o.order_id
GROUP BY v.vendor_id, v.store_name, v.account_status;`,
  },

  // -------------------- 3 Stored Procedures (database/04_programmability/procedures/) --------------------
  {
    name: 'sp_checkout_cart',
    kind: 'PROCEDURE',
    sourceFile: 'database/04_programmability/procedures/sp_checkout_cart.sql',
    purpose: 'Atomically validates cart/vendor/stock under FOR UPDATE locks, splits into Vendor_Orders, freezes prices, captures payment, deducts stock, and checks out cart.',
    details: 'Signature: (IN p_cart_id INT, IN p_user_id INT, IN p_shipping_address VARCHAR(255), IN p_payment_method ENUM(...), IN p_transaction_reference VARCHAR(100), OUT p_order_id BIGINT) SQL SECURITY DEFINER.',
    frontendModules: ['CheckoutPage'],
    operation: 'POST /api/checkout atomic multi-vendor checkout.',
    sqlKind: 'Routine Signature & Call',
    sampleSql: `CALL sp_checkout_cart(
    1,
    3,
    '12 Colon St, Cebu City',
    'simulated_card',
    'SIM-CARD-2026-0001',
    @new_order_id
);
SELECT @new_order_id;`,
  },
  {
    name: 'sp_adjust_inventory',
    kind: 'PROCEDURE',
    sourceFile: 'database/04_programmability/procedures/sp_adjust_inventory.sql',
    purpose: 'Validates transaction sign rules, locks Inventory FOR UPDATE, and appends an audited movement row to Inventory_Transactions.',
    details: "Signature: (IN p_vendor_product_id INT, IN p_transaction_type ENUM('restock','adjustment','return'), IN p_quantity_change INT, IN p_reason VARCHAR(255)) SQL SECURITY DEFINER.",
    frontendModules: ['VendorInventoryPage'],
    operation: 'POST /api/vendor/inventory/:id/adjust stock adjustments.',
    sqlKind: 'Routine Signature & Call',
    sampleSql: `CALL sp_adjust_inventory(
    12,
    'restock',
    15,
    'Supplier replenishment batch #2026-11'
);`,
  },
  {
    name: 'sp_update_vendor_order_status',
    kind: 'PROCEDURE',
    sourceFile: 'database/04_programmability/procedures/sp_update_vendor_order_status.sql',
    purpose: 'Enforces forward-only fulfillment transitions, requires carrier+tracking on shipped, syncs Shipments, restores stock on cancel, and rolls up parent Order/Payment status.',
    details: "Signature: (IN p_vendor_order_id BIGINT, IN p_new_status ENUM('pending','processing','shipped','completed','cancelled'), IN p_carrier_name VARCHAR(50), IN p_tracking_number VARCHAR(100)) SQL SECURITY DEFINER.",
    frontendModules: ['VendorFulfillmentPage'],
    operation: 'POST /api/vendor/orders/:id/status fulfillment transitions.',
    sqlKind: 'Routine Signature & Call',
    sampleSql: `CALL sp_update_vendor_order_status(
    5,
    'shipped',
    'LBC Express',
    'LBC-2026-998877'
);`,
  },

  // -------------------- 2 Stored Functions (database/04_programmability/functions/) --------------------
  {
    name: 'fn_calculate_order_total',
    kind: 'FUNCTION',
    sourceFile: 'database/04_programmability/functions/fn_calculate_order_total.sql',
    purpose: 'Computes the authoritative net total for an order from frozen Order_Items unit prices and discounts.',
    details: 'Signature: (p_order_id BIGINT) RETURNS DECIMAL(12,2) SQL SECURITY DEFINER READS SQL DATA.',
    frontendModules: ['OrdersPage', 'OrderDetailPage'],
    operation: 'Calculated order totals without redundant stored total columns in Orders.',
    sqlKind: 'Routine Signature & Call',
    sampleSql: `SELECT o.order_id, fn_calculate_order_total(o.order_id) AS order_total
FROM Orders o
ORDER BY o.order_id DESC;`,
  },
  {
    name: 'fn_calculate_promotional_price',
    kind: 'FUNCTION',
    sourceFile: 'database/04_programmability/functions/fn_calculate_promotional_price.sql',
    purpose: 'Returns effective unit price for a vendor listing on p_reference_date (default CURDATE()), clamping at 0.00 and skipping inactive listings/vendors.',
    details: 'Signature: (p_vendor_product_id INT, p_reference_date DATE) RETURNS DECIMAL(10,2) SQL SECURITY DEFINER READS SQL DATA.',
    frontendModules: ['ProductCard', 'OfferCard', 'PromotionsPage', 'VendorPromotionsPage'],
    operation: 'Active promotional pricing inside catalog views and checkout.',
    sqlKind: 'Routine Signature & Call',
    sampleSql: `SELECT vp.vendor_product_id, vp.price AS regular_price,
       fn_calculate_promotional_price(vp.vendor_product_id, CURDATE()) AS effective_price
FROM Vendor_Products vp
WHERE vp.listing_status = 'active';`,
  },

  // -------------------- 3 Triggers (database/04_programmability/triggers/) --------------------
  {
    name: 'trg_inventory_transaction_after_insert',
    kind: 'TRIGGER',
    sourceFile: 'database/04_programmability/triggers/trg_inventory_transaction_after_insert.sql',
    purpose: 'Locks Inventory FOR UPDATE, rejects negative resulting stock via SQLSTATE 45000, and updates Inventory.quantity_on_hand.',
    details: 'Timing/Event: AFTER INSERT ON Inventory_Transactions FOR EACH ROW.',
    frontendModules: ['VendorInventoryPage', 'VendorFulfillmentPage', 'CheckoutPage'],
    operation: 'Automatic inventory balance integrity on every ledger insert.',
    sqlKind: 'Trigger Definition',
    sampleSql: `CREATE TRIGGER trg_inventory_transaction_after_insert
AFTER INSERT ON Inventory_Transactions
FOR EACH ROW
BEGIN
    DECLARE v_current_stock INT;
    SELECT quantity_on_hand INTO v_current_stock
      FROM Inventory WHERE vendor_product_id = NEW.vendor_product_id FOR UPDATE;
    IF v_current_stock + NEW.quantity_change < 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock: transaction would make quantity_on_hand negative.';
    END IF;
    UPDATE Inventory SET quantity_on_hand = quantity_on_hand + NEW.quantity_change
     WHERE vendor_product_id = NEW.vendor_product_id;
END;`,
  },
  {
    name: 'trg_promotion_before_insert',
    kind: 'TRIGGER',
    sourceFile: 'database/04_programmability/triggers/trg_promotion_before_insert.sql',
    purpose: 'Validates end_date >= start_date and prevents overlapping promotional windows on the same vendor listing.',
    details: 'Timing/Event: BEFORE INSERT ON Promotions FOR EACH ROW.',
    frontendModules: ['VendorPromotionsPage', 'PromotionsPage'],
    operation: 'Rejects overlapping promotion creation with SQLSTATE 45000.',
    sqlKind: 'Trigger Definition',
    sampleSql: `CREATE TRIGGER trg_promotion_before_insert
BEFORE INSERT ON Promotions
FOR EACH ROW
BEGIN
    DECLARE v_overlap_count INT DEFAULT 0;
    IF NEW.end_date < NEW.start_date THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Promotion end_date must be >= start_date.';
    END IF;
    SELECT COUNT(*) INTO v_overlap_count FROM Promotions
     WHERE vendor_product_id = NEW.vendor_product_id
       AND NEW.start_date <= end_date AND NEW.end_date >= start_date;
    IF v_overlap_count > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Overlapping promotion period for this vendor listing.';
    END IF;
END;`,
  },
  {
    name: 'trg_promotion_before_update',
    kind: 'TRIGGER',
    sourceFile: 'database/04_programmability/triggers/trg_promotion_before_update.sql',
    purpose: 'Enforces date-order and non-overlapping promotion periods during updates while excluding OLD.promotion_id.',
    details: 'Timing/Event: BEFORE UPDATE ON Promotions FOR EACH ROW.',
    frontendModules: ['VendorPromotionsPage'],
    operation: 'Rejects overlapping promotion updates with SQLSTATE 45000.',
    sqlKind: 'Trigger Definition',
    sampleSql: `CREATE TRIGGER trg_promotion_before_update
BEFORE UPDATE ON Promotions
FOR EACH ROW
BEGIN
    DECLARE v_overlap_count INT DEFAULT 0;
    IF NEW.end_date < NEW.start_date THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Promotion end_date must be >= start_date.';
    END IF;
    SELECT COUNT(*) INTO v_overlap_count FROM Promotions
     WHERE vendor_product_id = NEW.vendor_product_id
       AND promotion_id <> OLD.promotion_id
       AND NEW.start_date <= end_date AND NEW.end_date >= start_date;
    IF v_overlap_count > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Overlapping promotion period for this vendor listing.';
    END IF;
END;`,
  },
];

export const MYSQL_ROLES_REFERENCE: MySqlRoleReference[] = [
  {
    roleName: 'pckal_app_readonly',
    serviceAccount: "'svc_pckal_readonly'@'localhost'",
    purpose: 'Reporting and public catalog read queries without any write or routine execution rights.',
    schemaGrants: 'SELECT ON pckal_db.*',
    tableGrants: 'None beyond schema-wide SELECT',
    routineGrants: 'None',
    ddlAllowed: false,
  },
  {
    roleName: 'pckal_app_readwrite',
    serviceAccount: "'svc_pckal_app'@'localhost'",
    purpose: 'Customer cart, checkout, order viewing, and review submission.',
    schemaGrants: 'SELECT, INSERT, UPDATE ON pckal_db.*',
    tableGrants: 'DELETE ON pckal_db.Cart_Items (sole DELETE target)',
    routineGrants: 'EXECUTE: sp_checkout_cart, fn_calculate_order_total, fn_calculate_promotional_price',
    ddlAllowed: false,
  },
  {
    roleName: 'pckal_inventory_mgr',
    serviceAccount: "'svc_pckal_inventory'@'localhost'",
    purpose: 'Audited inventory adjustments executed exclusively through DEFINER stored procedure.',
    schemaGrants: 'SELECT ON pckal_db.*',
    tableGrants: 'None (direct table writes denied; uses sp_adjust_inventory)',
    routineGrants: 'EXECUTE: sp_adjust_inventory',
    ddlAllowed: false,
  },
  {
    roleName: 'pckal_vendor_mgr',
    serviceAccount: "'svc_pckal_vendor'@'localhost'",
    purpose: 'Vendor storefront profile, listings, inventory, promotions, and suborder fulfillment.',
    schemaGrants: 'SELECT ON pckal_db.*',
    tableGrants: 'INSERT, UPDATE, DELETE on Vendor_Products, Inventory, Promotions; UPDATE on Vendors, Shipments',
    routineGrants: 'EXECUTE: sp_adjust_inventory, sp_update_vendor_order_status, fn_calculate_promotional_price',
    ddlAllowed: false,
  },
  {
    roleName: 'pckal_app_admin',
    serviceAccount: "'svc_pckal_admin'@'localhost'",
    purpose: 'Application-level admin DML across all tables and routines with zero schema DDL rights.',
    schemaGrants: 'SELECT, INSERT, UPDATE, DELETE ON pckal_db.*',
    tableGrants: 'Full schema-wide DML',
    routineGrants: 'EXECUTE on all 3 procedures & 2 functions',
    ddlAllowed: false,
  },
  {
    roleName: 'pckal_admin',
    serviceAccount: "'dba_pckal'@'localhost'",
    purpose: 'Database administrator role for schema migrations, triggers, views, and security scripts.',
    schemaGrants: 'ALL PRIVILEGES ON pckal_db.*',
    tableGrants: 'Full schema + DDL',
    routineGrants: 'CREATE/ALTER/DROP/EXECUTE routines',
    ddlAllowed: true,
  },
];

export const SECURITY_SQL_REFERENCES = {
  createAndGrant: `-- database/05_security/01_create_mysql_roles.sql & 02_grant_privileges.sql
CREATE ROLE IF NOT EXISTS
    'pckal_app_readonly', 'pckal_app_readwrite', 'pckal_inventory_mgr',
    'pckal_vendor_mgr', 'pckal_app_admin', 'pckal_admin';

GRANT SELECT ON pckal_db.* TO 'pckal_app_readonly';

GRANT SELECT, INSERT, UPDATE ON pckal_db.* TO 'pckal_app_readwrite';
GRANT DELETE ON pckal_db.Cart_Items TO 'pckal_app_readwrite';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price TO 'pckal_app_readwrite';

GRANT SELECT ON pckal_db.* TO 'pckal_inventory_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory TO 'pckal_inventory_mgr';`,
  revokeSample: `-- database/05_security/04_revoke_privileges.sql
REVOKE DELETE ON pckal_db.Cart_Items FROM 'pckal_app_readwrite';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart FROM 'pckal_app_readwrite';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory FROM 'pckal_inventory_mgr';

REVOKE 'pckal_app_readwrite' FROM 'svc_pckal_app'@'localhost';
REVOKE 'pckal_vendor_mgr'    FROM 'svc_pckal_vendor'@'localhost';
REVOKE 'pckal_app_admin'     FROM 'svc_pckal_admin'@'localhost';`,
  auditSample: `-- database/05_security/05_audit_privileges.sql
SELECT CURRENT_USER(), CURRENT_ROLE();

SHOW GRANTS FOR 'pckal_app_readonly';
SHOW GRANTS FOR 'pckal_app_readwrite';
SHOW GRANTS FOR 'pckal_inventory_mgr';
SHOW GRANTS FOR 'pckal_vendor_mgr';
SHOW GRANTS FOR 'pckal_app_admin';
SHOW GRANTS FOR 'pckal_admin';

SHOW GRANTS FOR 'svc_pckal_readonly'@'localhost'  USING 'pckal_app_readonly';
SHOW GRANTS FOR 'svc_pckal_app'@'localhost'       USING 'pckal_app_readwrite';
SHOW GRANTS FOR 'svc_pckal_inventory'@'localhost' USING 'pckal_inventory_mgr';
SHOW GRANTS FOR 'svc_pckal_vendor'@'localhost'    USING 'pckal_vendor_mgr';
SHOW GRANTS FOR 'svc_pckal_admin'@'localhost'     USING 'pckal_app_admin';`,
};

export const CURATED_SQL_EXAMPLES: CuratedSqlExample[] = [
  {
    id: 'seven-table-join',
    title: '7-Table Order Line-Item Join',
    category: 'Joins & Subqueries',
    sourceFile: 'database/03_queries/b_retrieval/joins_and_subqueries.sql',
    purpose: 'Traces every purchased line item across customers, orders, vendor suborders, vendors, listings, and shared catalog products.',
    sql: `SELECT o.order_id, u.full_name AS customer, v.store_name AS vendor,
       p.product_name, oi.quantity,
       oi.unit_price_before_discount, oi.discount_applied_per_unit
FROM Orders o
JOIN Users u            ON u.user_id = o.user_id
JOIN Vendor_Orders vo   ON vo.order_id = o.order_id
JOIN Vendors v          ON v.vendor_id = vo.vendor_id
JOIN Order_Items oi     ON oi.vendor_order_id = vo.vendor_order_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
ORDER BY o.order_id, p.product_name;`,
  },
  {
    id: 'cheapest-listing-subquery',
    title: 'Correlated Subquery — Cheapest Active Listing per Product',
    category: 'Catalog Search',
    sourceFile: 'database/03_queries/b_retrieval/product_search.sql',
    purpose: 'Finds the lowest-priced active vendor listing for each shared product in the catalog.',
    sql: `SELECT p.product_name, v.store_name, vp.price AS lowest_price
FROM Vendor_Products vp
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v  ON v.vendor_id = vp.vendor_id
WHERE vp.listing_status = 'active'
  AND vp.price = (SELECT MIN(vp2.price)
                  FROM Vendor_Products vp2
                  WHERE vp2.product_id = vp.product_id
                    AND vp2.listing_status = 'active')
ORDER BY p.product_name;`,
  },
  {
    id: 'unreviewed-items-not-exists',
    title: 'NOT EXISTS — Completed Order Items Awaiting Review',
    category: 'Joins & Subqueries',
    sourceFile: 'database/03_queries/b_retrieval/joins_and_subqueries.sql',
    purpose: 'Identifies verified purchased items from completed orders that do not yet have a row in Reviews.',
    relatedReport: 'unreviewed-completed-items',
    sql: `SELECT oi.order_item_id, o.order_id, u.full_name AS customer, p.product_name
FROM Order_Items oi
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o           ON o.order_id = vo.order_id
JOIN Users u            ON u.user_id = o.user_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE o.order_status = 'completed'
  AND NOT EXISTS (SELECT 1 FROM Reviews r WHERE r.order_item_id = oi.order_item_id)
ORDER BY o.order_id, oi.order_item_id;`,
  },
  {
    id: 'running-balance-reconciliation',
    title: 'Window Function Running Balance & Ledger Reconciliation',
    category: 'Inventory & Ledger',
    sourceFile: 'database/03_queries/c_reports/inventory_reports.sql',
    purpose: 'Computes a chronological running stock balance via SUM() OVER (...) and verifies zero drift between Inventory and Inventory_Transactions.',
    relatedReport: 'low-stock-inventory',
    sql: `-- Running stock balance for listing #12
SELECT t.inventory_transaction_id, t.transaction_date, t.transaction_type,
       t.quantity_change, t.reason,
       SUM(t.quantity_change) OVER (
           ORDER BY t.transaction_date, t.inventory_transaction_id
       ) AS running_balance
FROM Inventory_Transactions t
WHERE t.vendor_product_id = 12
ORDER BY t.transaction_date, t.inventory_transaction_id;

-- Reconciliation check (expects 0 drift rows)
SELECT i.vendor_product_id, i.quantity_on_hand AS recorded_balance,
       COALESCE(SUM(t.quantity_change), 0) AS transaction_balance
FROM Inventory i
LEFT JOIN Inventory_Transactions t ON t.vendor_product_id = i.vendor_product_id
GROUP BY i.vendor_product_id, i.quantity_on_hand
HAVING i.quantity_on_hand <> COALESCE(SUM(t.quantity_change), 0);`,
  },
  {
    id: 'monthly-paid-sales',
    title: 'Monthly Completed & Paid Sales Aggregation',
    category: 'Sales Reports',
    sourceFile: 'database/03_queries/c_reports/sales_reports.sql',
    purpose: 'Summarizes monthly gross sales, total discounts, net sales, units sold, and distinct completed orders where payment succeeded.',
    relatedReport: 'monthly-sales',
    sql: `SELECT DATE_FORMAT(o.completion_date, '%Y-%m') AS sales_month,
       COUNT(DISTINCT o.order_id) AS orders,
       SUM(oi.quantity) AS units_sold,
       SUM(oi.unit_price_before_discount * oi.quantity) AS gross_sales,
       SUM(oi.discount_applied_per_unit * oi.quantity) AS total_discounts,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_sales
FROM Orders o
JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed'
  AND o.completion_date IS NOT NULL
GROUP BY DATE_FORMAT(o.completion_date, '%Y-%m')
ORDER BY sales_month;`,
  },
  {
    id: 'rating-histogram-pivot',
    title: 'Product 1–5 Star Rating Distribution Pivot',
    category: 'Ratings',
    sourceFile: 'database/03_queries/c_reports/product_and_vendor_ratings.sql',
    purpose: 'Pivots Reviews.product_rating into 5-star through 1-star counts per product using conditional summation.',
    relatedReport: 'product-ratings',
    sql: `SELECT p.product_name,
       SUM(r.product_rating = 5) AS five_star,
       SUM(r.product_rating = 4) AS four_star,
       SUM(r.product_rating = 3) AS three_star,
       SUM(r.product_rating = 2) AS two_star,
       SUM(r.product_rating = 1) AS one_star
FROM Reviews r
JOIN Order_Items oi     ON oi.order_item_id = r.order_item_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
GROUP BY p.product_id, p.product_name
ORDER BY p.product_name;`,
  },
  {
    id: 'atomic-checkout-lock',
    title: 'Atomic Stock-Locking Checkout Guard (sp_checkout_cart)',
    category: 'Concurrency & Security',
    sourceFile: 'database/04_programmability/procedures/sp_checkout_cart.sql',
    purpose: 'Prevents overselling under concurrent checkouts via FOR UPDATE locking reads into a temp table, then appends sale_deduction ledger entries.',
    sql: `DROP TEMPORARY TABLE IF EXISTS tmp_checkout_inventory;
CREATE TEMPORARY TABLE tmp_checkout_inventory (
    vendor_product_id INT PRIMARY KEY,
    quantity_on_hand  INT NOT NULL
);

INSERT INTO tmp_checkout_inventory (vendor_product_id, quantity_on_hand)
SELECT inv.vendor_product_id, inv.quantity_on_hand
  FROM Inventory inv
 WHERE inv.vendor_product_id IN (
           SELECT ci.vendor_product_id
             FROM Cart_Items ci
            WHERE ci.cart_id = p_cart_id
       )
 FOR UPDATE;

INSERT INTO Inventory_Transactions (
    vendor_product_id, transaction_type, quantity_change, reason, transaction_date
)
SELECT ci.vendor_product_id, 'sale_deduction', -ci.quantity,
       CONCAT('Order #', p_order_id), NOW()
  FROM Cart_Items ci
 WHERE ci.cart_id = p_cart_id;`,
  },
  {
    id: 'audit-privileges',
    title: 'Least-Privilege Role & Service Account Audit',
    category: 'Concurrency & Security',
    sourceFile: 'database/05_security/05_audit_privileges.sql',
    purpose: 'Inspects effective role and service account grants inside MySQL to verify least-privilege boundaries.',
    sql: `SELECT CURRENT_USER(), CURRENT_ROLE();

SHOW GRANTS FOR 'pckal_app_readonly';
SHOW GRANTS FOR 'pckal_app_readwrite';
SHOW GRANTS FOR 'pckal_inventory_mgr';
SHOW GRANTS FOR 'pckal_vendor_mgr';
SHOW GRANTS FOR 'pckal_app_admin';
SHOW GRANTS FOR 'pckal_admin';

SHOW GRANTS FOR 'svc_pckal_app'@'localhost' USING 'pckal_app_readwrite';
SHOW GRANTS FOR 'svc_pckal_vendor'@'localhost' USING 'pckal_vendor_mgr';`,
  },
];
