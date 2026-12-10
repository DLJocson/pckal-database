/*
    File: database/03_queries/b_retrieval/product_search.sql
    Target Object(s): Products, Categories, CPU_Specifications, GPU_Specifications, Vendor_Products, Vendors, Inventory, Promotions
    Description: Product search and filter queries: keyword, category, price range, brand, CPU/GPU specs, stock, cheapest listing, and active promotions. Read-only.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

-- Demo date for active promotions (use CURDATE() for live data)
SET @as_of = '2026-11-21';

-- 1) Catalog view: every active listing with regular price, current price, and stock
SELECT vp.vendor_product_id, p.product_name, v.store_name,
       vp.price AS regular_price,
       CASE
         WHEN pr.promotion_id IS NULL THEN vp.price
         WHEN pr.discount_type = 'percentage' THEN ROUND(vp.price * (1 - pr.discount_value / 100), 2)
         ELSE GREATEST(vp.price - pr.discount_value, 0)
       END AS current_price,
       i.quantity_on_hand
FROM Vendor_Products vp
JOIN Products p   ON p.product_id = vp.product_id
JOIN Vendors v    ON v.vendor_id = vp.vendor_id
JOIN Inventory i  ON i.vendor_product_id = vp.vendor_product_id
LEFT JOIN Promotions pr
       ON pr.vendor_product_id = vp.vendor_product_id
      AND @as_of BETWEEN pr.start_date AND pr.end_date
WHERE vp.listing_status = 'active'
ORDER BY p.product_name, current_price;

-- 2) Keyword search: "RTX" in the product name or the GPU chipset
SELECT DISTINCT p.product_id, p.product_name, p.brand, g.chipset
FROM Products p
LEFT JOIN GPU_Specifications g ON g.product_id = p.product_id
WHERE p.product_name LIKE '%RTX%'
   OR g.chipset LIKE '%RTX%'
ORDER BY p.product_name;

-- 3) Category + price range: CPUs listed between 10,000 and 25,000
SELECT p.product_name, v.store_name, vp.price
FROM Vendor_Products vp
JOIN Products p   ON p.product_id = vp.product_id
JOIN Categories c ON c.category_id = p.category_id
JOIN Vendors v    ON v.vendor_id = vp.vendor_id
WHERE c.category_name = 'CPUs'
  AND vp.listing_status = 'active'
  AND vp.price BETWEEN 10000 AND 25000
ORDER BY vp.price;

-- 4) Parent category search: everything under "PC Components"
SELECT p.product_name, c.category_name AS category, parent.category_name AS parent_category
FROM Products p
JOIN Categories c      ON c.category_id = p.category_id
LEFT JOIN Categories parent ON parent.category_id = c.parent_category_id
WHERE c.category_name = 'PC Components'
   OR parent.category_name = 'PC Components'
ORDER BY c.category_name, p.product_name;

-- 5) Brand filter: AMD or Intel processors only
SELECT p.product_name, p.brand, s.socket_type, s.core_count
FROM Products p
JOIN CPU_Specifications s ON s.product_id = p.product_id
WHERE p.brand IN ('AMD', 'Intel')
ORDER BY p.brand, s.core_count DESC;

-- 6) CPU spec filter: AM5 socket with at least 8 cores
SELECT p.product_name, s.socket_type, s.core_count, s.thread_count,
       s.base_clock_ghz, s.boost_clock_ghz, s.tdp_watts
FROM Products p
JOIN CPU_Specifications s ON s.product_id = p.product_id
WHERE s.socket_type = 'AM5'
  AND s.core_count >= 8;

-- 7) GPU spec filter: at least 12 GB VRAM, cheapest listing first
SELECT p.product_name, g.chipset, g.vram_capacity_gb, g.memory_type, vp.price, v.store_name
FROM Products p
JOIN GPU_Specifications g ON g.product_id = p.product_id
JOIN Vendor_Products vp   ON vp.product_id = p.product_id AND vp.listing_status = 'active'
JOIN Vendors v            ON v.vendor_id = vp.vendor_id
WHERE g.vram_capacity_gb >= 12
ORDER BY vp.price;

-- 8) In-stock only: active listings with at least 1 unit
SELECT p.product_name, v.store_name, i.quantity_on_hand
FROM Vendor_Products vp
JOIN Products p  ON p.product_id = vp.product_id
JOIN Vendors v   ON v.vendor_id = vp.vendor_id
JOIN Inventory i ON i.vendor_product_id = vp.vendor_product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand > 0
ORDER BY p.product_name, v.store_name;

-- 9) Cheapest active listing for each product (subquery on MIN price)
SELECT p.product_name, v.store_name, vp.price AS lowest_price
FROM Vendor_Products vp
JOIN Products p ON p.product_id = vp.product_id
JOIN Vendors v  ON v.vendor_id = vp.vendor_id
WHERE vp.listing_status = 'active'
  AND vp.price = (SELECT MIN(vp2.price)
                  FROM Vendor_Products vp2
                  WHERE vp2.product_id = vp.product_id
                    AND vp2.listing_status = 'active')
ORDER BY p.product_name;

-- 10) Items currently on promotion (active on @as_of) with the saving per unit
SELECT p.product_name, v.store_name, vp.price AS regular_price,
       pr.discount_type, pr.discount_value, pr.end_date,
       CASE WHEN pr.discount_type = 'percentage'
            THEN ROUND(vp.price * pr.discount_value / 100, 2)
            ELSE LEAST(pr.discount_value, vp.price) END AS saving_per_unit
FROM Promotions pr
JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
JOIN Vendors v          ON v.vendor_id = vp.vendor_id
WHERE @as_of BETWEEN pr.start_date AND pr.end_date
ORDER BY pr.end_date, p.product_name;
