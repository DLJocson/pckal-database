/*
    File: database/03_queries/b_retrieval/joins_and_subqueries.sql
    Target Object(s): Users, Roles, User_Roles, Vendors, Categories, Products, Vendor_Products, Orders, Vendor_Orders, Order_Items, Reviews
    Description: JOIN and subquery examples: inner, left, self, anti-join, scalar, correlated, IN, NOT EXISTS, and derived tables. Read-only.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

-- ---------------- JOINS ----------------

-- J1) INNER JOIN across 7 tables: who bought what, from which vendor
SELECT o.order_id, u.full_name AS customer, v.store_name AS vendor,
       p.product_name, oi.quantity,
       oi.unit_price_before_discount, oi.discount_applied_per_unit
FROM Orders o
JOIN Users u          ON u.user_id = o.user_id
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Vendors v        ON v.vendor_id = vo.vendor_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p       ON p.product_id = vp.product_id
ORDER BY o.order_id, p.product_name;

-- J2) LEFT JOIN: every listing with units sold, including never-sold listings (0).
SELECT vp.vendor_product_id, v.store_name, p.product_name,
       COALESCE(s.units_sold, 0) AS units_sold
FROM Vendor_Products vp
JOIN Vendors v  ON v.vendor_id = vp.vendor_id
JOIN Products p ON p.product_id = vp.product_id
LEFT JOIN (SELECT vendor_product_id, SUM(quantity) AS units_sold
           FROM Order_Items
           GROUP BY vendor_product_id) s
       ON s.vendor_product_id = vp.vendor_product_id
ORDER BY units_sold DESC, vp.vendor_product_id;

-- J3) LEFT JOIN anti-join: customers who have never placed an order
SELECT u.user_id, u.full_name, u.account_status
FROM Users u
JOIN User_Roles ur ON ur.user_id = u.user_id
JOIN Roles r       ON r.role_id = ur.role_id AND r.role_name = 'customer'
LEFT JOIN Orders o ON o.user_id = u.user_id
WHERE o.order_id IS NULL
ORDER BY u.user_id;

-- J4) SELF JOIN: each category with its parent category
SELECT c.category_name, COALESCE(parent.category_name, '(top level)') AS parent_category
FROM Categories c
LEFT JOIN Categories parent ON parent.category_id = c.parent_category_id
ORDER BY parent_category, c.category_name;

-- J5) Orders that were split across more than one vendor
SELECT vo.order_id, COUNT(DISTINCT vo.vendor_id) AS vendor_count
FROM Vendor_Orders vo
GROUP BY vo.order_id
HAVING COUNT(DISTINCT vo.vendor_id) > 1
ORDER BY vo.order_id;

-- J6) Users who hold more than one application role
SELECT u.username, COUNT(*) AS role_count,
       GROUP_CONCAT(r.role_name ORDER BY r.role_name) AS roles
FROM Users u
JOIN User_Roles ur ON ur.user_id = u.user_id
JOIN Roles r       ON r.role_id = ur.role_id
GROUP BY u.user_id, u.username
HAVING COUNT(*) > 1;

-- ---------------- SUBQUERIES ----------------

-- S1) Scalar subquery: listings priced above the overall average listing price
SELECT p.product_name, v.store_name, vp.price
FROM Vendor_Products vp
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v  ON v.vendor_id = vp.vendor_id
WHERE vp.price > (SELECT AVG(price) FROM Vendor_Products)
ORDER BY vp.price DESC;

-- S2) Correlated subquery: listings priced above the average for the SAME product
SELECT p.product_name, v.store_name, vp.price
FROM Vendor_Products vp
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v  ON v.vendor_id = vp.vendor_id
WHERE vp.price > (SELECT AVG(vp2.price)
                  FROM Vendor_Products vp2
                  WHERE vp2.product_id = vp.product_id)
ORDER BY p.product_name;

-- S3) IN subquery: customers who ordered anything from PixelForge Computers
SELECT u.user_id, u.full_name
FROM Users u
WHERE u.user_id IN (SELECT o.user_id
                    FROM Orders o
                    JOIN Vendor_Orders vo ON vo.order_id = o.order_id
                    JOIN Vendors v        ON v.vendor_id = vo.vendor_id
                    WHERE v.store_name = 'PixelForge Computers')
ORDER BY u.user_id;

-- S4) NOT EXISTS: purchased items from completed orders that have no review yet
SELECT oi.order_item_id, o.order_id, u.full_name AS customer, p.product_name
FROM Order_Items oi
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Orders o           ON o.order_id = vo.order_id
JOIN Users u            ON u.user_id = o.user_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE o.order_status = 'completed'
  AND NOT EXISTS (SELECT 1 FROM Reviews r WHERE r.order_item_id = oi.order_item_id)
ORDER BY o.order_id, oi.order_item_id;

-- S5) Derived table: each customer's most recent order
SELECT u.full_name, o.order_id, o.order_date, o.order_status
FROM Orders o
JOIN (SELECT user_id, MAX(order_date) AS last_order_date
      FROM Orders
      GROUP BY user_id) latest
  ON latest.user_id = o.user_id AND latest.last_order_date = o.order_date
JOIN Users u ON u.user_id = o.user_id
ORDER BY u.full_name;

-- S6) Subquery in SELECT: listing count per vendor next to the vendor name
SELECT v.store_name,
       (SELECT COUNT(*) FROM Vendor_Products vp WHERE vp.vendor_id = v.vendor_id) AS listing_count
FROM Vendors v
ORDER BY v.store_name;

-- S7) Orders whose net total is above the average order total
SELECT t.order_id, t.order_total
FROM (SELECT o.order_id,
             SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS order_total
      FROM Orders o
      JOIN Vendor_Orders vo ON vo.order_id = o.order_id
      JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
      GROUP BY o.order_id) t
WHERE t.order_total > (SELECT AVG(x.order_total)
                       FROM (SELECT SUM((oi2.unit_price_before_discount - oi2.discount_applied_per_unit) * oi2.quantity) AS order_total
                             FROM Vendor_Orders vo2
                             JOIN Order_Items oi2 ON oi2.vendor_order_id = vo2.vendor_order_id
                             GROUP BY vo2.order_id) x)
ORDER BY t.order_total DESC;
