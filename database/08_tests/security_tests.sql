/*
    File: database/08_tests/security_tests.sql
    Target Object(s): MySQL roles, MySQL user accounts, pckal_db privileges, tables, views, functions, procedures, and triggers
    Description: Security tests verifying that database roles grant expected access and deny unauthorized operations on protected PCKAL objects.
    Prerequisites: Security scripts through database/05_security/04_revoke_privileges.sql, schema/programmability objects, and sufficient MySQL administrative access to inspect mysql.* and information_schema privilege metadata. Run as dba_pckal or another admin account.
*/

USE pckal_db;

CREATE TEMPORARY TABLE security_results (
    test_name VARCHAR(140) NOT NULL,
    status     VARCHAR(10) NOT NULL,
    detail     TEXT NULL
);

-- Service accounts and roles must exist.
INSERT INTO security_results
SELECT CONCAT('mysql_user_', u.expected_user), IF(u.found = 1, 'PASS', 'FAIL'), 'mysql.user account exists'
FROM (
    SELECT 'svc_pckal_readonly' AS expected_user, COUNT(*) AS found FROM mysql.user WHERE user = 'svc_pckal_readonly'
    UNION ALL SELECT 'svc_pckal_app',      COUNT(*) FROM mysql.user WHERE user = 'svc_pckal_app'
    UNION ALL SELECT 'svc_pckal_inventory',COUNT(*) FROM mysql.user WHERE user = 'svc_pckal_inventory'
    UNION ALL SELECT 'svc_pckal_vendor',   COUNT(*) FROM mysql.user WHERE user = 'svc_pckal_vendor'
    UNION ALL SELECT 'svc_pckal_admin',    COUNT(*) FROM mysql.user WHERE user = 'svc_pckal_admin'
    UNION ALL SELECT 'dba_pckal',          COUNT(*) FROM mysql.user WHERE user = 'dba_pckal'
) u;

INSERT INTO security_results
SELECT CONCAT('mysql_role_', r.expected_role), IF(r.found = 1, 'PASS', 'FAIL'), 'mysql.user role exists'
FROM (
    SELECT 'pckal_app_readonly' AS expected_role, COUNT(*) AS found FROM mysql.user WHERE user = 'pckal_app_readonly'
    UNION ALL SELECT 'pckal_app_readwrite', COUNT(*) FROM mysql.user WHERE user = 'pckal_app_readwrite'
    UNION ALL SELECT 'pckal_inventory_mgr', COUNT(*) FROM mysql.user WHERE user = 'pckal_inventory_mgr'
    UNION ALL SELECT 'pckal_vendor_mgr',    COUNT(*) FROM mysql.user WHERE user = 'pckal_vendor_mgr'
    UNION ALL SELECT 'pckal_app_admin',     COUNT(*) FROM mysql.user WHERE user = 'pckal_app_admin'
    UNION ALL SELECT 'pckal_admin',         COUNT(*) FROM mysql.user WHERE user = 'pckal_admin'
) r;

-- Role assignments through mysql.role_edges.
INSERT INTO security_results
SELECT CONCAT('role_assignment_', e.expected_pair), IF(e.found = 1, 'PASS', 'FAIL'), 'mysql.role_edges grant exists'
FROM (
    SELECT 'svc_pckal_readonly=pckal_app_readonly' AS expected_pair, COUNT(*) AS found
      FROM mysql.role_edges WHERE FROM_USER='pckal_app_readonly'  AND TO_USER='svc_pckal_readonly'
    UNION ALL SELECT 'svc_pckal_app=pckal_app_readwrite', COUNT(*)
      FROM mysql.role_edges WHERE FROM_USER='pckal_app_readwrite' AND TO_USER='svc_pckal_app'
    UNION ALL SELECT 'svc_pckal_inventory=pckal_inventory_mgr', COUNT(*)
      FROM mysql.role_edges WHERE FROM_USER='pckal_inventory_mgr' AND TO_USER='svc_pckal_inventory'
    UNION ALL SELECT 'svc_pckal_vendor=pckal_vendor_mgr', COUNT(*)
      FROM mysql.role_edges WHERE FROM_USER='pckal_vendor_mgr'    AND TO_USER='svc_pckal_vendor'
    UNION ALL SELECT 'svc_pckal_admin=pckal_app_admin', COUNT(*)
      FROM mysql.role_edges WHERE FROM_USER='pckal_app_admin'     AND TO_USER='svc_pckal_admin'
    UNION ALL SELECT 'dba_pckal=pckal_admin', COUNT(*)
      FROM mysql.role_edges WHERE FROM_USER='pckal_admin'         AND TO_USER='dba_pckal'
) e;

-- Schema-level privileges.
INSERT INTO security_results
SELECT CONCAT('schema_priv_', sp.role_name, '_', sp.privilege_type), IF(sp.found = 1, 'PASS', 'FAIL'), 'information_schema.SCHEMA_PRIVILEGES'
FROM (
    SELECT 'pckal_app_readwrite' AS role_name, 'SELECT' AS privilege_type, COUNT(*) AS found
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='SELECT'
    UNION ALL SELECT 'pckal_vendor_mgr','SELECT', COUNT(*)
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='SELECT'
    UNION ALL SELECT 'pckal_app_admin','SELECT', COUNT(*)
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_admin%' AND PRIVILEGE_TYPE='SELECT'
    UNION ALL SELECT 'pckal_app_admin','DELETE', COUNT(*)
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_admin%' AND PRIVILEGE_TYPE='DELETE'
) sp;

-- Table-level privileges required by the application.
INSERT INTO security_results
SELECT CONCAT('table_priv_', tp.check_name), IF(tp.found = 1, 'PASS', 'FAIL'), 'information_schema.TABLE_PRIVILEGES'
FROM (
    SELECT 'app_readwrite_update_users' AS check_name, COUNT(*) AS found
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Users'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='UPDATE'
    UNION ALL SELECT 'app_readwrite_insert_shopping_carts', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Shopping_Carts'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='INSERT'
    UNION ALL SELECT 'app_readwrite_insert_cart_items', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Cart_Items'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='INSERT'
    UNION ALL SELECT 'app_readwrite_delete_cart_items', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Cart_Items'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='DELETE'
    UNION ALL SELECT 'app_readwrite_insert_reviews', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Reviews'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='INSERT'
    UNION ALL SELECT 'app_readwrite_update_reviews', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Reviews'
       AND GRANTEE LIKE '%pckal_app_readwrite%' AND PRIVILEGE_TYPE='UPDATE'
    UNION ALL SELECT 'vendor_mgr_insert_vendor_products', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Vendor_Products'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='INSERT'
    UNION ALL SELECT 'vendor_mgr_update_inventory', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Inventory'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='UPDATE'
    UNION ALL SELECT 'vendor_mgr_delete_promotions', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Promotions'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='DELETE'
    UNION ALL SELECT 'vendor_mgr_update_vendors', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Vendors'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='UPDATE'
    UNION ALL SELECT 'vendor_mgr_update_shipments', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Shipments'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='UPDATE'
) tp;

-- Routine EXECUTE privileges (stored in mysql.procs_priv; there is no
-- information_schema.ROUTINE_PRIVILEGES table in MySQL 8).
INSERT INTO security_results
SELECT CONCAT('routine_exec_', rp.check_name), IF(rp.found = 1, 'PASS', 'FAIL'), 'mysql.procs_priv'
FROM (
    SELECT 'app_readwrite_sp_checkout_cart' AS check_name, COUNT(*) AS found
      FROM mysql.procs_priv
     WHERE Db='pckal_db' AND Routine_name='sp_checkout_cart' AND Routine_type='PROCEDURE'
       AND User LIKE '%pckal_app_readwrite%' AND Proc_priv LIKE '%Execute%'
    UNION ALL SELECT 'vendor_mgr_sp_adjust_inventory', COUNT(*)
      FROM mysql.procs_priv
     WHERE Db='pckal_db' AND Routine_name='sp_adjust_inventory' AND Routine_type='PROCEDURE'
       AND User LIKE '%pckal_vendor_mgr%' AND Proc_priv LIKE '%Execute%'
    UNION ALL SELECT 'vendor_mgr_sp_update_vendor_order_status', COUNT(*)
      FROM mysql.procs_priv
     WHERE Db='pckal_db' AND Routine_name='sp_update_vendor_order_status' AND Routine_type='PROCEDURE'
       AND User LIKE '%pckal_vendor_mgr%' AND Proc_priv LIKE '%Execute%'
    UNION ALL SELECT 'inventory_mgr_sp_adjust_inventory', COUNT(*)
      FROM mysql.procs_priv
     WHERE Db='pckal_db' AND Routine_name='sp_adjust_inventory' AND Routine_type='PROCEDURE'
       AND User LIKE '%pckal_inventory_mgr%' AND Proc_priv LIKE '%Execute%'
    UNION ALL SELECT 'app_admin_sp_update_vendor_order_status', COUNT(*)
      FROM mysql.procs_priv
     WHERE Db='pckal_db' AND Routine_name='sp_update_vendor_order_status' AND Routine_type='PROCEDURE'
       AND User LIKE '%pckal_app_admin%' AND Proc_priv LIKE '%Execute%'
) rp;

-- Negative checks: privileges that must NOT be granted.
INSERT INTO security_results
SELECT CONCAT('deny_', d.check_name), IF(d.bad = 0, 'PASS', 'FAIL'), 'unexpected privilege present'
FROM (
    SELECT 'app_readwrite_schema_writes' AS check_name, COUNT(*) AS bad
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_readwrite%'
       AND PRIVILEGE_TYPE IN ('INSERT','UPDATE','DELETE')
    UNION ALL SELECT 'app_readwrite_protected_table_writes', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_readwrite%'
       AND TABLE_NAME IN ('Orders','Payments','Inventory','User_Roles','Roles','Vendors','Products')
       AND PRIVILEGE_TYPE IN ('INSERT','UPDATE','DELETE')
    UNION ALL SELECT 'readonly_schema_insert', COUNT(*)
      FROM information_schema.SCHEMA_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_app_readonly%' AND PRIVILEGE_TYPE IN ('INSERT','UPDATE','DELETE')
    UNION ALL SELECT 'inventory_mgr_table_writes', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND GRANTEE LIKE '%pckal_inventory_mgr%'
       AND PRIVILEGE_TYPE IN ('INSERT','UPDATE','DELETE')
    UNION ALL SELECT 'vendor_mgr_delete_users', COUNT(*)
      FROM information_schema.TABLE_PRIVILEGES
     WHERE TABLE_SCHEMA='pckal_db' AND TABLE_NAME='Users'
       AND GRANTEE LIKE '%pckal_vendor_mgr%' AND PRIVILEGE_TYPE='DELETE'
) d;

SELECT test_name, status, detail
FROM security_results
ORDER BY status DESC, test_name;
