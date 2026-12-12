/*
    File: backend/src/services/catalog.service.ts
    Target Object(s): Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Promotions, Reviews; vw_product_catalog, vw_vendor_listing_pricing, vw_active_promotions, vw_product_ratings, vw_vendor_ratings
    Description: Read-only catalog service. Serves categories, filtered product search/detail/compare, vendor storefronts, listing offers with fn_calculate_promotional_price-driven pricing, active promotions, and review lists. Applies the anti-corruption DTO mapping layer.
    Prerequisites: backend/src/config/database.config.ts readonly pool, backend/src/queries/catalog.queries.ts, backend/src/mappers/database-dto.mapper.ts
*/
