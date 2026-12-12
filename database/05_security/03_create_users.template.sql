/*
    File: database/05_security/03_create_users.template.sql
    Target Object(s): MySQL user accounts and role assignments
    Description: Template CREATE USER statements with password placeholders for application accounts mapped to the security roles.
    Prerequisites: MySQL role definitions from database/05_security/01_create_mysql_roles.sql and privilege grants from database/05_security/02_grant_privileges.sql.
*/


USE pckal_db;

DROP USER IF EXISTS
    'svc_pckal_readonly'@'localhost',
    'svc_pckal_app'@'localhost',
    'svc_pckal_inventory'@'localhost',
    'svc_pckal_vendor'@'localhost',
    'svc_pckal_admin'@'localhost',
    'dba_pckal'@'localhost';

CREATE USER 'svc_pckal_readonly'@'localhost' IDENTIFIED BY 'Pckal_R0_Test#2026';
CREATE USER 'svc_pckal_app'@'localhost'      IDENTIFIED BY 'Pckal_App_Test#2026';
CREATE USER 'svc_pckal_inventory'@'localhost' IDENTIFIED BY 'Pckal_Inv_Test#2026';
CREATE USER 'svc_pckal_vendor'@'localhost'   IDENTIFIED BY 'Pckal_Vendor_Test#2026';
CREATE USER 'svc_pckal_admin'@'localhost'    IDENTIFIED BY 'Pckal_Admin_Test#2026';
CREATE USER 'dba_pckal'@'localhost'          IDENTIFIED BY 'Pckal_Dba_Test#2026';

GRANT 'pckal_app_readonly'  TO 'svc_pckal_readonly'@'localhost';
GRANT 'pckal_app_readwrite' TO 'svc_pckal_app'@'localhost';
GRANT 'pckal_inventory_mgr' TO 'svc_pckal_inventory'@'localhost';
GRANT 'pckal_vendor_mgr'    TO 'svc_pckal_vendor'@'localhost';
GRANT 'pckal_app_admin'     TO 'svc_pckal_admin'@'localhost';
GRANT 'pckal_admin'         TO 'dba_pckal'@'localhost';


SET DEFAULT ROLE ALL TO
    'svc_pckal_readonly'@'localhost',
    'svc_pckal_app'@'localhost',
    'svc_pckal_inventory'@'localhost',
    'svc_pckal_vendor'@'localhost',
    'svc_pckal_admin'@'localhost',
    'dba_pckal'@'localhost';

FLUSH PRIVILEGES;
