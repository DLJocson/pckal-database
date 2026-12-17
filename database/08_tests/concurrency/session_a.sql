/*
    File: database/08_tests/concurrency/session_a.sql
    Target Object(s): Shopping_Carts, Cart_Items, Vendor_Products, Inventory, Inventory_Transactions, Orders, Vendor_Orders, Order_Items, Payments, sp_checkout_cart
    Description: First concurrent session for the overselling test, attempting to purchase a limited-stock vendor listing while session_b.sql runs in parallel.
    Prerequisites: Schema, sample data, checkout procedure, and inventory programmability scripts under database/04_programmability.
                   Run 00_setup.sql once first. Run this file in one connection at the same time as session_b.sql.
    Expected: Exactly one of session A and session B returns an order_id; the other fails with
              "Checkout failed: one or more items are inactive, unavailable, or exceed stock."
*/

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pckal_db;

SET @cart_id = (SELECT cart_id FROM Shopping_Carts WHERE user_id = 9 AND cart_status = 'active');

CALL sp_checkout_cart(@cart_id, 9, 'Session A Address, Manila', 'cash_on_delivery', NULL, @order_id);

SELECT @order_id AS session_a_order_id;
