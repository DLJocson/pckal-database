/*
    File: backend/src/mappers/database-dto.mapper.ts
    Target Object(s): All pckal_db tables exposed through the API
    Description: Anti-corruption layer mapping DB column names to public DTO field names: seller_sku→vendor_sku, listing_status→status, low_stock_threshold→reorder_threshold, product_name→name, account_status→status, payment_method→method, payment_status→status, transaction_reference→reference, review_text→comment, reviewed_at→created_at. Single place for field-name drift.
    Prerequisites: database/01_schema column names; backend/src/types/dto.types.ts
*/
