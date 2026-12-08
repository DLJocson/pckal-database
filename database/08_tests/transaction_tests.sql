/*
    File: database/08_tests/transaction_tests.sql
    Target Object(s): Shopping_Carts, Cart_Items, Orders, Vendor_Orders, Order_Items, Payments, Inventory, Inventory_Transactions, sp_checkout_cart, fn_calculate_order_total
    Description: Transaction tests verifying atomic checkout behavior, inventory deduction, order and payment consistency, and rollback safety.
    Prerequisites: Schema, sample data, functions, procedures, and triggers under database/04_programmability.
*/
