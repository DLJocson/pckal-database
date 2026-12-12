/*
    File: database/05_security/02_grant_privileges.sql
    Target Object(s): MySQL roles, pckal_db schema objects, tables, views, functions, procedures, and triggers
    Description: GRANT statements that assign least-privilege database access to customer, vendor, administrator, reporting, and administrative roles.
    Prerequisites: database/05_security/01_create_mysql_roles.sql plus the schema and programmability objects that will receive privileges.
*/

USE pckal_db;

-- Public/catalog/reporting reads
GRANT SELECT ON pckal_db.* TO 'pckal_app_readonly';

-- Customer-facing application: cart, checkout, orders, reviews.
-- DELETE is limited to Cart_Items; routine writes go through DEFINER procedures.
GRANT SELECT, INSERT, UPDATE ON pckal_db.* TO 'pckal_app_readwrite';
GRANT DELETE ON pckal_db.Cart_Items TO 'pckal_app_readwrite';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price TO 'pckal_app_readwrite';

-- Inventory-only maintenance account. Stock changes are performed by the
-- DEFINER procedure so this role does not need direct table writes.
GRANT SELECT ON pckal_db.* TO 'pckal_inventory_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory TO 'pckal_inventory_mgr';

-- Vendor-facing application: storefront profile, listings, inventory,
-- promotions, fulfillment status, and shipment tracking updates.
GRANT SELECT ON pckal_db.* TO 'pckal_vendor_mgr';
GRANT INSERT, UPDATE, DELETE ON pckal_db.Vendor_Products TO 'pckal_vendor_mgr';
GRANT INSERT, UPDATE, DELETE ON pckal_db.Inventory TO 'pckal_vendor_mgr';
GRANT INSERT, UPDATE, DELETE ON pckal_db.Promotions TO 'pckal_vendor_mgr';
GRANT UPDATE ON pckal_db.Vendors TO 'pckal_vendor_mgr';
GRANT UPDATE ON pckal_db.Shipments TO 'pckal_vendor_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory TO 'pckal_vendor_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_update_vendor_order_status TO 'pckal_vendor_mgr';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price TO 'pckal_vendor_mgr';

-- Admin application: full DML plus routine execution, but no DDL.
GRANT SELECT, INSERT, UPDATE, DELETE ON pckal_db.* TO 'pckal_app_admin';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart TO 'pckal_app_admin';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory TO 'pckal_app_admin';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_update_vendor_order_status TO 'pckal_app_admin';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total TO 'pckal_app_admin';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price TO 'pckal_app_admin';

-- Database administration / migrations.
GRANT ALL PRIVILEGES ON pckal_db.* TO 'pckal_admin';

FLUSH PRIVILEGES;
