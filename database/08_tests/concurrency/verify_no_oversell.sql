/*
    File: database/08_tests/concurrency/verify_no_oversell.sql
    Target Object(s): Inventory, Inventory_Transactions, Vendor_Products, Order_Items, Vendor_Orders, Orders
    Description: Post-concurrency verification queries confirming that stock never becomes negative and recorded deductions match completed order quantities.
    Prerequisites: Completion of database/08_tests/concurrency/session_a.sql and session_b.sql against a seeded test database.
    Expected: all three checks return PASS.
*/

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pckal_db;

-- Check 1: stock of listing 36 ended at exactly 0 (never negative).
SELECT 'stock_never_negative' AS check_name,
       quantity_on_hand      AS actual,
       0                     AS expected,
       IF(quantity_on_hand = 0, 'PASS', 'FAIL') AS result
FROM Inventory
WHERE vendor_product_id = 36;

-- Check 2: only one of the two concurrent checkouts created an order.
SELECT 'only_one_order_created' AS check_name,
       COUNT(*)                 AS actual,
       1                        AS expected,
       IF(COUNT(*) = 1, 'PASS', 'FAIL') AS result
FROM Orders
WHERE shipping_address IN ('Session A Address, Manila', 'Session B Address, Manila');

-- Check 3: exactly one sale deduction of 1 unit was recorded for those orders.
SELECT 'deduction_matches_sale' AS check_name,
       COALESCE(SUM(t.quantity_change), 0) AS actual,
       -1                                  AS expected,
       IF(COUNT(*) = 1 AND COALESCE(SUM(t.quantity_change), 0) = -1, 'PASS', 'FAIL') AS result
FROM Inventory_Transactions t
JOIN Orders o
  ON t.reason = CONCAT('Order #', o.order_id)
WHERE t.vendor_product_id = 36
  AND t.transaction_type  = 'sale_deduction'
  AND o.shipping_address IN ('Session A Address, Manila', 'Session B Address, Manila');
