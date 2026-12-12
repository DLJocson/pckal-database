/*
    File: backend/src/routes/admin.routes.ts
    Target Object(s): /api/admin/users, /api/admin/vendors, /api/admin/categories, /api/admin/products, /api/admin/listings, /api/admin/reports/:name (+ .csv)
    Description: Administrator routes for user/role management, vendor oversight, category CRUD with cycle checks, product+spec CRUD in one transaction, listing oversight, and the seven report queries from database/03_queries/c_reports with CSV export via reports.service.ts.
    Prerequisites: backend/src/services/admin.service.ts, backend/src/services/reports.service.ts, svc_pckal_admin pool, pckal_app_admin DML grants
*/
