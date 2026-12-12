/*
    File: backend/src/queries/orders.queries.ts
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews, Users; fn_calculate_order_total
    Description: Parameterized queries for customer order history and detail: orders with nested vendor suborders, items, payment, latest shipment per vendor_order_id, reviews, and the derived overall_status computation (Orders.order_status has no 'shipped' value).
    Prerequisites: database/01_schema e_orders_and_fulfillment tables; backend/src/config/database.config.ts pools
*/

export const ordersQueries = {
  listUserOrders: `
    SELECT o.order_id, o.order_status, o.shipping_address, o.order_date, o.completion_date,
           pay.payment_method, pay.payment_status, pay.transaction_reference,
           pay.amount_paid, pay.paid_at,
           (SELECT COUNT(*) FROM Order_Items oi
              JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
             WHERE vo.order_id = o.order_id) AS item_count
    FROM Orders o
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    WHERE o.user_id = ?
    ORDER BY o.order_date DESC`,

  orderById: `
    SELECT o.order_id, o.order_status, o.shipping_address, o.order_date, o.completion_date,
           pay.payment_method, pay.payment_status, pay.transaction_reference,
           pay.amount_paid, pay.paid_at
    FROM Orders o
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    WHERE o.order_id = ? AND o.user_id = ?`,

  vendorOrdersForOrder: `
    SELECT vo.vendor_order_id, vo.order_id, vo.vendor_id, vo.vendor_order_status,
           v.store_name AS vendor_name
    FROM Vendor_Orders vo
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    WHERE vo.order_id = ?
    ORDER BY vo.vendor_order_id`,

  // Latest shipment per vendor suborder (1:N shipments allowed; API exposes primary/latest).
  shipmentsForVendorOrders: `
    SELECT s.shipment_id, s.vendor_order_id, s.shipment_status,
           s.carrier_name, s.tracking_number, s.shipped_at, s.delivered_at
    FROM Shipments s
    JOIN (
        SELECT vendor_order_id, MAX(shipment_id) AS max_shipment_id
        FROM Shipments
        WHERE vendor_order_id IN (?)
        GROUP BY vendor_order_id
    ) latest ON latest.max_shipment_id = s.shipment_id`,

  itemsForVendorOrders: `
    SELECT oi.order_item_id, oi.vendor_order_id, oi.vendor_product_id, oi.quantity,
           oi.unit_price_before_discount, oi.discount_applied_per_unit,
           p.product_id, p.product_name, vp.seller_sku,
           vo.vendor_id, v.store_name AS vendor_name,
           u.full_name AS user_name,
           r.review_id, r.product_rating, r.seller_rating, r.review_text, r.reviewed_at
    FROM Order_Items oi
    JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Users u ON u.user_id = o.user_id
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    LEFT JOIN Reviews r ON r.order_item_id = oi.order_item_id
    WHERE oi.vendor_order_id IN (?)
    ORDER BY oi.order_item_id`,

  orderTotal: `SELECT fn_calculate_order_total(?) AS total`,

  // Vendor-side: suborders belonging to a vendor (ownership enforced by join on Vendors.user_id).
  vendorSuborders: `
    SELECT vo.vendor_order_id, vo.order_id, vo.vendor_id, vo.vendor_order_status,
           v.store_name AS vendor_name,
           o.order_status, o.order_date,
           u.full_name AS customer_name,
           pay.payment_status, pay.payment_method,
           s.shipment_id, s.shipment_status, s.carrier_name, s.tracking_number,
           s.shipped_at, s.delivered_at
    FROM Vendor_Orders vo
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Users u ON u.user_id = o.user_id
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    LEFT JOIN (
        SELECT s2.vendor_order_id, MAX(s2.shipment_id) AS max_shipment_id
        FROM Shipments s2 GROUP BY s2.vendor_order_id
    ) latest ON latest.vendor_order_id = vo.vendor_order_id
    LEFT JOIN Shipments s ON s.shipment_id = latest.max_shipment_id
    WHERE v.user_id = ?
    ORDER BY vo.vendor_order_id DESC`,

  vendorSuborderById: `
    SELECT vo.vendor_order_id, vo.order_id, vo.vendor_id, vo.vendor_order_status,
           v.user_id AS vendor_user_id
    FROM Vendor_Orders vo
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    WHERE vo.vendor_order_id = ?`,

  itemsForVendorOrder: `
    SELECT oi.order_item_id, oi.vendor_order_id, oi.vendor_product_id, oi.quantity,
           oi.unit_price_before_discount, oi.discount_applied_per_unit,
           p.product_name, vp.seller_sku
    FROM Order_Items oi
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE oi.vendor_order_id = ?
    ORDER BY oi.order_item_id`,
};
