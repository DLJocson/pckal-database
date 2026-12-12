USE pckal_db;

-- Drop existing roles for idempotency during development/testing
DROP ROLE IF EXISTS
    'pckal_app_readonly',
    'pckal_app_readwrite',
    'pckal_inventory_mgr',
    'pckal_vendor_mgr',
    'pckal_app_admin',
    'pckal_admin';

-- Create least-privilege database roles
CREATE ROLE
    'pckal_app_readonly',   -- Reporting / public catalog reads
    'pckal_app_readwrite',  -- Customer cart, checkout, orders, and reviews
    'pckal_inventory_mgr',  -- Inventory movement procedures only
    'pckal_vendor_mgr',     -- Vendor storefront, listings, inventory, promotions, fulfillment
    'pckal_app_admin',      -- Admin application DML (no DDL)
    'pckal_admin';          -- Schema and routine administration
