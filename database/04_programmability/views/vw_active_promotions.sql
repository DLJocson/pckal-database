/*
    File: database/04_programmability/views/vw_active_promotions.sql
    Table(s): Promotions, Vendor_Products, Products, Vendors
    Description: Lists all currently active promotions as of CURDATE() along
                 with regular price, promotional price, and discount savings.
                 Inactive/discontinued listings and suspended vendors are
                 excluded, and the promotional price is computed once per
                 listing via a derived table.
    Prerequisite(s): 01_schema/.../04_vendors.sql through 12_promotions.sql,
                     fn_calculate_promotional_price
*/

USE pckal_db;

CREATE OR REPLACE VIEW vw_active_promotions AS
SELECT
    active.promotion_id,
    active.vendor_product_id,
    active.vendor_id,
    active.vendor_name,
    active.product_id,
    active.product_name,
    active.brand,
    active.seller_sku,
    active.listing_status,
    active.discount_type,
    active.discount_value,
    active.start_date,
    active.end_date,
    active.regular_price,
    active.promotional_price,
    ROUND(active.regular_price - active.promotional_price, 2) AS savings_per_unit
FROM (
    SELECT
        pr.promotion_id,
        pr.vendor_product_id,
        v.vendor_id,
        v.store_name AS vendor_name,
        p.product_id,
        p.product_name,
        p.brand,
        vp.seller_sku,
        vp.listing_status,
        pr.discount_type,
        pr.discount_value,
        pr.start_date,
        pr.end_date,
        vp.price AS regular_price,
        fn_calculate_promotional_price(vp.vendor_product_id, CURDATE()) AS promotional_price
    FROM Promotions pr
    JOIN Vendor_Products vp ON vp.vendor_product_id = pr.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Vendors v ON v.vendor_id = vp.vendor_id
    WHERE CURDATE() BETWEEN pr.start_date AND pr.end_date
      AND vp.listing_status = 'active'
      AND v.account_status = 'active'
) active;
