/*
    File: backend/src/services/reports.service.ts
    Target Object(s): database/03_queries/c_reports/* datasets, vw_monthly_sales, vw_best_selling_products, vw_vendor_sales_summary, vw_product_ratings, vw_vendor_ratings
    Description: Report service. Runs the named report queries from queries/reports.queries.ts and serializes results to JSON rows or CSV for /api/admin/reports/:name endpoints.
    Prerequisites: backend/src/queries/reports.queries.ts, backend/src/config/database.config.ts admin/readonly pools
*/
