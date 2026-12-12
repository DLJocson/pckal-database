/*
    File: backend/src/queries/cart.queries.ts
    Target Object(s): Shopping_Carts, Cart_Items, Inventory, Vendor_Products; vw_vendor_listing_pricing
    Description: Parameterized queries for cart retrieval and mutation support: find/create the user's active cart (uq_shopping_carts_active_user_id), list cart items joined to listing pricing and stock, and vendor-grouped cart assembly.
    Prerequisites: database/01_schema Shopping_Carts/Cart_Items; backend/src/config/database.config.ts app pool
*/

export const cartQueries = {
  findActiveCart: `
    SELECT cart_id, user_id, cart_status
    FROM Shopping_Carts
    WHERE user_id = ? AND cart_status = 'active'
    LIMIT 1`,

  findCartById: `
    SELECT cart_id, user_id, cart_status
    FROM Shopping_Carts
    WHERE cart_id = ?`,

  createActiveCart: `
    INSERT INTO Shopping_Carts (user_id, cart_status)
    VALUES (?, 'active')`,

  cartItems: `
    SELECT ci.cart_item_id, ci.vendor_product_id, ci.quantity,
           p.product_name, p.brand,
           vp.vendor_id, v.store_name AS vendor_name, vp.seller_sku,
           vp.listing_status,
           COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold,
           vlp.regular_price, vlp.effective_price, vlp.discount_per_unit
    FROM Cart_Items ci
    JOIN Vendor_Products vp ON vp.vendor_product_id = ci.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Vendors v ON v.vendor_id = vp.vendor_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
    LEFT JOIN vw_vendor_listing_pricing vlp ON vlp.vendor_product_id = vp.vendor_product_id
    WHERE ci.cart_id = ?
    ORDER BY v.store_name, p.product_name`,

  findCartItem: `
    SELECT ci.cart_item_id, ci.cart_id, ci.vendor_product_id, ci.quantity,
           sc.user_id AS cart_user_id
    FROM Cart_Items ci
    JOIN Shopping_Carts sc ON sc.cart_id = ci.cart_id
    WHERE ci.cart_item_id = ?`,

  findCartItemByListing: `
    SELECT cart_item_id, quantity
    FROM Cart_Items
    WHERE cart_id = ? AND vendor_product_id = ?`,

  insertCartItem: `
    INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity)
    VALUES (?, ?, ?)`,

  updateCartItemQty: `
    UPDATE Cart_Items
    SET quantity = ?
    WHERE cart_item_id = ?`,

  deleteCartItem: `
    DELETE FROM Cart_Items
    WHERE cart_item_id = ?`,

  listingForCart: `
    SELECT vp.vendor_product_id, vp.vendor_id, v.store_name AS vendor_name,
           v.account_status AS vendor_status, vp.product_id, vp.listing_status,
           COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand
    FROM Vendor_Products vp
    JOIN Vendors v ON v.vendor_id = vp.vendor_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
    WHERE vp.vendor_product_id = ?`,

  checkoutCall: `CALL sp_checkout_cart(?, ?, ?, ?, ?, @pckal_order_id)`,
  readOrderId: `SELECT @pckal_order_id AS order_id`,
};
