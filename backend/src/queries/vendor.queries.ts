/*
    File: backend/src/queries/vendor.queries.ts
    Target Object(s): Vendors, Vendor_Products, Inventory, Inventory_Transactions, Promotions, Vendor_Orders, Orders, Order_Items, Payments, Shipments; vw_low_stock_inventory, vw_vendor_sales_summary, vw_vendor_ratings
    Description: Parameterized queries for the vendor domain, all scoped by Vendors.user_id: listings join, inventory + transaction history, fulfillment suborders with shipments, promotions, and dashboard summaries.
    Prerequisites: backend/src/config/database.config.ts vendor pool; database/04_programmability/views/*
*/

export const vendorQueries = {
  vendorByUserId: `
    SELECT vendor_id, user_id, store_name, store_description, business_address,
           contact_number, account_status, created_at
    FROM Vendors
    WHERE user_id = ?`,

  updateVendorProfile: `
    UPDATE Vendors
    SET store_name = COALESCE(?, store_name),
        store_description = COALESCE(?, store_description),
        business_address = COALESCE(?, business_address),
        contact_number = COALESCE(?, contact_number)
    WHERE vendor_id = ?`,

  listings: `
    SELECT vp.vendor_product_id, vp.product_id, p.product_name, p.brand,
           p.model_number, p.variant, c.category_name,
           vp.seller_sku, vp.price, vp.listing_status, vp.listed_at,
           COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold
    FROM Vendor_Products vp
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
    WHERE vp.vendor_id = ?
    ORDER BY vp.listed_at DESC`,

  listingById: `
    SELECT vp.vendor_product_id, vp.vendor_id, vp.product_id, p.product_name,
           vp.seller_sku, vp.price, vp.listing_status
    FROM Vendor_Products vp
    JOIN Products p ON p.product_id = vp.product_id
    WHERE vp.vendor_product_id = ?`,

  productExists: `SELECT product_id FROM Products WHERE product_id = ?`,

  insertListing: `
    INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price, listing_status)
    VALUES (?, ?, ?, ?, ?)`,

  insertInventory: `
    INSERT INTO Inventory (vendor_product_id, quantity_on_hand, low_stock_threshold)
    VALUES (?, ?, ?)`,

  updateListing: `
    UPDATE Vendor_Products
    SET seller_sku = COALESCE(?, seller_sku),
        price = COALESCE(?, price),
        listing_status = COALESCE(?, listing_status)
    WHERE vendor_product_id = ? AND vendor_id = ?`,

  updateInventoryStock: `
    UPDATE Inventory
    SET quantity_on_hand = ?, low_stock_threshold = COALESCE(?, low_stock_threshold)
    WHERE vendor_product_id = ?`,

  deleteListing: `DELETE FROM Vendor_Products WHERE vendor_product_id = ? AND vendor_id = ?`,

  listingReferenceCounts: `
    SELECT
      (SELECT COUNT(*) FROM Order_Items oi WHERE oi.vendor_product_id = ?) AS order_items,
      (SELECT COUNT(*) FROM Inventory_Transactions t WHERE t.vendor_product_id = ?) AS transactions,
      (SELECT COUNT(*) FROM Cart_Items ci WHERE ci.vendor_product_id = ?) AS cart_items,
      (SELECT COUNT(*) FROM Promotions pr WHERE pr.vendor_product_id = ?) AS promotions`,

  inventory: `
    SELECT inv.vendor_product_id, inv.quantity_on_hand, inv.low_stock_threshold,
           inv.updated_at, vp.vendor_id, vp.product_id, p.product_name, p.brand,
           vp.seller_sku, vp.listing_status
    FROM Inventory inv
    JOIN Vendor_Products vp ON vp.vendor_product_id = inv.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE vp.vendor_id = ?
    ORDER BY p.product_name`,

  inventoryByListing: `
    SELECT vendor_product_id, quantity_on_hand, low_stock_threshold, updated_at
    FROM Inventory
    WHERE vendor_product_id = ?`,

  inventoryByListingDetail: `
    SELECT inv.vendor_product_id, vp.product_id, p.product_name, p.brand,
           vp.seller_sku, vp.listing_status, inv.quantity_on_hand,
           inv.low_stock_threshold, inv.updated_at
    FROM Inventory inv
    JOIN Vendor_Products vp ON vp.vendor_product_id = inv.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE inv.vendor_product_id = ?`,

  inventoryTransactions: `
    SELECT ordered.inventory_transaction_id, ordered.vendor_product_id, ordered.transaction_type,
           ordered.quantity_change, ordered.balance_after, ordered.reason, ordered.transaction_date
    FROM (
      SELECT t.inventory_transaction_id, t.vendor_product_id, t.transaction_type,
             t.quantity_change, t.reason, t.transaction_date,
             SUM(t.quantity_change) OVER (
               PARTITION BY t.vendor_product_id
               ORDER BY t.transaction_date ASC, t.inventory_transaction_id ASC
             ) AS balance_after
      FROM Inventory_Transactions t
      JOIN Vendor_Products vp ON vp.vendor_product_id = t.vendor_product_id
      WHERE vp.vendor_id = ? AND t.vendor_product_id = ?
    ) ordered
    ORDER BY ordered.transaction_date DESC, ordered.inventory_transaction_id DESC
    LIMIT 200`,

  lowStock: `
    SELECT vendor_product_id, vendor_id, vendor_name, vendor_status, product_id,
           product_name, brand, category_name, seller_sku, listing_status,
           quantity_on_hand, low_stock_threshold, units_below_threshold, stock_alert_status
    FROM vw_low_stock_inventory
    WHERE vendor_id = ?`,

  promotions: `
    SELECT pr.promotion_id, pr.vendor_product_id, pr.discount_type, pr.discount_value,
           pr.start_date, pr.end_date, pr.created_at, p.product_name,
           CASE
             WHEN CURDATE() BETWEEN pr.start_date AND pr.end_date THEN 'active'
             WHEN CURDATE() < pr.start_date THEN 'upcoming'
             ELSE 'expired'
           END AS promo_state
    FROM Promotions pr
    JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE vp.vendor_id = ?
    ORDER BY pr.start_date DESC`,

  promotionById: `
    SELECT pr.promotion_id, pr.vendor_product_id, pr.discount_type, pr.discount_value,
           pr.start_date, pr.end_date, vp.vendor_id
    FROM Promotions pr
    JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
    WHERE pr.promotion_id = ?`,

  insertPromotion: `
    INSERT INTO Promotions (vendor_product_id, discount_type, discount_value, start_date, end_date)
    VALUES (?, ?, ?, ?, ?)`,

  updatePromotion: `
    UPDATE Promotions
    SET vendor_product_id = COALESCE(?, vendor_product_id),
        discount_type = COALESCE(?, discount_type),
        discount_value = COALESCE(?, discount_value),
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date)
    WHERE promotion_id = ?`,

  deletePromotion: `DELETE FROM Promotions WHERE promotion_id = ?`,

  salesSummary: `
    SELECT vendor_id, vendor_name, vendor_status, completed_suborders_count,
           total_units_sold, gross_sales, total_discounts, net_sales
    FROM vw_vendor_sales_summary
    WHERE vendor_id = ?`,

  vendorRating: `
    SELECT vendor_id, vendor_name, vendor_status, seller_rating_count, avg_seller_rating
    FROM vw_vendor_ratings
    WHERE vendor_id = ?`,

  monthlySalesByVendor: `
    SELECT YEAR(o.completion_date) AS sales_year,
           MONTH(o.completion_date) AS sales_month,
           DATE_FORMAT(o.completion_date, '%Y-%m') AS year_month_label,
           COUNT(DISTINCT vo.vendor_order_id) AS completed_suborders_count,
           COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
           ROUND(COALESCE(SUM(oi.unit_price_before_discount * oi.quantity), 0.00), 2) AS gross_sales,
           ROUND(COALESCE(SUM(oi.discount_applied_per_unit * oi.quantity), 0.00), 2) AS total_discounts,
           ROUND(COALESCE(SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity), 0.00), 2) AS net_sales
    FROM Vendor_Orders vo
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Payments pay ON pay.order_id = o.order_id
    JOIN Order_Items oi ON oi.vendor_order_id = vo.vendor_order_id
    WHERE vo.vendor_id = ?
      AND vo.vendor_order_status = 'completed'
      AND o.order_status = 'completed'
      AND o.completion_date IS NOT NULL
      AND pay.payment_status = 'succeeded'
    GROUP BY YEAR(o.completion_date), MONTH(o.completion_date), DATE_FORMAT(o.completion_date, '%Y-%m')
    ORDER BY sales_year DESC, sales_month DESC`,

  salesByProductForVendor: `
    SELECT p.product_id, p.product_name, p.brand,
           COALESCE(SUM(oi.quantity), 0) AS units_sold,
           ROUND(COALESCE(SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity), 0.00), 2) AS net_sales
    FROM Vendor_Orders vo
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Payments pay ON pay.order_id = o.order_id
    JOIN Order_Items oi ON oi.vendor_order_id = vo.vendor_order_id
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE vo.vendor_id = ?
      AND vo.vendor_order_status = 'completed'
      AND o.order_status = 'completed'
      AND o.completion_date IS NOT NULL
      AND pay.payment_status = 'succeeded'
    GROUP BY p.product_id, p.product_name, p.brand
    ORDER BY net_sales DESC, units_sold DESC`,

  adjustInventoryCall: `CALL sp_adjust_inventory(?, ?, ?, ?)`,
  statusUpdateCall: `CALL sp_update_vendor_order_status(?, ?, ?, ?)`,

  shipmentsForVendorOrder: `
    SELECT shipment_id, vendor_order_id, shipment_status, carrier_name,
           tracking_number, shipped_at, delivered_at
    FROM Shipments
    WHERE vendor_order_id = ?
    ORDER BY shipment_id DESC`,

  updateShipment: `
    UPDATE Shipments
    SET carrier_name = COALESCE(?, carrier_name),
        tracking_number = COALESCE(?, tracking_number),
        shipment_status = COALESCE(?, shipment_status)
    WHERE shipment_id = ? AND vendor_order_id = ?`,
};
