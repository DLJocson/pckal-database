/*
    File: database/08_tests/concurrency/session_b.sql
    Target Object(s): Shopping_Carts, Cart_Items, Vendor_Products, Inventory, Inventory_Transactions, Orders, Vendor_Orders, Order_Items, Payments, sp_checkout_cart
    Description: Second concurrent session for the overselling test, attempting to purchase the same limited-stock listing as session_a.sql.
    Prerequisites: database/08_tests/concurrency/session_a.sql, schema, sample data, checkout procedure, and inventory programmability scripts.
*/
