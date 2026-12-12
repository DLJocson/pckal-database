/*
    File: database/08_tests/business_rule_tests.sql
    Target Object(s): Promotions, fn_calculate_promotional_price, trg_promotion_before_insert, trg_promotion_before_update, Inventory, Inventory_Transactions, trg_inventory_transaction_after_insert, sp_adjust_inventory, fn_calculate_order_total, vw_vendor_sales_summary
    Description: Business-rule tests for promotion validity and overlap, promotional price limits, inventory transaction signs, stock balance updates, and checkout calculations.
    Prerequisites: Schema, sample data, functions, procedures, and triggers under database/04_programmability.
*/

USE pckal_db;

CREATE TEMPORARY TABLE business_results (
    test_name VARCHAR(120) NOT NULL,
    status     VARCHAR(10) NOT NULL,
    detail     TEXT NULL
);

DROP PROCEDURE IF EXISTS pckal_test_expect_signal;

DELIMITER $$

CREATE PROCEDURE pckal_test_expect_signal(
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
        INSERT INTO business_results (test_name, status, detail)
        VALUES (
            p_name,
            IF(p_expected_state IS NULL OR v_state = p_expected_state, 'PASS', 'FAIL'),
            CONCAT('SQLSTATE ', v_state, ' / ', v_msg)
        );
    END;

    SET @pckal_business_sql = p_sql;
    PREPARE pckal_business_stmt FROM @pckal_business_sql;
    EXECUTE pckal_business_stmt;
    DEALLOCATE PREPARE pckal_business_stmt;

    INSERT INTO business_results (test_name, status, detail)
    VALUES (p_name, 'FAIL', 'Expected an error but the statement succeeded');
END$$

DELIMITER ;

-- Promotion date/overlap triggers must reject with SQLSTATE 45000.
CALL pckal_test_expect_signal('promotion_insert_end_before_start',
    'INSERT INTO Promotions (vendor_product_id, discount_type, discount_value, start_date, end_date) VALUES (30, ''percentage'', 5.00, ''2026-12-20'', ''2026-12-01'')',
    '45000');

CALL pckal_test_expect_signal('promotion_insert_overlapping_range',
    'INSERT INTO Promotions (vendor_product_id, discount_type, discount_value, start_date, end_date) VALUES (12, ''percentage'', 5.00, ''2026-11-10'', ''2026-11-20'')',
    '45000');

CALL pckal_test_expect_signal('promotion_update_end_before_start',
    'UPDATE Promotions SET end_date = ''2026-01-01'' WHERE promotion_id = 10',
    '45000');

CALL pckal_test_expect_signal('promotion_update_overlapping_range',
    'UPDATE Promotions SET start_date = ''2026-10-15'', end_date = ''2026-11-15'' WHERE promotion_id = 1',
    '45000');

-- Inventory sign rules and negative-stock guard.
CALL pckal_test_expect_signal('inventory_adjustment_rejects_zero',
    'CALL sp_adjust_inventory(1, ''adjustment'', 0, ''zero test'')',
    '45000');

CALL pckal_test_expect_signal('inventory_restock_rejects_negative',
    'CALL sp_adjust_inventory(1, ''restock'', -5, ''negative restock test'')',
    '45000');

CALL pckal_test_expect_signal('inventory_trigger_rejects_negative_stock',
    'INSERT INTO Inventory_Transactions (vendor_product_id, transaction_type, quantity_change, reason) VALUES (18, ''adjustment'', -1, ''force negative stock test'')',
    '45000');

CALL pckal_test_expect_signal('inventory_transaction_fk_rejects_unknown_listing',
    'INSERT INTO Inventory_Transactions (vendor_product_id, transaction_type, quantity_change, reason) VALUES (999999, ''restock'', 1, ''unknown listing test'')',
    '23000');

-- Value checks.
INSERT INTO business_results
SELECT
    'fn_promotional_price_active_15pct',
    IF(ABS(COALESCE(fn_calculate_promotional_price(21, '2026-12-08'), -1) - 15215.00) < 0.01, 'PASS', 'FAIL'),
    CAST(COALESCE(fn_calculate_promotional_price(21, '2026-12-08'), -1) AS CHAR);

INSERT INTO business_results
SELECT
    'fn_promotional_price_inactive_returns_regular',
    IF(COALESCE(fn_calculate_promotional_price(7, '2026-12-08'), -1) = 5900.00, 'PASS', 'FAIL'),
    CAST(COALESCE(fn_calculate_promotional_price(7, '2026-12-08'), -1) AS CHAR);

INSERT INTO business_results
SELECT
    'fn_promotional_price_end_date_inclusive',
    IF(ABS(COALESCE(fn_calculate_promotional_price(21, '2026-12-15'), -1) - 15215.00) < 0.01, 'PASS', 'FAIL'),
    CAST(COALESCE(fn_calculate_promotional_price(21, '2026-12-15'), -1) AS CHAR);

INSERT INTO business_results
SELECT
    'fn_promotional_price_after_end_regular',
    IF(COALESCE(fn_calculate_promotional_price(21, '2026-12-16'), -1) = 17900.00, 'PASS', 'FAIL'),
    CAST(COALESCE(fn_calculate_promotional_price(21, '2026-12-16'), -1) AS CHAR);

INSERT INTO business_results
SELECT
    'fn_order_total_order_1',
    IF(ABS(COALESCE(fn_calculate_order_total(1), -1) - 16000.00) < 0.01, 'PASS', 'FAIL'),
    CAST(COALESCE(fn_calculate_order_total(1), -1) AS CHAR);

-- Vendor sales summary must only count completed suborders on completed,
-- paid parent orders. Vendor 1 expected: 3 completed suborders, 4 units,
-- 91400.00 gross, 3350.00 discounts, 88050.00 net.
INSERT INTO business_results
SELECT
    'vw_vendor_sales_summary_vendor_1_completed_only',
    IF(
        v.completed_suborders_count = 3
        AND v.total_units_sold = 4
        AND ABS(v.gross_sales - 91400.00) < 0.01
        AND ABS(v.total_discounts - 3350.00) < 0.01
        AND ABS(v.net_sales - 88050.00) < 0.01,
        'PASS',
        'FAIL'
    ),
    CONCAT('suborders=', v.completed_suborders_count,
           ', units=', v.total_units_sold,
           ', gross=', v.gross_sales,
           ', discounts=', v.total_discounts,
           ', net=', v.net_sales)
FROM vw_vendor_sales_summary v
WHERE v.vendor_id = 1;

SELECT test_name, status, detail
FROM business_results
ORDER BY status DESC, test_name;

DROP PROCEDURE IF EXISTS pckal_test_expect_signal;
