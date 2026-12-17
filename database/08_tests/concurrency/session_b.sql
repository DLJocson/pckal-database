/*
    File: database/08_tests/concurrency/session_b.sql
    Target Object(s): Shopping_Carts, Cart_Items, Vendor_Products, Inventory, Inventory_Transactions, Orders, Vendor_Orders, Order_Items, Payments, sp_checkout_cart
    Description: Second concurrent session for the overselling test, attempting to purchase the same limited-stock listing as session_a.sql.
    Prerequisites: database/08_tests/concurrency/session_a.sql, schema, sample data, checkout procedure, and inventory programmability scripts.
                   Run in a second connection at the same time as session_a.sql.
    Expected: Exactly one of session A and session B returns an order_id; the other fails with
              "Checkout failed: one or more items are inactive, unavailable, or exceed stock."
*/

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pckal_db;

SET @cart_id = (SELECT cart_id FROM Shopping_Carts WHERE user_id = 37 AND cart_status = 'active');

CALL sp_checkout_cart(@cart_id, 37, 'Session B Address, Manila', 'cash_on_delivery', NULL, @order_id);

SELECT @order_id AS session_b_order_id;
