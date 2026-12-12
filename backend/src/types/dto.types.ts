/*
    File: backend/src/types/dto.types.ts
    Target Object(s): API request/response DTOs and Zod schemas for all /api domains
    Description: Public DTO contracts mirroring backend/src/mappers/database-dto.mapper.ts output: User, Product, Offer, Cart, Order (with derived overall_status), VendorOrder, Review (product_rating + seller_rating), Promotion, report rows, and pagination/filter params. Includes Zod schemas consumed by validation.middleware.ts.
    Prerequisites: database/01_schema column names; Phase 1 DTO mapping decisions
*/
