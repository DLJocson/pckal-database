/*
    File: database/05_security/02_grant_privileges.sql
    Target Object(s): MySQL roles, pckal_db schema objects, tables, views, functions, procedures, and triggers
    Description: GRANT statements that assign least-privilege database access to customer, vendor, administrator, reporting, and administrative roles.
    Prerequisites: database/05_security/01_create_mysql_roles.sql plus the schema and programmability objects that will receive privileges.
    Upgrade note: installs that previously granted schema-wide writes to 'pckal_app_readwrite'
    must re-run this file (it adds the required LOCK TABLES privilege for cart
    SELECT ... FOR UPDATE locking reads) AND first run
    `REVOKE INSERT, UPDATE ON pckal_db.* FROM 'pckal_app_readwrite';` — GRANT
    statements are additive and will not remove the legacy broad grant on their own.
*/

USE pckal_db;

-- Public/catalog/reporting reads
GRANT SELECT ON pckal_db.* TO 'pckal_app_readonly';

-- Customer-facing application: cart, checkout, orders, reviews.
-- Least-privilege table grants: SELECT across catalog/order views & tables,
-- direct writes restricted to own profile (Users), carts, and reviews;
-- checkout, inventory deductions, and payments go through DEFINER procedures.
GRANT SELECT ON pckal_db.* TO 'pckal_app_readwrite';
GRANT UPDATE ON pckal_db.Users TO 'pckal_app_readwrite';
GRANT INSERT, UPDATE ON pckal_db.Shopping_Carts TO 'pckal_app_readwrite';
GRANT INSERT, UPDATE, DELETE ON pckal_db.Cart_Items TO 'pckal_app_readwrite';
GRANT INSERT, UPDATE ON pckal_db.Reviews TO 'pckal_app_readwrite';
-- SELECT ... FOR UPDATE requires SELECT plus DELETE/LOCK TABLES/UPDATE on the
-- locked tables; cart concurrency checks lock Vendor_Products/Vendors/Inventory
-- rows read-only, so grant LOCK TABLES rather than write privileges.
GRANT LOCK TABLES ON pckal_db.* TO 'pckal_app_readwrite';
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
