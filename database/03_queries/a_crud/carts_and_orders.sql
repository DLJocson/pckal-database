/*
    File: database/03_queries/a_crud/carts_and_orders.sql
    Target Object(s): Shopping_Carts, Cart_Items, Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews
    Description: CRUD examples for customer carts, orders with vendor suborders, payments, shipments, and reviews.
                 Runs inside a transaction and ends with ROLLBACK, so sample data is unchanged.
                 Real checkout is done by sp_checkout_cart; here the rows are written by hand.
    Prerequisites: Schema scripts through database/01_schema/e_orders_and_fulfillment/20_reviews.sql; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

START TRANSACTION;

-- ===== CART =====
-- CREATE: cart for user 3 (has no cart in the sample data) with two items
INSERT INTO Shopping_Carts (user_id) VALUES (3);
SET @cart_id = LAST_INSERT_ID();

INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity) VALUES
  (@cart_id, 15, 1),
  (@cart_id, 11, 1);

-- UPDATE: a listing appears once per cart, so change its quantity
UPDATE Cart_Items
SET quantity = 2
WHERE cart_id = @cart_id AND vendor_product_id = 15;

-- READ: cart contents and line totals
SELECT ci.cart_item_id, p.product_name, ci.quantity, vp.price,
       ci.quantity * vp.price AS line_total
FROM Cart_Items ci
JOIN Vendor_Products vp ON vp.vendor_product_id = ci.vendor_product_id
JOIN Products p         ON p.product_id = vp.product_id
WHERE ci.cart_id = @cart_id;

-- DELETE: remove one cart line
DELETE FROM Cart_Items
WHERE cart_id = @cart_id AND vendor_product_id = 11;

UPDATE Shopping_Carts SET cart_status = 'checked_out' WHERE cart_id = @cart_id;

-- ===== ORDER =====
-- CREATE: order, vendor suborder (vendor 2 owns listing 15), item, and payment
INSERT INTO Orders (user_id, shipping_address)
VALUES (3, '12 Colon St, Cebu City');
SET @order_id = LAST_INSERT_ID();

INSERT INTO Vendor_Orders (order_id, vendor_id) VALUES (@order_id, 2);
SET @vendor_order_id = LAST_INSERT_ID();

-- The listing price is copied into the item so later price changes do not alter history
INSERT INTO Order_Items (vendor_order_id, vendor_product_id, quantity, unit_price_before_discount, discount_applied_per_unit)
SELECT @vendor_order_id, vp.vendor_product_id, 2, vp.price, 0
FROM Vendor_Products vp
WHERE vp.vendor_product_id = 15;
SET @order_item_id = LAST_INSERT_ID();

INSERT INTO Payments (order_id, payment_method, transaction_reference, amount_paid, payment_status, paid_at)
SELECT @order_id, 'simulated_card', 'SIM-CARD-DEMO-0001',
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity),
       'succeeded', NOW()
FROM Order_Items oi
WHERE oi.vendor_order_id = @vendor_order_id;

-- READ: order total is calculated, not stored
SELECT o.order_id, o.order_status, vo.vendor_order_status, p.payment_status,
       SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS order_total
FROM Orders o
JOIN Vendor_Orders vo ON vo.order_id = o.order_id
JOIN Order_Items oi   ON oi.vendor_order_id = vo.vendor_order_id
JOIN Payments p       ON p.order_id = o.order_id
WHERE o.order_id = @order_id
GROUP BY o.order_id, o.order_status, vo.vendor_order_status, p.payment_status;

-- UPDATE: fulfillment status
UPDATE Vendor_Orders SET vendor_order_status = 'processing' WHERE vendor_order_id = @vendor_order_id;
UPDATE Orders        SET order_status        = 'processing' WHERE order_id        = @order_id;

-- ===== SHIPMENT =====
-- CREATE, then UPDATE as the shipment moves along
INSERT INTO Shipments (vendor_order_id, carrier_name, tracking_number)
VALUES (@vendor_order_id, 'LBC Express', 'LBC-DEMO-0001');
SET @shipment_id = LAST_INSERT_ID();

UPDATE Shipments
SET shipment_status = 'shipped', shipped_at = NOW()
WHERE shipment_id = @shipment_id;

UPDATE Shipments
SET shipment_status = 'delivered', delivered_at = NOW()
WHERE shipment_id = @shipment_id;

-- READ
SELECT shipment_id, carrier_name, tracking_number, shipment_status
FROM Shipments
WHERE shipment_id = @shipment_id;

-- ===== REVIEW =====
-- CREATE: one review per purchased item (seller_rating is optional)
INSERT INTO Reviews (order_item_id, product_rating, seller_rating, review_text)
VALUES (@order_item_id, 5, NULL, 'Fast delivery and well packed.');
SET @review_id = LAST_INSERT_ID();

-- UPDATE: change the rating and add a seller rating
UPDATE Reviews
SET product_rating = 4, seller_rating = 5
WHERE review_id = @review_id;

-- READ
SELECT review_id, order_item_id, product_rating, seller_rating, review_text
FROM Reviews
WHERE review_id = @review_id;

-- ===== DELETE =====
-- Only the rows created above, children first
DELETE FROM Reviews       WHERE review_id       = @review_id;
DELETE FROM Shipments     WHERE shipment_id     = @shipment_id;
DELETE FROM Payments      WHERE order_id        = @order_id;
DELETE FROM Order_Items   WHERE vendor_order_id = @vendor_order_id;
DELETE FROM Vendor_Orders WHERE vendor_order_id = @vendor_order_id;
DELETE FROM Orders        WHERE order_id        = @order_id;

ROLLBACK;
