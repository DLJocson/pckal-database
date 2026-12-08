/*
    File: database/08_tests/concurrency/verify_no_oversell.sql
    Target Object(s): Inventory, Inventory_Transactions, Vendor_Products, Order_Items, Vendor_Orders, Orders
    Description: Post-concurrency verification queries confirming that stock never becomes negative and recorded deductions match completed order quantities.
    Prerequisites: Completion of database/08_tests/concurrency/session_a.sql and session_b.sql against a seeded test database.
*/
