/*
    File: database/08_tests/concurrency/session_a.sql
    Target Object(s): Shopping_Carts, Cart_Items, Vendor_Products, Inventory, Inventory_Transactions, Orders, Vendor_Orders, Order_Items, Payments, sp_checkout_cart
    Description: First concurrent session for the overselling test, attempting to purchase a limited-stock vendor listing while session_b.sql runs in parallel.
    Prerequisites: Schema, sample data, checkout procedure, and inventory programmability scripts under database/04_programmability.
*/
