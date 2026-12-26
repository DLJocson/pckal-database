/*
    File: database/08_tests/concurrency/00_setup.sql
    Target Object(s): Inventory, Inventory_Transactions, Shopping_Carts, Cart_Items, sp_adjust_inventory
    Description: Prepares the overselling test. Sets listing 36 to a stock of 1 and creates one active
                 cart (1 unit of listing 36) for each of users 9 and 37.
    Prerequisites: Schema, sample data, and programmability scripts. Disposable test database only.
                   Run once, before session_a.sql and session_b.sql.
    Note: If step 1 fails with "adjustment requires a non-zero quantity_change", the stock is already 1.
          Skip step 1 and run steps 2 and 3.
*/

ALTER TABLE pckal_db.Orders AUTO_INCREMENT = 49;

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pckal_db;

-- 1) Reduce the stock of listing 36 to exactly 1 unit.
SET @current_stock = (SELECT quantity_on_hand FROM Inventory WHERE vendor_product_id = 36);
CALL sp_adjust_inventory(36, 'adjustment', 1 - @current_stock, 'concurrency test setup');

-- 2) Create one active cart per customer, each holding 1 unit of listing 36.
INSERT INTO Shopping_Carts (user_id, cart_status) VALUES (9, 'active');
INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity) VALUES (LAST_INSERT_ID(), 36, 1);

INSERT INTO Shopping_Carts (user_id, cart_status) VALUES (37, 'active');
INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity) VALUES (LAST_INSERT_ID(), 36, 1);

-- 3) Confirm the starting state. Expected: stock_before = 1 and two active carts (users 9 and 37).
SELECT quantity_on_hand AS stock_before
FROM Inventory
WHERE vendor_product_id = 36;

SELECT cart_id, user_id, cart_status
FROM Shopping_Carts
WHERE user_id IN (9, 37) AND cart_status = 'active';