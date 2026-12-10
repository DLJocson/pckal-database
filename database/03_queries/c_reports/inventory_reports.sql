/*
    File: database/03_queries/c_reports/inventory_reports.sql
    Target Object(s): Inventory, Inventory_Transactions, Vendor_Products, Vendors, Products
    Description: Inventory reports: stock by vendor, low-stock and out-of-stock listings, stock value, movement history, and a reconciliation check. Low stock means quantity_on_hand <= low_stock_threshold. Read-only.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

-- 1) Stock summary per vendor (all listings)
SELECT v.store_name,
       COUNT(*)                  AS listings,
       SUM(i.quantity_on_hand)   AS units_on_hand
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
GROUP BY v.vendor_id, v.store_name
ORDER BY v.store_name;

-- 2) Low-stock listings (at or below threshold), most urgent first
SELECT v.store_name, p.product_name, vp.listing_status,
       i.quantity_on_hand, i.low_stock_threshold,
       i.low_stock_threshold - i.quantity_on_hand AS units_below_threshold
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE i.quantity_on_hand <= i.low_stock_threshold
ORDER BY i.quantity_on_hand, v.store_name, p.product_name;

-- 3) Low stock on ACTIVE listings only (what vendors should restock first)
SELECT v.store_name, p.product_name, i.quantity_on_hand, i.low_stock_threshold
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand <= i.low_stock_threshold
ORDER BY i.quantity_on_hand, v.store_name;

-- 4) Out-of-stock active listings (customers cannot buy these)
SELECT v.store_name, p.product_name
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand = 0;

-- 5) Retail value of stock on hand per vendor (active listings, regular price)
SELECT v.store_name,
       SUM(i.quantity_on_hand * vp.price) AS stock_retail_value
FROM Inventory i
JOIN Vendor_Products vp ON vp.vendor_product_id = i.vendor_product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
WHERE vp.listing_status = 'active'
GROUP BY v.vendor_id, v.store_name
ORDER BY stock_retail_value DESC;

-- 6) Stock movement history for one listing with a running balance
SELECT t.inventory_transaction_id, t.transaction_date, t.transaction_type,
       t.quantity_change, t.reason,
       SUM(t.quantity_change) OVER (ORDER BY t.transaction_date, t.inventory_transaction_id) AS running_balance
FROM Inventory_Transactions t
WHERE t.vendor_product_id = 12
ORDER BY t.transaction_date, t.inventory_transaction_id;

-- 7) Total units moved by transaction type
SELECT transaction_type,
       COUNT(*)             AS movements,
       SUM(quantity_change) AS net_units
FROM Inventory_Transactions
GROUP BY transaction_type
ORDER BY transaction_type;

-- 8) Net stock change per month (restocks, sales, returns, adjustments together)
SELECT DATE_FORMAT(transaction_date, '%Y-%m') AS month,
       SUM(quantity_change) AS net_change
FROM Inventory_Transactions
GROUP BY DATE_FORMAT(transaction_date, '%Y-%m')
ORDER BY month;

-- 9) Reconciliation check (expect 0 rows): Inventory must equal the sum of its transactions
SELECT i.vendor_product_id, i.quantity_on_hand AS recorded_balance,
       COALESCE(SUM(t.quantity_change), 0)     AS transaction_balance
FROM Inventory i
LEFT JOIN Inventory_Transactions t ON t.vendor_product_id = i.vendor_product_id
GROUP BY i.vendor_product_id, i.quantity_on_hand
HAVING i.quantity_on_hand <> COALESCE(SUM(t.quantity_change), 0);
