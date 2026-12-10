/*
    File: database/06_performance/indexes/inventory_indexes.sql
    Target Object(s): Inventory, Inventory_Transactions, Vendor_Products, Vendors
    Description: Indexes supporting stock-level checks, low-stock reporting,
                 inventory movement history, and checkout availability lookups.
    Prerequisites: Schema scripts through database/01_schema/c_vendor_listings_inventory/11_inventory_transactions.sql;
                   sample data in database/02_sample_data/parts.
*/

USE pckal_db;

CREATE INDEX idx_inventory_quantity_threshold
    ON Inventory (quantity_on_hand, low_stock_threshold);

CREATE INDEX idx_vendor_products_status_vendor
    ON Vendor_Products (listing_status, vendor_id);

CREATE INDEX idx_vendor_products_status_product
    ON Vendor_Products (listing_status, product_id);

CREATE INDEX idx_vendors_status_name
    ON Vendors (account_status, store_name);

CREATE INDEX idx_inventory_transactions_listing_date
    ON Inventory_Transactions (vendor_product_id, transaction_date, inventory_transaction_id);

CREATE INDEX idx_inventory_transactions_type_date
    ON Inventory_Transactions (transaction_type, transaction_date);

SELECT TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME, NON_UNIQUE
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
      'Inventory',
      'Inventory_Transactions',
      'Vendor_Products',
      'Vendors'
  )
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;