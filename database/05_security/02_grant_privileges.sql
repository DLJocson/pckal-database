/*
    File: database/05_security/02_grant_privileges.sql
    Target Object(s): MySQL roles, pckal_db schema objects, tables, views, functions, procedures, and triggers
    Description: GRANT statements that assign least-privilege database access to customer, vendor, administrator, reporting, and administrative roles.
    Prerequisites: database/05_security/01_create_mysql_roles.sql plus the schema and programmability objects that will receive privileges.
*/

USE pckal_db;

GRANT SELECT ON pckal_db.* TO 'pckal_app_readonly';

GRANT SELECT, INSERT, UPDATE ON pckal_db.* TO 'pckal_app_readwrite';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total TO 'pckal_app_readwrite';
GRANT EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price TO 'pckal_app_readwrite';

GRANT SELECT ON pckal_db.* TO 'pckal_inventory_mgr';
GRANT INSERT, UPDATE, DELETE ON pckal_db.Promotions TO 'pckal_inventory_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory TO 'pckal_inventory_mgr';
GRANT EXECUTE ON PROCEDURE pckal_db.sp_update_vendor_order_status TO 'pckal_inventory_mgr';

GRANT ALL PRIVILEGES ON pckal_db.* TO 'pckal_admin';

FLUSH PRIVILEGES;