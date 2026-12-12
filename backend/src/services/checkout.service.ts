/*
    File: backend/src/services/checkout.service.ts
    Target Object(s): sp_checkout_cart, Orders, Vendor_Orders, Order_Items, Payments, Shipments, Inventory_Transactions)
    Description: Checkout service. Validates the active cart belongs to the user, invokes CALL sp_checkout_cart with shipping address, payment method, and transaction reference, and returns the created order summary. Relies on the procedure's transaction for atomicity.
    Prerequisites: backend/src/config/database.config.ts app pool, sp_checkout_cart EXECUTE grant on pckal_app_readwrite
*/
