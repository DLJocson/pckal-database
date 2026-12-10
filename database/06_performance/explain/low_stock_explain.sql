/*
    File: database/06_performance/explain/low_stock_explain.sql
    Target Object(s): Inventory, Vendor_Products, Products, Vendors, vw_low_stock_inventory
    Description: EXPLAIN statements for low-stock and inventory report queries
                 to verify index usage and query-plan efficiency.
    Prerequisites: Inventory schema, sample data, inventory indexes, and
                   database/04_programmability/views/vw_low_stock_inventory.sql.
*/

SHOW FULL TABLES IN pckal_db WHERE TABLE_TYPE = 'VIEW';

USE pckal_db;

-- 1) Low-stock view
EXPLAIN FORMAT=JSON
SELECT *
FROM vw_low_stock_inventory
ORDER BY quantity_on_hand, vendor_name, product_name;

-- 2) Active listings that are at or below their low-stock threshold
EXPLAIN FORMAT=JSON
SELECT v.store_name, p.product_name,
       i.quantity_on_hand, i.low_stock_threshold
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
JOIN Products p          ON p.product_id = vp.product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand <= i.low_stock_threshold
ORDER BY i.quantity_on_hand, v.store_name;

-- 3) Out-of-stock active listings
EXPLAIN FORMAT=JSON
SELECT v.store_name, p.product_name
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
JOIN Products p          ON p.product_id = vp.product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand = 0;

-- 4) Transaction history for one listing
EXPLAIN FORMAT=JSON
SELECT t.inventory_transaction_id,
       t.transaction_date,
       t.transaction_type,
       t.quantity_change,
       t.reason
FROM Inventory_Transactions t
WHERE t.vendor_product_id = 12
ORDER BY t.transaction_date, t.inventory_transaction_id;
