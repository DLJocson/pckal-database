/*
    File: database/04_programmability/procedures/sp_checkout_cart.sql
    Table(s): Shopping_Carts, Cart_Items, Users, Vendors, Vendor_Products,
              Inventory, Inventory_Transactions, Promotions, Orders,
              Vendor_Orders, Order_Items, Payments, Shipments
    Description: Atomically validates an active shopping cart, locks listings and
                 stock, creates the main order, per-vendor suborders, frozen
                 order items, initial shipment records, simulated payment,
                 deducts stock via Inventory_Transactions, and marks the cart
                 checked_out.
    Prerequisite(s): 01_schema/.../19_shipments.sql,
                     fn_calculate_promotional_price,
                     trg_inventory_transaction_after_insert
*/

USE pckal_db;

DROP PROCEDURE IF EXISTS sp_checkout_cart;

DELIMITER $$

CREATE PROCEDURE sp_checkout_cart(
    IN  p_cart_id               INT,
    IN  p_user_id               INT,
    IN  p_shipping_address      VARCHAR(255),
    IN  p_payment_method        ENUM('simulated_card', 'simulated_ewallet', 'cash_on_delivery'),
    IN  p_transaction_reference VARCHAR(100),
    OUT p_order_id              BIGINT
)
SQL SECURITY DEFINER
BEGIN
    DECLARE v_cart_status VARCHAR(20);
    DECLARE v_user_status VARCHAR(20);
    DECLARE v_item_count INT DEFAULT 0;
    DECLARE v_invalid_count INT DEFAULT 0;
    DECLARE v_order_total DECIMAL(12,2) DEFAULT 0.00;
    DECLARE v_payment_status ENUM('pending', 'succeeded', 'failed');
    DECLARE v_paid_at DATETIME;
    DECLARE v_txn_ref VARCHAR(100);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        DROP TEMPORARY TABLE IF EXISTS tmp_checkout_inventory;
        SET p_order_id = NULL;
        RESIGNAL;
    END;

    START TRANSACTION;

    IF p_shipping_address IS NULL OR TRIM(p_shipping_address) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: shipping_address is required.';
    END IF;

    SELECT account_status
      INTO v_user_status
      FROM Users
     WHERE user_id = p_user_id;

    IF v_user_status IS NULL OR v_user_status <> 'active' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: customer account does not exist or is not active.';
    END IF;

    SELECT cart_status
      INTO v_cart_status
      FROM Shopping_Carts
     WHERE cart_id = p_cart_id
       AND user_id = p_user_id
     FOR UPDATE;

    IF v_cart_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: shopping cart not found for this user.';
    END IF;

    IF v_cart_status <> 'active' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: shopping cart is not active.';
    END IF;

    SELECT COUNT(*)
      INTO v_item_count
      FROM Cart_Items
     WHERE cart_id = p_cart_id;

    IF v_item_count = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: shopping cart is empty.';
    END IF;

    -- Lock the current inventory and listing rows in deterministic
    -- vendor_product_id order to prevent deadlocks and stale snapshots.
    DROP TEMPORARY TABLE IF EXISTS tmp_checkout_inventory;
    CREATE TEMPORARY TABLE tmp_checkout_inventory (
        vendor_product_id INT PRIMARY KEY,
        quantity_on_hand  INT NOT NULL
    );

    INSERT INTO tmp_checkout_inventory (vendor_product_id, quantity_on_hand)
    SELECT inv.vendor_product_id, inv.quantity_on_hand
      FROM Inventory inv
      JOIN Vendor_Products vp ON vp.vendor_product_id = inv.vendor_product_id
     WHERE inv.vendor_product_id IN (
               SELECT ci.vendor_product_id
                 FROM Cart_Items ci
                WHERE ci.cart_id = p_cart_id
           )
     ORDER BY inv.vendor_product_id ASC
     FOR UPDATE;

    -- Every cart item must have an inventory record before any order rows
    -- are written.
    SELECT COUNT(*)
      INTO v_invalid_count
      FROM Cart_Items ci
     WHERE ci.cart_id = p_cart_id
       AND NOT EXISTS (
               SELECT 1
                 FROM tmp_checkout_inventory inv
                WHERE inv.vendor_product_id = ci.vendor_product_id
           );

    IF v_invalid_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: one or more cart items have no inventory record.';
    END IF;

    -- Reject items that are inactive, sold by a suspended vendor, or exceed stock.
    SELECT COUNT(*)
      INTO v_invalid_count
      FROM Cart_Items ci
      JOIN Vendor_Products vp ON vp.vendor_product_id = ci.vendor_product_id
      JOIN Vendors v ON v.vendor_id = vp.vendor_id
      JOIN tmp_checkout_inventory inv
        ON inv.vendor_product_id = vp.vendor_product_id
     WHERE ci.cart_id = p_cart_id
       AND (
               vp.listing_status <> 'active'
            OR v.account_status <> 'active'
            OR inv.quantity_on_hand < ci.quantity
           );

    IF v_invalid_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Checkout failed: one or more items are inactive, unavailable, or exceed stock.';
    END IF;

    DROP TEMPORARY TABLE tmp_checkout_inventory;

    -- Create parent order
    INSERT INTO Orders (user_id, shipping_address, order_date, completion_date, order_status)
    VALUES (p_user_id, TRIM(p_shipping_address), NOW(), NULL, 'pending');

    SET p_order_id = LAST_INSERT_ID();

    -- Create one vendor suborder per distinct vendor in the cart
    INSERT INTO Vendor_Orders (order_id, vendor_id, vendor_order_status)
    SELECT DISTINCT p_order_id, vp.vendor_id, 'pending'
      FROM Cart_Items ci
      JOIN Vendor_Products vp ON vp.vendor_product_id = ci.vendor_product_id
     WHERE ci.cart_id = p_cart_id;

    -- Insert line items with frozen purchase-time unit price and discount
    INSERT INTO Order_Items (
        vendor_order_id,
        vendor_product_id,
        quantity,
        unit_price_before_discount,
        discount_applied_per_unit
    )
    SELECT
        vo.vendor_order_id,
        ci.vendor_product_id,
        ci.quantity,
        vp.price,
        GREATEST(
            0.00,
            vp.price - COALESCE(
                fn_calculate_promotional_price(ci.vendor_product_id, CURDATE()),
                vp.price
            )
        )
      FROM Cart_Items ci
      JOIN Vendor_Products vp ON vp.vendor_product_id = ci.vendor_product_id
      JOIN Vendor_Orders vo ON vo.order_id = p_order_id
                           AND vo.vendor_id = vp.vendor_id
     WHERE ci.cart_id = p_cart_id;

    -- Create initial pending shipment record per vendor suborder
    INSERT INTO Shipments (vendor_order_id, shipment_status)
    SELECT vendor_order_id, 'pending'
      FROM Vendor_Orders
     WHERE order_id = p_order_id;

    -- Compute net order total from Order_Items
    SELECT ROUND(
               COALESCE(
                   SUM((unit_price_before_discount - discount_applied_per_unit) * quantity),
                   0.00
               ),
               2
           )
      INTO v_order_total
      FROM Order_Items oi
      JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
     WHERE vo.order_id = p_order_id;

    SET v_txn_ref = CASE
        WHEN p_payment_method = 'cash_on_delivery' THEN NULL
        ELSE NULLIF(TRIM(COALESCE(p_transaction_reference, '')), '')
    END;

    IF p_payment_method = 'cash_on_delivery' THEN
        SET v_payment_status = 'pending';
        SET v_paid_at = NULL;
    ELSE
        SET v_payment_status = 'succeeded';
        SET v_paid_at = NOW();
    END IF;

    INSERT INTO Payments (
        order_id,
        payment_method,
        transaction_reference,
        amount_paid,
        payment_status,
        paid_at
    )
    VALUES (
        p_order_id,
        p_payment_method,
        v_txn_ref,
        v_order_total,
        v_payment_status,
        v_paid_at
    );

    -- Record stock deductions in deterministic vendor_product_id order
    -- (trigger updates Inventory.quantity_on_hand)
    INSERT INTO Inventory_Transactions (
        vendor_product_id,
        transaction_type,
        quantity_change,
        reason,
        transaction_date
    )
    SELECT
        ci.vendor_product_id,
        'sale_deduction',
        -ci.quantity,
        CONCAT('Order #', p_order_id),
        NOW()
      FROM Cart_Items ci
     WHERE ci.cart_id = p_cart_id
     ORDER BY ci.vendor_product_id ASC;

    -- Mark shopping cart as checked_out
    UPDATE Shopping_Carts
       SET cart_status = 'checked_out'
     WHERE cart_id = p_cart_id;

    COMMIT;
END$$

DELIMITER ;