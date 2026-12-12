/*
    File: backend/src/queries/catalog.queries.ts
    Target Object(s): Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Promotions, Reviews; vw_product_catalog, vw_vendor_listing_pricing, vw_active_promotions, vw_product_ratings, vw_vendor_ratings
    Description: Parameterized read queries for the public catalog domain: category tree, product search/detail/compare, vendor storefront, per-listing offers with promotional pricing, active promotions, and product/vendor review lists.
    Prerequisites: database/04_programmability/views/*; backend/src/config/database.config.ts readonly pool
*/
