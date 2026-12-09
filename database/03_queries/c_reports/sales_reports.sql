/*
    File: database/03_queries/c_reports/sales_reports.sql
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Vendor_Products, Products, Categories, Vendors, vw_monthly_sales, vw_vendor_sales_summary, vw_best_selling_products
    Description: Sales reporting queries for monthly totals, completed order counts, units sold, discounts, net sales, vendor breakdowns, and best-selling products.
    Prerequisites: Schema scripts, sample /*
    File: database/03_queries/c_reports/sales_reports.sql
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Vendor_Products, Products, Categories, Users, Vendors
    Description: Sales reports with aggregates and date filters. Sales count only completed orders with succeeded payments and a completion_date. Totals are calculated from Order_Items. Read-only.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

-- 1) Total per order (all statuses), gross / discount / net, with payment status
SELECT o.order_id, o.order_status, p.payment_status,
       SUM(oi.unit_price_before_discount * oi.quantity)       AS gross_amount,
       SUM(oi.discount_applied_per_unit * oi.quantity)        AS discount_amount,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_amount
FROM Orders o
JOIN Payments p       ON p.order_id = o.order_id
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
GROUP BY o.order_id, o.order_status, p.payment_status
ORDER BY o.order_id;

-- 2) MONTHLY SALES (completed + succeeded payment), grouped by completion month
SELECT DATE_FORMAT(o.completion_date, '%Y-%m')               AS sales_month,
       COUNT(DISTINCT o.order_id)                             AS orders,
       SUM(oi.quantity)                                       AS units_sold,
       SUM(oi.unit_price_before_discount * oi.quantity)       AS gross_sales,
       SUM(oi.discount_applied_per_unit * oi.quantity)        AS total_discounts,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_sales
FROM Orders o
JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed'
  AND o.completion_date IS NOT NULL
GROUP BY DATE_FORMAT(o.completion_date, '%Y-%m')
ORDER BY sales_month;

-- 3) Date-range filter: completed sales in October 2026
SELECT o.order_id, o.completion_date,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_amount
FROM Orders o
JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status = 'completed'
  AND o.completion_date >= '2026-10-01'
  AND o.completion_date <  '2026-11-01'
GROUP BY o.order_id, o.completion_date
ORDER BY o.completion_date;

-- 4) VENDOR SALES SUMMARY (completed suborders of completed, paid orders)
SELECT v.store_name,
       COUNT(DISTINCT vo.vendor_order_id) AS suborders,
       SUM(oi.quantity)                   AS units_sold,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_sales
FROM Vendors v
JOIN Vendor_Orders vo ON vo.vendor_id = v.vendor_id AND vo.vendor_order_status = 'completed'
JOIN Orders o         ON o.order_id = vo.order_id
                     AND o.order_status = 'completed' AND o.completion_date IS NOT NULL
JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
GROUP BY v.vendor_id, v.store_name
ORDER BY net_sales DESC;

-- 5) BEST-SELLING PRODUCTS by units (products, not vendor listings, so all
SELECT p.product_name, p.brand,
       SUM(oi.quantity) AS units_sold,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_sales
FROM Order_Items oi
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o           ON o.order_id = vo.order_id
                       AND o.order_status = 'completed' AND o.completion_date IS NOT NULL
JOIN Payments pay       ON pay.order_id = o.order_id AND pay.payment_status = 'succeeded'
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
GROUP BY p.product_id, p.product_name, p.brand
ORDER BY units_sold DESC, net_sales DESC
LIMIT 5;

-- 6) Sales by category
SELECT c.category_name,
       SUM(oi.quantity) AS units_sold,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS net_sales
FROM Order_Items oi
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o           ON o.order_id = vo.order_id
                       AND o.order_status = 'completed' AND o.completion_date IS NOT NULL
JOIN Payments pay       ON pay.order_id = o.order_id AND pay.payment_status = 'succeeded'
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
JOIN Categories c       ON c.category_id = p.category_id
GROUP BY c.category_id, c.category_name
ORDER BY net_sales DESC;

-- 7) Average order value per month (completed + succeeded)
SELECT t.sales_month,
       COUNT(*)             AS orders,
       ROUND(AVG(t.order_total), 2) AS avg_order_value
FROM (SELECT DATE_FORMAT(o.completion_date, '%Y-%m') AS sales_month,
             o.order_id,
             SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS order_total
      FROM Orders o
      JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
      JOIN Vendor_Orders vo ON vo.order_id = o.order_id
      JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
      WHERE o.order_status = 'completed' AND o.completion_date IS NOT NULL
      GROUP BY DATE_FORMAT(o.completion_date, '%Y-%m'), o.order_id) t
GROUP BY t.sales_month
ORDER BY t.sales_month;

-- 8) Top customers by completed spend
SELECT u.full_name,
       COUNT(DISTINCT o.order_id) AS completed_orders,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS total_spent
FROM Users u
JOIN Orders o         ON o.user_id = u.user_id
                     AND o.order_status = 'completed' AND o.completion_date IS NOT NULL
JOIN Payments p       ON p.order_id = o.order_id AND p.payment_status = 'succeeded'
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
GROUP BY u.user_id, u.full_name
ORDER BY total_spent DESC;

-- 9) Discount impact: only order lines that used a promotion
SELECT o.order_id, p.product_name, oi.quantity,
       oi.unit_price_before_discount, oi.discount_applied_per_unit,
       ROUND(100 * oi.discount_applied_per_unit / oi.unit_price_before_discount, 1) AS discount_percent
FROM Order_Items oi
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o           ON o.order_id = vo.order_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE oi.discount_applied_per_unit > 0
ORDER BY o.order_id;

-- 10) Open orders (NOT counted as sales yet): pending / processing, with value
SELECT o.order_id, o.order_status, p.payment_status,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS open_value
FROM Orders o
JOIN Payments p       ON p.order_id = o.order_id
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
WHERE o.order_status IN ('pending', 'processing')
GROUP BY o.order_id, o.order_status, p.payment_status
ORDER BY o.order_id;
