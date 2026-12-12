/*
    File: backend/src/services/cart.service.ts
    Target Object(s): Shopping_Carts, Cart_Items, Inventory, Vendor_Products; vw_vendor_listing_pricing
    Description: Cart service. Finds or creates the user's active cart, validates listing status and stock before insert/update/delete of Cart_Items, and returns the vendor-grouped cart view used by the Cart and Checkout pages.
    Prerequisites: backend/src/config/database.config.ts app pool, backend/src/queries/cart.queries.ts, uq_shopping_carts_active_user_id invariant, Cart_Items DELETE grant
*/
