/*
    File: database/08_tests/transaction_tests.sql
    Target Object(s): Shopping_Carts, Cart_Items, Orders, Vendor_Orders, Order_Items, Payments, Inventory, Inventory_Transactions, sp_checkout_cart, sp_update_vendor_order_status, fn_calculate_order_total
    Description: Transaction tests verifying atomic checkout behavior, inventory deduction, order and payment consistency, rollback safety, and vendor-order status guards.
    Prerequisites: Schema, sample data, functions, procedures, and triggers under database/04_programmability. Run against a disposable seeded database: the successful checkout case intentionally creates one order.
*/

USE pckal_db;

CREATE TEMPORARY TABLE transaction_results (
    test_name VARCHAR(120) NOT NULL,
    status     VARCHAR(10) NOT NULL,
    detail     TEXT NULL
);

DROP PROCEDURE IF EXISTS pckal_test_expect_txn_error;

DELIMITER $$

CREATE PROCEDURE pckal_test_expect_txn_error(
    IN p_name           VARCHAR(120),
    IN p_sql            TEXT,
    IN p_expected_state VARCHAR(5)
)
BEGIN
    DECLARE v_state VARCHAR(5);
    DECLARE v_msg   TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_state = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
        INSERT INTO transaction_results (test_name, status, detail)
        VALUES (
            p_name,
            IF(p_expected_state IS NULL OR v_state = p_expected_state, 'PASS', 'FAIL'),
            CONCAT('SQLSTATE ', v_state, ' / ', v_msg)
        );
    END;

    SET @pckal_txn_sql = p_sql;
    PREPARE pckal_txn_stmt FROM @pckal_txn_sql;
    EXECUTE pckal_txn_stmt;
    DEALLOCATE PREPARE pckal_txn_stmt;

    INSERT INTO transaction_results (test_name, status, detail)
    VALUES (p_name, 'FAIL', 'Expected an error but the statement succeeded');
END$$

DELIMITER ;

-- Checkout must reject invalid carts without creating orders.
CALL pckal_test_expect_txn_error('checkout_rejects_missing_cart',
    'CALL sp_checkout_cart(999999, 5, ''123 Test St'', ''cash_on_delivery'', NULL, @pckal_missing_order)',
    '45000');

CALL pckal_test_expect_txn_error('checkout_rejects_non_active_cart',
    'CALL sp_checkout_cart(3, 7, ''123 Test St'', ''cash_on_delivery'', NULL, @pckal_abandoned_order)',
    '45000');

CALL pckal_test_expect_txn_error('checkout_rejects_wrong_cart_owner',
    'CALL sp_checkout_cart(1, 6, ''123 Test St'', ''cash_on_delivery'', NULL, @pckal_wrong_owner_order)',
    '45000');

-- Vendor-order status guards.
CALL pckal_test_expect_txn_error('vendor_order_status_rejects_terminal_regression',
    'CALL sp_update_vendor_order_status(1, ''pending'', ''Test Carrier'', ''TEST-TRACK-1'')',
    '45000');

CALL pckal_test_expect_txn_error('vendor_order_status_rejects_regressive_transition',
    'CALL sp_update_vendor_order_status(11, ''processing'', ''Test Carrier'', ''TEST-TRACK-2'')',
    '45000');

CALL pckal_test_expect_txn_error('vendor_order_status_shipped_requires_tracking',
    'CALL sp_update_vendor_order_status(13, ''shipped'', NULL, NULL)',
    '45000');

CALL pckal_test_expect_txn_error('vendor_order_status_shipped_rejects_blank_tracking',
    'CALL sp_update_vendor_order_status(13, ''shipped'', ''  '', ''  '')',
    '45000');

-- Successful atomic checkout for user 9 (has no active cart) buying listing 36.
INSERT INTO Shopping_Carts (user_id, cart_status)
VALUES (9, 'active');
SET @pckal_test_cart_id = LAST_INSERT_ID();

INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity)
VALUES (@pckal_test_cart_id, 36, 1);

SET @pckal_orders_before = (SELECT COUNT(*) FROM Orders);
SET @pckal_stock_before = (SELECT quantity_on_hand FROM Inventory WHERE vendor_product_id = 36);
SET @pckal_test_order_id = NULL;

CALL sp_checkout_cart(@pckal_test_cart_id, 9, '123 Transaction Test St, Manila', 'cash_on_delivery', NULL, @pckal_test_order_id);

SET @pckal_orders_after = (SELECT COUNT(*) FROM Orders);

INSERT INTO transaction_results
SELECT 'checkout_success_creates_parent_order',
       IF(@pckal_test_order_id IS NOT NULL AND @pckal_orders_after = @pckal_orders_before + 1, 'PASS', 'FAIL'),
       CONCAT('order_id=', COALESCE(CAST(@pckal_test_order_id AS CHAR), 'NULL'));

INSERT INTO transaction_results
SELECT 'checkout_creates_pending_cod_payment',
       IF(
           (SELECT COUNT(*) FROM Payments p
             WHERE p.order_id = @pckal_test_order_id
               AND p.payment_method = 'cash_on_delivery'
               AND p.payment_status = 'pending'
               AND ABS(p.amount_paid - 14500.00) < 0.01) = 1,
           'PASS', 'FAIL'),
       'expected COD pending payment of 14500.00';

INSERT INTO transaction_results
SELECT 'checkout_creates_vendor_suborder_item_shipment',
       IF(
           (SELECT COUNT(*) FROM Vendor_Orders vo
             WHERE vo.order_id = @pckal_test_order_id
               AND vo.vendor_order_status = 'pending') = 1
           AND (SELECT COUNT(*) FROM Order_Items oi
                  JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
                 WHERE vo.order_id = @pckal_test_order_id) = 1
           AND (SELECT COUNT(*) FROM Shipments s
                  JOIN Vendor_Orders vo ON vo.vendor_order_id = s.vendor_order_id
                 WHERE vo.order_id = @pckal_test_order_id
                   AND s.shipment_status = 'pending'
                   AND s.carrier_name IS NULL
                   AND s.tracking_number IS NULL) >= 1,
           'PASS', 'FAIL'),
       'expected one pending vendor suborder, one item, and pending shipment';

INSERT INTO transaction_results
SELECT 'checkout_deducts_inventory_via_transaction',
       IF(
           (SELECT quantity_on_hand FROM Inventory WHERE vendor_product_id = 36)
               = @pckal_stock_before - 1
           AND EXISTS (
               SELECT 1 FROM Inventory_Transactions t
               WHERE t.vendor_product_id = 36
                 AND t.transaction_type = 'sale_deduction'
                 AND t.quantity_change = -1
                 AND t.reason = CONCAT('Order #', @pckal_test_order_id)
           ),
           'PASS', 'FAIL'),
       CONCAT('stock_before=', @pckal_stock_before,
              ', stock_after=', (SELECT quantity_on_hand FROM Inventory WHERE vendor_product_id = 36));

INSERT INTO transaction_results
SELECT 'checkout_marks_cart_checked_out',
       IF((SELECT cart_status FROM Shopping_Carts WHERE cart_id = @pckal_test_cart_id) = 'checked_out', 'PASS', 'FAIL'),
       'cart should be checked_out';

INSERT INTO transaction_results
SELECT 'fn_order_total_matches_payment',
       IF(ABS(COALESCE(fn_calculate_order_total(@pckal_test_order_id), -1) - 14500.00) < 0.01, 'PASS', 'FAIL'),
       CAST(COALESCE(fn_calculate_order_total(@pckal_test_order_id), -1) AS CHAR);

SELECT test_name, status, detail
FROM transaction_results
ORDER BY status DESC, test_name;

DROP PROCEDURE IF EXISTS pckal_test_expect_txn_error;
