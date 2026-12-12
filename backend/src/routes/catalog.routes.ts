/*
    File: backend/src/routes/catalog.routes.ts
    Target Object(s): GET /api/categories, GET /api/products, GET /api/products/:id, GET /api/products/compare, GET /api/vendors/:id/storefront, GET /api/products/:id/offers, GET /api/promotions, GET /api/products/:id/reviews, GET /api/vendors/:id/reviews
    Description: Public catalog routes. Serves categories, product catalog/detail/compare, vendor storefronts, per-listing offers with promotional pricing, active promotions, and product/vendor review lists via the pckal_db views.
    Prerequisites: backend/src/services/catalog.service.ts, vw_product_catalog, vw_vendor_listing_pricing, vw_active_promotions, vw_product_ratings, vw_vendor_ratings
*/
