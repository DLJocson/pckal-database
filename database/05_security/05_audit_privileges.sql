/*
    File: database/05_security/05_audit_privileges.sql
    Target Object(s): mysql.user, mysql.db, mysql.tables_priv, information_schema role and privilege metadata
    Description: Audit queries and checks for reviewing MySQL account privileges, role grants, schema access, and unexpected permissions.
    Prerequisites: Security scripts through database/05_security/04_revoke_privileges.sql and sufficient MySQL administrative access to inspect grants.
*/

SELECT CURRENT_USER(), CURRENT_ROLE();

SHOW GRANTS FOR 'pckal_app_readonly';
SHOW GRANTS FOR 'pckal_app_readwrite';
SHOW GRANTS FOR 'pckal_inventory_mgr';
SHOW GRANTS FOR 'pckal_vendor_mgr';
SHOW GRANTS FOR 'pckal_app_admin';
SHOW GRANTS FOR 'pckal_admin';


SHOW GRANTS FOR 'svc_pckal_readonly'@'localhost' USING 'pckal_app_readonly';
SHOW GRANTS FOR 'svc_pckal_app'@'localhost'      USING 'pckal_app_readwrite';
SHOW GRANTS FOR 'svc_pckal_inventory'@'localhost' USING 'pckal_inventory_mgr';
SHOW GRANTS FOR 'svc_pckal_vendor'@'localhost'   USING 'pckal_vendor_mgr';
SHOW GRANTS FOR 'svc_pckal_admin'@'localhost'    USING 'pckal_app_admin';

SELECT COUNT(*) AS promotion_count FROM pckal_db.Promotions;
