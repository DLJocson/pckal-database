/*
    File: database/08_tests/constraint_tests.sql
    Target Object(s): Users, Roles, User_Roles, Vendors, Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Inventory_Transactions, Promotions, Shopping_Carts, Cart_Items, Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews
    Description: Constraint validation tests for NOT NULL, UNIQUE, CHECK, ENUM, primary key, and foreign key rules across the PCKAL schema.
    Prerequisites: Schema scripts through database/01_schema/e_orders_and_fulfillment/20_reviews.sql; disposable test database or transaction rollback strategy.
*/

USE pckal_db;

DROP TEMPORARY TABLE IF EXISTS constraint_results;

CREATE TEMPORARY TABLE constraint_results (
    test_name VARCHAR(120) NOT NULL,
    status     VARCHAR(10) NOT NULL,
    detail     TEXT NULL
);

DROP PROCEDURE IF EXISTS pckal_test_expect_error;

DELIMITER $$

CREATE PROCEDURE pckal_test_expect_error(
    IN p_name             VARCHAR(120),
    IN p_sql              TEXT,
    IN p_expected_state   VARCHAR(5)
)
BEGIN
    DECLARE v_state VARCHAR(5);
    DECLARE v_msg   TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_state = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
        INSERT INTO constraint_results (test_name, status, detail)
        VALUES (
            p_name,
            IF(p_expected_state IS NULL OR v_state = p_expected_state, 'PASS', 'FAIL'),
            CONCAT('SQLSTATE ', v_state, ' / ', v_msg)
        );
    END;

    SET @pckal_test_sql = p_sql;
    PREPARE pckal_test_stmt FROM @pckal_test_sql;
    EXECUTE pckal_test_stmt;
    DEALLOCATE PREPARE pckal_test_stmt;

    INSERT INTO constraint_results (test_name, status, detail)
    VALUES (p_name, 'FAIL', 'Expected an error but the statement succeeded');
END$$

DELIMITER ;

-- UNIQUE / duplicate-key checks (expected SQLSTATE 23000).
CALL pckal_test_expect_error('users_duplicate_username',
    'INSERT INTO Users (username, email, password_hash, full_name) VALUES (''juan_dc'', ''dup.user@example.com'', ''x'', ''Duplicate User'')',
    '23000');

CALL pckal_test_expect_error('users_duplicate_email',
    'INSERT INTO Users (username, email, password_hash, full_name) VALUES (''dup_user'', ''juan.delacruz@mail.example'', ''x'', ''Duplicate Email'')',
    '23000');

CALL pckal_test_expect_error('shopping_carts_second_active_cart_same_user',
    'INSERT INTO Shopping_Carts (user_id, cart_status) VALUES (5, ''active'')',
    '23000');

CALL pckal_test_expect_error('cart_items_duplicate_listing_in_cart',
    'INSERT INTO Cart_Items (cart_id, vendor_product_id, quantity) VALUES (1, 9, 1)',
    '23000');

CALL pckal_test_expect_error('vendor_products_duplicate_vendor_product',
    'INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price) VALUES (1, 1, ''PF-DUP'', 1.00)',
    '23000');

CALL pckal_test_expect_error('vendor_products_duplicate_seller_sku_same_vendor',
    'INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price) VALUES (1, 27, ''PF-CPU-7600X'', 1.00)',
    '23000');

CALL pckal_test_expect_error('payments_duplicate_order_payment',
    'INSERT INTO Payments (order_id, payment_method, amount_paid, payment_status) VALUES (1, ''simulated_card'', 0.00, ''pending'')',
    '23000');

CALL pckal_test_expect_error('reviews_duplicate_order_item',
    'INSERT INTO Reviews (order_item_id, product_rating, seller_rating) VALUES (1, 4, 4)',
    '23000');

CALL pckal_test_expect_error('vendor_orders_duplicate_order_vendor',
    'INSERT INTO Vendor_Orders (order_id, vendor_id, vendor_order_status) VALUES (1, 1, ''pending'')',
    '23000');

-- Foreign-key RESTRICT checks (expected SQLSTATE 23000).
CALL pckal_test_expect_error('vendors_delete_referenced_by_listings',
    'DELETE FROM Vendors WHERE vendor_id = 1',
    '23000');

CALL pckal_test_expect_error('products_delete_referenced_by_listings',
    'DELETE FROM Products WHERE product_id = 1',
    '23000');

CALL pckal_test_expect_error('orders_delete_referenced_by_suborders',
    'DELETE FROM Orders WHERE order_id = 1',
    '23000');

-- CHECK / NOT NULL checks. Any SQL error is accepted because CHECK violation
-- SQLSTATE wording can differ by server version; the statement must still fail.
CALL pckal_test_expect_error('order_items_quantity_zero',
    'INSERT INTO Order_Items (vendor_order_id, vendor_product_id, quantity, unit_price_before_discount, discount_applied_per_unit) VALUES (1, 1, 0, 1.00, 0.00)',
    NULL);

CALL pckal_test_expect_error('order_items_discount_exceeds_price',
    'INSERT INTO Order_Items (vendor_order_id, vendor_product_id, quantity, unit_price_before_discount, discount_applied_per_unit) VALUES (1, 1, 1, 10.00, 11.00)',
    NULL);

CALL pckal_test_expect_error('vendor_products_negative_price',
    'INSERT INTO Vendor_Products (vendor_id, product_id, seller_sku, price) VALUES (1, 27, ''PF-NEG'', -1.00)',
    NULL);

CALL pckal_test_expect_error('inventory_negative_stock',
    'UPDATE Inventory SET quantity_on_hand = -1 WHERE vendor_product_id = 1',
    NULL);

CALL pckal_test_expect_error('users_null_username',
    'INSERT INTO Users (username, email, password_hash, full_name) VALUES (NULL, ''null.user@example.com'', ''x'', ''Null User'')',
    NULL);

CALL pckal_test_expect_error('reviews_rating_out_of_range',
    'INSERT INTO Reviews (order_item_id, product_rating, seller_rating) VALUES (25, 6, 6)',
    NULL);

-- Non-active carts may coexist for the same user (active_user_id stays NULL).
START TRANSACTION;
INSERT INTO Shopping_Carts (user_id, cart_status) VALUES (5, 'checked_out');
INSERT INTO Shopping_Carts (user_id, cart_status) VALUES (5, 'abandoned');
ROLLBACK;

SELECT test_name, status, detail
FROM constraint_results
ORDER BY status DESC, test_name;

DROP PROCEDURE IF EXISTS pckal_test_expect_error;
