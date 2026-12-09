/*
    File: database/05_security/04_revoke_privileges.sql
    Target Object(s): MySQL roles, user accounts, pckal_db schema privileges
    Description: REVOKE statements for removing database privileges during offboarding, role changes, or permission corrections.
    Prerequisites: Existing MySQL roles/users and prior grants from database/05_security/01_create_mysql_roles.sql and 02_grant_privileges.sql.
*/

USE pckal_db;

REVOKE DELETE ON pckal_db.Promotions FROM 'pckal_inventory_mgr';

REVOKE 'pckal_app_readwrite' FROM 'svc_pckal_app'@'localhost';

GRANT 'pckal_app_readwrite' TO 'svc_pckal_app'@'localhost';
SET DEFAULT ROLE 'pckal_app_readwrite' TO 'svc_pckal_app'@'localhost';

FLUSH PRIVILEGES;