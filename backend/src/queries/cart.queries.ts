/*
    File: backend/src/queries/cart.queries.ts
    Target Object(s): Shopping_Carts, Cart_Items, Inventory, Vendor_Products; vw_vendor_listing_pricing
    Description: Parameterized queries for cart retrieval and mutation support: find/create the user's active cart (uq_shopping_carts_active_user_id), list cart items joined to listing pricing and stock, and vendor-grouped cart assembly.
    Prerequisites: database/01_schema Shopping_Carts/Cart_Items; backend/src/config/database.config.ts app pool
*/
