/*
    File: frontend/src/pages/admin/AdminReportsPage.tsx
    Target Object(s): GET /api/admin/reports/:name, GET /api/admin/reports/:name.csv (database/03_queries/c_reports/*)
    Description: Admin reporting hub: seven report datasets rendered as tables with CSV export buttons. No raw SQL display — report names map to backend queries only.
    Prerequisites: frontend/src/components/ui/DataTable.tsx, /api/admin/reports endpoints, CSV download support in api/api-client.ts
*/
