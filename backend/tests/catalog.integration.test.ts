/*
    File: backend/tests/catalog.integration.test.ts
    Target Object(s): GET /api/categories, /api/products*, /api/vendors/:id/storefront, /api/promotions, review list endpoints; catalog views
    Description: Integration tests for public catalog endpoints: product listing/filters/detail/compare, offers with promotional pricing, storefront aggregation, active promotions, and review reads. Verifies DTO field mapping and empty-result behavior.
    Prerequisites: backend/src/app.ts, seeded pckal_db catalog data, backend/src/services/catalog.service.ts
*/
