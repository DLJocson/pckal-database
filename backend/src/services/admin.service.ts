/*
    File: backend/src/services/admin.service.ts
    Target Object(s): Users, User_Roles, Roles, Vendors, Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Shipments
    Description: Admin service. CRUD for users/roles, vendors, categories (with cycle prevention), products with CPU/GPU spec rows in a single transaction, and listing oversight; delegates report execution to reports.service.ts.
    Prerequisites: backend/src/config/database.config.ts admin pool, backend/src/queries/admin.queries.ts, pckal_app_admin grants
*/
