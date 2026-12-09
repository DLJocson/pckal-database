USE pckal_db;

-- Drop existing roles for idempotency during development/testing
DROP ROLE IF EXISTS 
    'pckal_app_readonly',
    'pckal_app_readwrite',
    'pckal_inventory_mgr',
    'pckal_admin';

-- Create least-privilege database roles
CREATE ROLE 
    'pckal_app_readonly',   -- Reporting / read-only service
    'pckal_app_readwrite',  -- Standard application runtime service
    'pckal_inventory_mgr',  -- Vendor / inventory / promotion operations
    'pckal_admin';          -- Schema and routine administration