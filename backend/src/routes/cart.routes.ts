/*
    File: backend/src/routes/cart.routes.ts
    Target Object(s): GET /api/cart, POST /api/cart/items, PATCH/DELETE /api/cart/items/:id
    Description: Customer cart routes. Gets or lazily creates the user's single active Shopping_Carts row (enforced by uq_shopping_carts_active_user_id), adds/updates/removes Cart_Items with stock validation, and returns vendor-grouped cart priced via vw_vendor_listing_pricing.
    Prerequisites: backend/src/services/cart.service.ts, svc_pckal_app pool (INSERT/UPDATE/DELETE Cart_Items), Shopping_Carts/Cart_Items/Inventory
*/
