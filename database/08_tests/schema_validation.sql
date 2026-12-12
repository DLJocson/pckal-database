/*
    File: database/08_tests/schema_validation.sql
    Target Object(s): pckal_db schema tables, columns, keys, constraints, indexes, views, functions, procedures, and triggers
    Description: Schema validation queries for confirming that required PCKAL tables, relationships, constraints, and programmability objects exist as designed.
    Prerequisites: Schema scripts through database/01_schema/e_orders_and_fulfillment/20_reviews.sql and database/04_programmability objects when validating routines and views.
*/

USE pckal_db;

-- 1) All 20 base tables must exist.
SELECT 'missing_base_table' AS issue, expected.table_name
FROM (
    SELECT 'Users' AS table_name UNION ALL SELECT 'Roles' UNION ALL SELECT 'User_Roles'
    UNION ALL SELECT 'Vendors' UNION ALL SELECT 'Categories' UNION ALL SELECT 'Products'
    UNION ALL SELECT 'CPU_Specifications' UNION ALL SELECT 'GPU_Specifications'
    UNION ALL SELECT 'Vendor_Products' UNION ALL SELECT 'Inventory' UNION ALL SELECT 'Inventory_Transactions'
    UNION ALL SELECT 'Promotions' UNION ALL SELECT 'Shopping_Carts' UNION ALL SELECT 'Cart_Items'
    UNION ALL SELECT 'Orders' UNION ALL SELECT 'Vendor_Orders' UNION ALL SELECT 'Order_Items'
    UNION ALL SELECT 'Payments' UNION ALL SELECT 'Shipments' UNION ALL SELECT 'Reviews'
) expected
LEFT JOIN information_schema.TABLES t
  ON t.TABLE_SCHEMA = 'pckal_db'
 AND t.TABLE_NAME = expected.table_name
 AND t.TABLE_TYPE = 'BASE TABLE'
WHERE t.TABLE_NAME IS NULL;

-- 2) All 9 views must exist.
SELECT 'missing_view' AS issue, expected.view_name
FROM (
    SELECT 'vw_product_catalog' AS view_name UNION ALL SELECT 'vw_vendor_listing_pricing'
    UNION ALL SELECT 'vw_active_promotions' UNION ALL SELECT 'vw_low_stock_inventory'
    UNION ALL SELECT 'vw_product_ratings' UNION ALL SELECT 'vw_vendor_ratings'
    UNION ALL SELECT 'vw_best_selling_products' UNION ALL SELECT 'vw_monthly_sales'
    UNION ALL SELECT 'vw_vendor_sales_summary'
) expected
LEFT JOIN information_schema.TABLES t
  ON t.TABLE_SCHEMA = 'pckal_db'
 AND t.TABLE_NAME = expected.view_name
 AND t.TABLE_TYPE = 'VIEW'
WHERE t.TABLE_NAME IS NULL;

-- 3) Functions/procedures must exist and run as DEFINER.
SELECT 'missing_or_wrong_security_routine' AS issue, r.ROUTINE_NAME, r.ROUTINE_TYPE, r.SECURITY_TYPE
FROM information_schema.ROUTINES r
WHERE r.ROUTINE_SCHEMA = 'pckal_db'
  AND r.ROUTINE_NAME IN (
      'fn_calculate_order_total',
      'fn_calculate_promotional_price',
      'sp_adjust_inventory',
      'sp_checkout_cart',
      'sp_update_vendor_order_status'
  )
  AND r.SECURITY_TYPE <> 'DEFINER';

SELECT 'missing_routine' AS issue, expected.routine_name
FROM (
    SELECT 'fn_calculate_order_total' AS routine_name UNION ALL SELECT 'fn_calculate_promotional_price'
    UNION ALL SELECT 'sp_adjust_inventory' UNION ALL SELECT 'sp_checkout_cart'
    UNION ALL SELECT 'sp_update_vendor_order_status'
) expected
LEFT JOIN information_schema.ROUTINES r
  ON r.ROUTINE_SCHEMA = 'pckal_db' AND r.ROUTINE_NAME = expected.routine_name
WHERE r.ROUTINE_NAME IS NULL;

-- 4) Triggers must exist.
SELECT 'missing_trigger' AS issue, expected.trigger_name
FROM (
    SELECT 'trg_inventory_transaction_after_insert' AS trigger_name
    UNION ALL SELECT 'trg_promotion_before_insert'
    UNION ALL SELECT 'trg_promotion_before_update'
) expected
LEFT JOIN information_schema.TRIGGERS tr
  ON tr.TRIGGER_SCHEMA = 'pckal_db' AND tr.TRIGGER_NAME = expected.trigger_name
WHERE tr.TRIGGER_NAME IS NULL;

-- 5) Phase-1 column deltas.
SELECT 'missing_users_default_shipping_address' AS issue
WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Users' AND COLUMN_NAME='default_shipping_address'
);
SELECT 'missing_products_variant' AS issue
WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Products' AND COLUMN_NAME='variant'
);
SELECT 'missing_shopping_carts_active_user_id' AS issue
WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Shopping_Carts' AND COLUMN_NAME='active_user_id'
);

-- 6) Shipments enum must include cancelled.
SELECT 'shipment_status_missing_cancelled' AS issue, COLUMN_TYPE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Shipments' AND COLUMN_NAME='shipment_status'
  AND COLUMN_TYPE NOT LIKE '%''cancelled''%';

-- 7) Shopping_Carts active-user generated unique key.
SELECT 'shopping_carts_active_unique_missing' AS issue
WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.STATISTICS s
    WHERE s.TABLE_SCHEMA='pckal_db'
      AND s.TABLE_NAME='Shopping_Carts'
      AND s.INDEX_NAME='uq_shopping_carts_active_user_id'
      AND s.COLUMN_NAME='active_user_id'
      AND s.NON_UNIQUE=0
);

-- 8) sp_update_vendor_order_status must accept carrier/tracking parameters.
SELECT 'missing_shipment_param' AS issue, expected.param_name
FROM (
    SELECT 'p_carrier_name' AS param_name UNION ALL SELECT 'p_tracking_number'
) expected
LEFT JOIN information_schema.PARAMETERS p
  ON p.SPECIFIC_SCHEMA='pckal_db'
 AND p.SPECIFIC_NAME='sp_update_vendor_order_status'
 AND p.PARAMETER_MODE='IN'
 AND p.PARAMETER_NAME=expected.param_name
WHERE p.PARAMETER_NAME IS NULL;

SELECT 'sp_update_vendor_order_status_param_count' AS issue, COUNT(*) AS in_param_count
FROM information_schema.PARAMETERS p
WHERE p.SPECIFIC_SCHEMA='pckal_db'
  AND p.SPECIFIC_NAME='sp_update_vendor_order_status'
  AND p.PARAMETER_MODE='IN'
HAVING COUNT(*) <> 4;

-- Final inventory summary (informational).
SELECT
    (SELECT COUNT(*) FROM information_schema.TABLES
      WHERE TABLE_SCHEMA='pckal_db' AND TABLE_TYPE='BASE TABLE') AS base_tables,
    (SELECT COUNT(*) FROM information_schema.TABLES
      WHERE TABLE_SCHEMA='pckal_db' AND TABLE_TYPE='VIEW') AS views,
    (SELECT COUNT(*) FROM information_schema.ROUTINES
      WHERE ROUTINE_SCHEMA='pckal_db') AS routines,
    (SELECT COUNT(*) FROM information_schema.TRIGGERS
      WHERE TRIGGER_SCHEMA='pckal_db') AS triggers;
