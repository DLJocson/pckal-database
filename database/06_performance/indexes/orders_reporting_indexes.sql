/*
    File: database/06_performance/indexes/orders_reporting_indexes.sql
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments,
                      Shipments, Reviews
    Description: Indexes supporting order history, monthly sales summaries,
                 vendor sales reports, fulfillment, and rating reports.
    Prerequisites: Schema scripts through database/01_schema/e_orders_and_fulfillment/20_reviews.sql;
                   sample data in database/02_sample_data/parts.
*/

USE pckal_db;

CREATE INDEX idx_orders_user_date
    ON Orders (user_id, order_date DESC);

CREATE INDEX idx_orders_status_completion
    ON Orders (order_status, completion_date);

CREATE INDEX idx_vendor_orders_vendor_status
    ON Vendor_Orders (vendor_id, vendor_order_status, vendor_order_id);

CREATE INDEX idx_vendor_orders_status_vendor
    ON Vendor_Orders (vendor_order_status, vendor_id);

CREATE INDEX idx_order_items_vendor_order
    ON Order_Items (vendor_order_id, vendor_product_id);

CREATE INDEX idx_order_items_listing
    ON Order_Items (vendor_product_id, quantity);

CREATE INDEX idx_payments_status_paid
    ON Payments (payment_status, paid_at);

CREATE INDEX idx_shipments_vendor_status
    ON Shipments (vendor_order_id, shipment_status);

CREATE INDEX idx_reviews_reviewed_rating
    ON Reviews (reviewed_at, product_rating);

SELECT TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME, NON_UNIQUE
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
      'Orders',
      'Vendor_Orders',
      'Order_Items',
      'Payments',
      'Shipments',
      'Reviews'
  )
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;