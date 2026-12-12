/*
    File: database/05_security/04_revoke_privileges.sql
    Target Object(s): MySQL roles, user accounts, pckal_db schema privileges
    Description: REVOKE statements for removing database privileges during offboarding, role changes, or permission corrections.
    Prerequisites: Existing MySQL roles/users and prior grants from database/05_security/01_create_mysql_roles.sql and 02_grant_privileges.sql.
*/

USE pckal_db;

-- Customer application: remove cart-item delete and routine execution.
REVOKE DELETE ON pckal_db.Cart_Items FROM 'pckal_app_readwrite';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart FROM 'pckal_app_readwrite';
REVOKE EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total FROM 'pckal_app_readwrite';
REVOKE EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price FROM 'pckal_app_readwrite';

-- Inventory maintenance: remove procedure execution.
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory FROM 'pckal_inventory_mgr';

-- Vendor application: remove listing/inventory/promotion writes, profile and
-- shipment updates, and fulfillment procedure execution.
REVOKE INSERT, UPDATE, DELETE ON pckal_db.Vendor_Products FROM 'pckal_vendor_mgr';
REVOKE INSERT, UPDATE, DELETE ON pckal_db.Inventory FROM 'pckal_vendor_mgr';
REVOKE INSERT, UPDATE, DELETE ON pckal_db.Promotions FROM 'pckal_vendor_mgr';
REVOKE UPDATE ON pckal_db.Vendors FROM 'pckal_vendor_mgr';
REVOKE UPDATE ON pckal_db.Shipments FROM 'pckal_vendor_mgr';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory FROM 'pckal_vendor_mgr';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_update_vendor_order_status FROM 'pckal_vendor_mgr';
REVOKE EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price FROM 'pckal_vendor_mgr';

-- Admin application: remove DML and routine execution.
REVOKE SELECT, INSERT, UPDATE, DELETE ON pckal_db.* FROM 'pckal_app_admin';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_checkout_cart FROM 'pckal_app_admin';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_adjust_inventory FROM 'pckal_app_admin';
REVOKE EXECUTE ON PROCEDURE pckal_db.sp_update_vendor_order_status FROM 'pckal_app_admin';
REVOKE EXECUTE ON FUNCTION pckal_db.fn_calculate_order_total FROM 'pckal_app_admin';
REVOKE EXECUTE ON FUNCTION pckal_db.fn_calculate_promotional_price FROM 'pckal_app_admin';

-- Role assignments can be revoked independently of table privileges.
REVOKE 'pckal_app_readwrite' FROM 'svc_pckal_app'@'localhost';
REVOKE 'pckal_vendor_mgr'    FROM 'svc_pckal_vendor'@'localhost';
REVOKE 'pckal_app_admin'     FROM 'svc_pckal_admin'@'localhost';

GRANT 'pckal_app_readwrite' TO 'svc_pckal_app'@'localhost';
SET DEFAULT ROLE 'pckal_app_readwrite' TO 'svc_pckal_app'@'localhost';

FLUSH PRIVILEGES;
