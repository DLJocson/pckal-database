/*
    File: backend/tests/admin-reports.integration.test.ts
    Target Object(s): /api/admin/* endpoints; Users, Vendors, Categories, Products+specs, Vendor_Products; database/03_queries/c_reports/*
    Description: Integration tests for admin CRUD (users/roles, vendors, categories cycle guard, product+spec transaction, listings) and report endpoints returning JSON and CSV for all seven report datasets.
    Prerequisites: backend/src/app.ts, seeded pckal_db, svc_pckal_admin pool privileges, database/03_queries/c_reports/*.sql
*/
