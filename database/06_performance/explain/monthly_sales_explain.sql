/*
    File: database/06_performance/explain/monthly_sales_explain.sql
    Target Object(s): Orders, Payments, Vendor_Orders, Order_Items,
                      Vendor_Products, Products, Vendors
    Description: EXPLAIN statements for monthly sales, vendor sales,
                 and best-selling product queries.
    Prerequisites: Order schema, sample data, and orders reporting indexes.
*/

USE pckal_db;

-- 1) Monthly sales query
EXPLAIN FORMAT=JSON
SELECT DATE_FORMAT(o.completion_date, '%Y-%m') AS sales_month,
       COUNT(DISTINCT o.order_id) AS orders,
       SUM(oi.quantity) AS units_sold,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity)
           AS net_sales
FROM Orders o
JOIN Payments p
  ON p.order_id = o.order_id
 AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo
  ON vo.order_id = o.order_id
JOIN Order_Items oi
  ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed'
  AND o.completion_date IS NOT NULL
GROUP BY DATE_FORMAT(o.completion_date, '%Y-%m')
ORDER BY sales_month;

-- 2) Completed sales within a date range
EXPLAIN FORMAT=JSON
SELECT o.order_id,
       o.completion_date,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity)
           AS net_amount
FROM Orders o
JOIN Payments p
  ON p.order_id = o.order_id
 AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo
  ON vo.order_id = o.order_id
JOIN Order_Items oi
  ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed'
  AND o.completion_date >= '2026-10-01'
  AND o.completion_date < '2026-11-01'
GROUP BY o.order_id, o.completion_date
ORDER BY o.completion_date;

-- 3) Vendor sales summary
EXPLAIN FORMAT=JSON
SELECT v.store_name,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity)
           AS net_sales
FROM Vendors v
JOIN Vendor_Orders vo
  ON vo.vendor_id = v.vendor_id
 AND vo.vendor_order_status = 'completed'
JOIN Orders o
  ON o.order_id = vo.order_id
 AND o.order_status = 'completed'
 AND o.completion_date IS NOT NULL
JOIN Payments p
  ON p.order_id = o.order_id
 AND p.payment_status = 'succeeded'
JOIN Order_Items oi
  ON oi.vendor_order_id = vo.vendor_order_id
GROUP BY v.vendor_id, v.store_name
ORDER BY net_sales DESC;

-- 4) Best-selling products
EXPLAIN FORMAT=JSON
SELECT prd.product_name,
       prd.brand,
       SUM(oi.quantity) AS units_sold
FROM Order_Items oi
JOIN Vendor_Orders vo
  ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o
  ON o.order_id = vo.order_id
 AND o.order_status = 'completed'
 AND o.completion_date IS NOT NULL
JOIN Payments pay
  ON pay.order_id = o.order_id
 AND pay.payment_status = 'succeeded'
JOIN Vendor_Products vp
  ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products prd
  ON prd.product_id = vp.product_id
GROUP BY prd.product_id, prd.product_name, prd.brand
ORDER BY units_sold DESC
LIMIT 5;
