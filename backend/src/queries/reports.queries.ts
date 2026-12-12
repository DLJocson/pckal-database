/*
    File: backend/src/queries/reports.queries.ts
    Target Object(s): database/03_queries/c_reports/* report SQL, vw_monthly_sales, vw_best_selling_products, vw_vendor_sales_summary, vw_product_ratings, vw_vendor_ratings
    Description: Parameterized report queries backing /api/admin/reports/:name. Ports the seven report datasets from database/03_queries/c_reports with consistent completed-suborder + succeeded-payment filtering, returning tabular rows for JSON and CSV serializers.
    Prerequisites: database/03_queries/c_reports/*.sql; database/04_programmability/views/*; backend/src/config/database.config.ts admin/readonly pools
*/
