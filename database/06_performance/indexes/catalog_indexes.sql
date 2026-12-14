/*
    File: database/06_performance/indexes/catalog_indexes.sql
    Target Object(s): Products, Categories, CPU_Specifications, GPU_Specifications,
                      Vendor_Products
    Description: Secondary indexes for product catalog searches, category/brand filtering,
                 and active product listings.
    Prerequisites: Core catalog and vendor listing tables created in database/01_schema/.
*/

USE pckal_db;

CREATE INDEX idx_products_category_name
    ON Products (category_id, product_name);

CREATE INDEX idx_products_brand_name
    ON Products (brand, product_name);

CREATE INDEX idx_products_name
    ON Products (product_name);

CREATE INDEX idx_categories_parent_name
    ON Categories (parent_category_id, category_name);

CREATE INDEX idx_cpu_specs_socket_cores
    ON CPU_Specifications (socket_type, core_count);

CREATE INDEX idx_gpu_specs_chipset_vram
    ON GPU_Specifications (chipset, vram_capacity_gb);

CREATE INDEX idx_vendor_products_product_status_price
    ON Vendor_Products (product_id, listing_status, price);

CREATE INDEX idx_vendor_products_status_price
    ON Vendor_Products (listing_status, price);

CREATE INDEX idx_promotions_listing_dates
    ON Promotions (vendor_product_id, start_date, end_date);

SELECT TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME, NON_UNIQUE
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
      'Products',
      'Categories',
      'CPU_Specifications',
      'GPU_Specifications',
      'Vendor_Products',
      'Promotions'
  )
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;