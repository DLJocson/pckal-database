/*
    File: database/04_programmability/procedures/sp_update_vendor_order_status.sql
    Table(s): Vendor_Orders, Orders, Payments, Shipments, Inventory_Transactions
    Description: Updates a vendor suborder's status, synchronizes the parent
                 order status and completion_date when all suborders are
                 completed or cancelled, syncs shipment status/timestamps, and
                 restores stock through Inventory_Transactions on cancellation.
                 Requires explicit carrier_name and tracking_number when moving
                 a suborder to 'shipped'.
    Prerequisite(s): 01_schema/.../15_orders.sql through 19_shipments.sql,
                     11_inventory_transactions.sql,
                     trg_inventory_transaction_after_insert
*/

USE pckal_db;

DROP PROCEDURE IF EXISTS sp_update_vendor_order_status;

DELIMITER $$

CREATE PROCEDURE sp_update_vendor_order_status(
    IN p_vendor_order_id BIGINT,
    IN p_new_status      ENUM('pending', 'processing', 'shipped', 'completed', 'cancelled'),
    IN p_carrier_name    VARCHAR(50),
    IN p_tracking_number VARCHAR(100)
)
SQL SECURITY DEFINER
BEGIN
    DECLARE v_order_id BIGINT;
    DECLARE v_current_status VARCHAR(20);
    DECLARE v_current_order_status VARCHAR(20);
    DECLARE v_current_rank INT;
    DECLARE v_new_rank INT;
    DECLARE v_total_suborders INT DEFAULT 0;
    DECLARE v_completed_suborders INT DEFAULT 0;
    DECLARE v_cancelled_suborders INT DEFAULT 0;
    DECLARE v_active_suborders INT DEFAULT 0;
    DECLARE v_progressed_suborders INT DEFAULT 0;
    DECLARE v_shipped_carrier VARCHAR(50);
    DECLARE v_shipped_tracking VARCHAR(100);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT order_id, vendor_order_status
      INTO v_order_id, v_current_status
      FROM Vendor_Orders
     WHERE vendor_order_id = p_vendor_order_id
     FOR UPDATE;

    IF v_order_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Status update failed: vendor_order_id not found.';
    END IF;

    -- Lock the parent order row so concurrent suborder updates serialize
    -- before the parent status is recalculated.
    SELECT order_status
      INTO v_current_order_status
      FROM Orders
     WHERE order_id = v_order_id
     FOR UPDATE;

    -- Enforce forward-only fulfillment transitions.
    SET v_current_rank = CASE v_current_status
        WHEN 'pending'     THEN 1
        WHEN 'processing'  THEN 2
        WHEN 'shipped'     THEN 3
        WHEN 'completed'   THEN 4
        ELSE 0
    END;
    SET v_new_rank = CASE p_new_status
        WHEN 'pending'     THEN 1
        WHEN 'processing'  THEN 2
        WHEN 'shipped'     THEN 3
        WHEN 'completed'   THEN 4
        ELSE 0
    END;

    IF p_new_status <> v_current_status
       AND (
               v_current_status IN ('completed', 'cancelled')
            OR (v_current_status = 'shipped' AND p_new_status = 'cancelled')
            OR (p_new_status <> 'cancelled' AND v_new_rank < v_current_rank)
           ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Status update failed: invalid or regressive vendor suborder status transition.';
    END IF;

    -- Shipped transitions must carry real carrier/tracking values; the
    -- procedure never fabricates tracking data.
    IF p_new_status = 'shipped' THEN
        SET v_shipped_carrier = NULLIF(TRIM(COALESCE(p_carrier_name, '')), '');
        SET v_shipped_tracking = NULLIF(TRIM(COALESCE(p_tracking_number, '')), '');

        IF v_shipped_carrier IS NULL OR v_shipped_tracking IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Status update failed: carrier_name and tracking_number are required when marking a vendor suborder shipped.';
        END IF;
    END IF;

    UPDATE Vendor_Orders
       SET vendor_order_status = p_new_status
     WHERE vendor_order_id = p_vendor_order_id;

    -- Synchronize every shipment row for the suborder (1:N shipments are
    -- allowed; the API exposes the latest/primary shipment for display).
    IF p_new_status = 'shipped' THEN
        UPDATE Shipments
           SET shipment_status = 'shipped',
               carrier_name = v_shipped_carrier,
               tracking_number = v_shipped_tracking,
               shipped_at = COALESCE(shipped_at, NOW()),
               delivered_at = NULL
         WHERE vendor_order_id = p_vendor_order_id;
    ELSEIF p_new_status = 'completed' THEN
        UPDATE Shipments
           SET shipment_status = 'delivered',
               delivered_at = COALESCE(delivered_at, NOW())
         WHERE vendor_order_id = p_vendor_order_id;
    ELSEIF p_new_status = 'cancelled' THEN
        UPDATE Shipments
           SET shipment_status = 'cancelled'
         WHERE vendor_order_id = p_vendor_order_id;
    ELSEIF p_new_status = 'processing' THEN
        UPDATE Shipments
           SET shipment_status = 'packed'
         WHERE vendor_order_id = p_vendor_order_id
           AND shipment_status = 'pending';
    ELSEIF p_new_status = 'pending' THEN
        UPDATE Shipments
           SET shipment_status = 'pending',
               shipped_at = NULL,
               delivered_at = NULL
         WHERE vendor_order_id = p_vendor_order_id
           AND shipment_status IN ('packed', 'shipped');
    END IF;

    -- Restore purchased quantities when a suborder is cancelled.
    IF p_new_status = 'cancelled' AND v_current_status <> 'cancelled' THEN
        INSERT INTO Inventory_Transactions (
            vendor_product_id,
            transaction_type,
            quantity_change,
            reason,
            transaction_date
        )
        SELECT
            oi.vendor_product_id,
            'return',
            oi.quantity,
            CONCAT('Vendor order #', p_vendor_order_id, ' cancelled'),
            NOW()
          FROM Order_Items oi
         WHERE oi.vendor_order_id = p_vendor_order_id;
    END IF;

    SELECT COUNT(*),
           SUM(CASE WHEN vendor_order_status = 'completed' THEN 1 ELSE 0 END),
           SUM(CASE WHEN vendor_order_status = 'cancelled' THEN 1 ELSE 0 END),
           SUM(CASE WHEN vendor_order_status IN ('pending', 'processing', 'shipped') THEN 1 ELSE 0 END),
           SUM(CASE WHEN vendor_order_status IN ('processing', 'shipped', 'completed') THEN 1 ELSE 0 END)
      INTO v_total_suborders,
           v_completed_suborders,
           v_cancelled_suborders,
           v_active_suborders,
           v_progressed_suborders
      FROM Vendor_Orders
     WHERE order_id = v_order_id;

    IF v_total_suborders > 0 AND v_cancelled_suborders = v_total_suborders THEN
        UPDATE Orders
           SET order_status = 'cancelled',
               completion_date = NULL
         WHERE order_id = v_order_id;

        UPDATE Payments
           SET payment_status = 'failed',
               amount_paid = 0.00
         WHERE order_id = v_order_id
           AND payment_status = 'pending';
    ELSEIF v_total_suborders > 0
       AND v_active_suborders = 0
       AND v_completed_suborders > 0
       AND (v_completed_suborders + v_cancelled_suborders) = v_total_suborders THEN
        UPDATE Orders
           SET order_status = 'completed',
               completion_date = COALESCE(completion_date, NOW())
         WHERE order_id = v_order_id;

        UPDATE Payments
           SET payment_status = 'succeeded',
               paid_at = COALESCE(paid_at, NOW())
         WHERE order_id = v_order_id
           AND payment_status = 'pending';
    ELSEIF v_progressed_suborders > 0 THEN
        UPDATE Orders
           SET order_status = 'processing'
         WHERE order_id = v_order_id
           AND order_status = 'pending';
    END IF;

    COMMIT;
END$$

DELIMITER ;
