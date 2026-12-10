/*
    File: database/03_queries/c_reports/product_and_vendor_ratings.sql
    Target Object(s): Reviews, Order_Items, Vendor_Orders, Vendor_Products, Vendors, Products
    Description: Product and seller rating reports. NULL seller ratings are ignored by AVG and COUNT. Read-only.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

-- 1) Average product rating and review count per product
SELECT p.product_name,
       COUNT(r.review_id)           AS reviews,
       ROUND(AVG(r.product_rating), 2) AS avg_product_rating
FROM Reviews r
JOIN Order_Items oi     ON oi.order_item_id = r.order_item_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
GROUP BY p.product_id, p.product_name
ORDER BY avg_product_rating DESC, reviews DESC, p.product_name;

-- 2) Top-rated products with at least 2 reviews (avoids one-review flukes)
SELECT p.product_name,
       COUNT(r.review_id) AS reviews,
       ROUND(AVG(r.product_rating), 2) AS avg_product_rating
FROM Reviews r
JOIN Order_Items oi     ON oi.order_item_id = r.order_item_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
GROUP BY p.product_id, p.product_name
HAVING COUNT(r.review_id) >= 2
ORDER BY avg_product_rating DESC, reviews DESC;

-- 3) Average seller rating per vendor (NULL seller ratings are ignored)
SELECT v.store_name,
       COUNT(r.review_id)              AS reviews_received,
       COUNT(r.seller_rating)          AS seller_ratings_given,
       ROUND(AVG(r.seller_rating), 2)  AS avg_seller_rating
FROM Reviews r
JOIN Order_Items oi   ON oi.order_item_id = r.order_item_id
JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
JOIN Vendors v        ON v.vendor_id = vo.vendor_id
GROUP BY v.vendor_id, v.store_name
ORDER BY avg_seller_rating DESC;

-- 4) Vendors: product rating vs seller rating side by side
SELECT v.store_name,
       ROUND(AVG(r.product_rating), 2) AS avg_product_rating,
       ROUND(AVG(r.seller_rating), 2)  AS avg_seller_rating
FROM Reviews r
JOIN Order_Items oi   ON oi.order_item_id = r.order_item_id
JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
JOIN Vendors v        ON v.vendor_id = vo.vendor_id
GROUP BY v.vendor_id, v.store_name
ORDER BY v.store_name;

-- 5) Rating distribution per product: how many 1-star ... 5-star reviews
SELECT p.product_name,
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
ORDER BY p.product_name;

-- 6) Units sold vs average rating per product.
SELECT p.product_name, s.units_sold, rt.avg_product_rating
FROM Products p
JOIN (SELECT vp.product_id, SUM(oi.quantity) AS units_sold
      FROM Order_Items oi
      JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
      GROUP BY vp.product_id) s ON s.product_id = p.product_id
LEFT JOIN (SELECT vp.product_id, ROUND(AVG(r.product_rating), 2) AS avg_product_rating
           FROM Reviews r
           JOIN Order_Items oi     ON oi.order_item_id = r.order_item_id
           JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
           GROUP BY vp.product_id) rt ON rt.product_id = p.product_id
ORDER BY s.units_sold DESC, p.product_name;

-- 7) Lowest rated reviews with written feedback (for moderation follow-up)
SELECT r.review_id, p.product_name, v.store_name,
       r.product_rating, r.seller_rating, r.review_text
FROM Reviews r
JOIN Order_Items oi     ON oi.order_item_id = r.order_item_id
JOIN Vendor_Orders vo   ON vo.vendor_order_id = oi.vendor_order_id
JOIN Vendors v          ON v.vendor_id = vo.vendor_id
JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE r.product_rating <= 3 OR r.seller_rating <= 3
ORDER BY r.product_rating, r.review_id;
