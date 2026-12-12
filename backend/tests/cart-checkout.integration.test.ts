/*
    File: backend/tests/cart-checkout.integration.test.ts
    Target Object(s): /api/cart*, POST /api/checkout; Shopping_Carts, Cart_Items, sp_checkout_cart, Orders/Payments/Shipments/Inventory_Transactions
    Description: Integration tests for cart and checkout: active-cart invariant, add/update/remove item stock validation, atomic checkout creating order + vendor suborders + payment + shipments, inventory deduction, and SQLSTATE 45000 error mapping to HTTP 400.
    Prerequisites: backend/src/app.ts, seeded pckal_db, database/08_tests/transaction_tests.sql scenarios as reference
*/
