/*
    File: database/06_performance/explain/product_search_explain.sql
    Target Object(s): Products, Categories, CPU_Specifications,
                      GPU_Specifications, Vendor_Products, Vendors,
                      Inventory, Promotions
    Description: EXPLAIN statements for catalog keyword, category,
                 specification, price, stock, and promotion searches.
    Prerequisites: Catalog schema, sample data, and catalog indexes.
*/

USE pckal_db;

-- 1) Keyword search across product names
EXPLAIN FORMAT=JSON
SELECT p.product_id, p.product_name, p.brand
FROM Products p
WHERE p.product_name LIKE '%RTX%'
ORDER BY p.product_name;

-- 2) GPU chipset and VRAM search
EXPLAIN FORMAT=JSON
SELECT p.product_name, g.chipset, g.vram_capacity_gb
FROM Products p
JOIN GPU_Specifications g
  ON g.product_id = p.product_id
WHERE g.chipset LIKE '%RTX%'
   OR g.vram_capacity_gb >= 12
ORDER BY p.product_name;

-- 3) Category and price-range search
EXPLAIN FORMAT=JSON
SELECT p.product_name, v.store_name, vp.price
FROM Vendor_Products vp
JOIN Products p
  ON p.product_id = vp.product_id
JOIN Categories c
  ON c.category_id = p.category_id
JOIN Vendors v
  ON v.vendor_id = vp.vendor_id
WHERE c.category_name = 'CPUs'
  AND vp.listing_status = 'active'
  AND vp.price BETWEEN 10000 AND 25000
ORDER BY vp.price;

-- 4) Brand and CPU specification search
EXPLAIN FORMAT=JSON
SELECT p.product_name, p.brand, s.socket_type, s.core_count
FROM Products p
JOIN CPU_Specifications s
  ON s.product_id = p.product_id
WHERE p.brand IN ('AMD', 'Intel')
  AND s.socket_type = 'AM5'
  AND s.core_count >= 8
ORDER BY p.brand, s.core_count DESC;

-- 5) Active listings with available stock
EXPLAIN FORMAT=JSON
SELECT p.product_name, v.store_name, i.quantity_on_hand
FROM Vendor_Products vp
JOIN Products p
  ON p.product_id = vp.product_id
JOIN Vendors v
  ON v.vendor_id = vp.vendor_id
JOIN Inventory i
  ON i.vendor_product_id = vp.vendor_product_id
WHERE vp.listing_status = 'active'
  AND i.quantity_on_hand > 0
ORDER BY p.product_name, v.store_name;

-- 6) Cheapest active listing for each product
EXPLAIN FORMAT=JSON
SELECT p.product_name, v.store_name, vp.price AS lowest_price
FROM Vendor_Products vp
JOIN Products p
  ON p.product_id = vp.product_id
JOIN Vendors v
  ON v.vendor_id = vp.vendor_id
WHERE vp.listing_status = 'active'
  AND vp.price = (
      SELECT MIN(vp2.price)
      FROM Vendor_Products vp2
      WHERE vp2.product_id = vp.product_id
        AND vp2.listing_status = 'active'
  )
ORDER BY p.product_name;