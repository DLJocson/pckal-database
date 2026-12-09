/*
    File: database/03_queries/a_crud/products_and_listings.sql
    Target Object(s): Products, CPU_Specifications, Vendor_Products, Inventory
    Description: CRUD examples for a product, its CPU specification, a vendor listing, and its inventory row.
                 Runs inside a transaction and ends with ROLLBACK, so sample data is unchanged.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

START TRANSACTION;

-- CREATE: product (category 2 = CPUs), CPU spec, vendor listing, inventory row
INSERT INTO Products (category_id, product_name, brand, model_number, description)
VALUES (2, 'AMD Ryzen 9 7950X Processor', 'AMD', '7950X',
        '16-core, 32-thread AM5 desktop processor.');
SET @new_product_id = LAST_INSERT_ID();

INSERT INTO CPU_Specifications (product_id, socket_type, core_count, thread_count, base_clock_ghz, boost_clock_ghz, tdp_watts)
VALUES (@new_product_id, 'AM5', 16, 32, 4.50, 5.70, 170);

INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price)
VALUES (1, @new_product_id, 'PF-CPU-7950X', 32900.00);
SET @new_listing_id = LAST_INSERT_ID();

INSERT INTO Inventory (vendor_product_id, quantity_on_hand, low_stock_threshold)
VALUES (@new_listing_id, 10, 3);

-- READ: the new listing with its product, vendor, stock, and CPU spec
SELECT vp.vendor_product_id, p.product_name, p.brand, v.store_name,
       vp.price, vp.listing_status, i.quantity_on_hand, c.socket_type, c.core_count
FROM Vendor_Products vp
JOIN Products p                ON p.product_id = vp.product_id
JOIN Vendors v                 ON v.vendor_id = vp.vendor_id
JOIN Inventory i               ON i.vendor_product_id = vp.vendor_product_id
LEFT JOIN CPU_Specifications c ON c.product_id = p.product_id
WHERE vp.vendor_product_id = @new_listing_id;

-- UPDATE: price, low-stock threshold, and listing status
UPDATE Vendor_Products
SET price = 31900.00
WHERE vendor_product_id = @new_listing_id;

UPDATE Inventory
SET low_stock_threshold = 2
WHERE vendor_product_id = @new_listing_id;

UPDATE Vendor_Products
SET listing_status = 'inactive'
WHERE vendor_product_id = @new_listing_id;

SELECT vendor_product_id, price, listing_status
FROM Vendor_Products
WHERE vendor_product_id = @new_listing_id;

-- DELETE: only the rows created above, children first
DELETE FROM Inventory          WHERE vendor_product_id = @new_listing_id;
DELETE FROM Vendor_Products    WHERE vendor_product_id = @new_listing_id;
DELETE FROM CPU_Specifications WHERE product_id        = @new_product_id;
DELETE FROM Products           WHERE product_id        = @new_product_id;

-- Expect 0
SELECT COUNT(*) AS remaining_demo_rows FROM Products WHERE product_id = @new_product_id;

ROLLBACK;
