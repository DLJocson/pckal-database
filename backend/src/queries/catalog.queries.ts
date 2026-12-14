/*
    File: backend/src/queries/catalog.queries.ts
    Target Object(s): Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Promotions, Reviews; vw_product_catalog, vw_vendor_listing_pricing, vw_active_promotions, vw_product_ratings, vw_vendor_ratings
    Description: Parameterized read queries for the public catalog domain: category tree, product search/detail/compare, vendor storefront, per-listing offers with promotional pricing, active promotions, and product/vendor review lists.
    Prerequisites: database/04_programmability/views/*; backend/src/config/database.config.ts readonly pool
*/

const PRODUCT_FILTER_CTE = `
  WITH RECURSIVE cat_tree AS (
    SELECT category_id FROM Categories WHERE category_id = ?
    UNION ALL
    SELECT c.category_id FROM Categories c
    JOIN cat_tree ct ON c.parent_category_id = ct.category_id
  )`;

const PRODUCT_FILTER_WHERE = `
    WHERE (? IS NULL OR p.product_name LIKE CONCAT('%', ?, '%')
        OR p.brand LIKE CONCAT('%', ?, '%')
        OR p.model_number LIKE CONCAT('%', ?, '%')
        OR p.variant LIKE CONCAT('%', ?, '%'))
      AND (? IS NULL OR p.category_id IN (SELECT category_id FROM cat_tree))
      AND (? IS NULL OR (? = 'cpu' AND cpu.product_id IS NOT NULL)
        OR (? = 'gpu' AND gpu.product_id IS NOT NULL)
        OR (? = 'other' AND cpu.product_id IS NULL AND gpu.product_id IS NULL))
      AND (? IS NULL OR p.brand = ?)
      AND ((? IS NULL AND ? IS NULL) OR EXISTS (
            SELECT 1 FROM vw_vendor_listing_pricing vlp
            WHERE vlp.product_id = p.product_id
              AND vlp.listing_status = 'active'
              AND vlp.vendor_status = 'active'
              AND vlp.quantity_on_hand > 0
              AND (? IS NULL OR vlp.effective_price >= ?)
              AND (? IS NULL OR vlp.effective_price <= ?)))
      AND (? IS NULL
        OR (? = 'true' AND EXISTS (
              SELECT 1 FROM vw_vendor_listing_pricing vlp2
              WHERE vlp2.product_id = p.product_id
                AND vlp2.listing_status = 'active'
                AND vlp2.vendor_status = 'active'
                AND vlp2.quantity_on_hand > 0))
        OR (? = 'false' AND NOT EXISTS (
              SELECT 1 FROM vw_vendor_listing_pricing vlp3
              WHERE vlp3.product_id = p.product_id
                AND vlp3.listing_status = 'active'
                AND vlp3.vendor_status = 'active'
                AND vlp3.quantity_on_hand > 0)))
      AND (? IS NULL OR cpu.socket_type = ?)
      AND (? IS NULL OR cpu.core_count >= ?)
      AND (? IS NULL OR gpu.vram_capacity_gb >= ?)`;

export const catalogQueries = {
  listCategories: `
    SELECT c.category_id, c.category_name, c.parent_category_id,
           pc.category_name AS parent_category_name, c.description
    FROM Categories c
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    ORDER BY c.category_name`,

  categoryById: `
    SELECT c.category_id, c.category_name, c.parent_category_id,
           pc.category_name AS parent_category_name, c.description
    FROM Categories c
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    WHERE c.category_id = ?`,

  searchProducts: `
    ${PRODUCT_FILTER_CTE}
    SELECT DISTINCT p.product_id, p.product_name, p.brand, p.model_number,
           p.variant, p.description AS product_description, p.category_id, c.category_name,
           pc.category_name AS parent_category_name,
           cpu.socket_type, cpu.core_count, cpu.thread_count, cpu.base_clock_ghz,
           cpu.boost_clock_ghz, cpu.tdp_watts AS cpu_tdp_watts,
           gpu.chipset AS gpu_chipset, gpu.vram_capacity_gb, gpu.memory_type AS gpu_memory_type,
           gpu.interface AS gpu_interface, gpu.tdp_watts AS gpu_tdp_watts
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    ${PRODUCT_FILTER_WHERE}
    ORDER BY p.product_name, p.product_id
    LIMIT ? OFFSET ?`,

  countProducts: `
    ${PRODUCT_FILTER_CTE}
    SELECT COUNT(DISTINCT p.product_id) AS total
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    ${PRODUCT_FILTER_WHERE}`,

  productById: `
    SELECT p.product_id, p.product_name, p.brand, p.model_number, p.variant,
           p.description AS product_description, p.category_id, c.category_name,
           pc.category_name AS parent_category_name,
           cpu.socket_type, cpu.core_count, cpu.thread_count, cpu.base_clock_ghz,
           cpu.boost_clock_ghz, cpu.tdp_watts AS cpu_tdp_watts,
           gpu.chipset AS gpu_chipset, gpu.vram_capacity_gb, gpu.memory_type AS gpu_memory_type,
           gpu.interface AS gpu_interface, gpu.tdp_watts AS gpu_tdp_watts
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    WHERE p.product_id = ?`,

  productRatings: `
    SELECT product_id, review_count, avg_product_rating
    FROM vw_product_ratings
    WHERE product_id = ?`,

  productRatingsBulk: `
    SELECT product_id, review_count, avg_product_rating
    FROM vw_product_ratings
    WHERE product_id IN (?)`,

  offersForProduct: `
    SELECT vlp.vendor_product_id, vlp.vendor_id, vlp.vendor_name, vlp.vendor_status,
           vlp.product_id, vlp.product_name, vlp.brand, p.model_number, vlp.seller_sku,
           vlp.listing_status, vlp.quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold,
           vlp.regular_price, vlp.effective_price, vlp.discount_per_unit,
           vlp.promotion_id, vlp.discount_type, vlp.discount_value,
           vlp.promo_start_date, vlp.promo_end_date,
           vr.avg_seller_rating, vr.seller_rating_count
    FROM vw_vendor_listing_pricing vlp
    JOIN Products p ON p.product_id = vlp.product_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vlp.vendor_product_id
    LEFT JOIN vw_vendor_ratings vr ON vr.vendor_id = vlp.vendor_id
    WHERE vlp.product_id = ?
      AND vlp.listing_status = 'active'
      AND vlp.vendor_status = 'active'
      AND vlp.quantity_on_hand > 0
    ORDER BY vlp.effective_price ASC, vlp.vendor_name ASC`,

  lowestOfferPerProduct: `
    SELECT vlp.product_id, MIN(vlp.effective_price) AS min_price
    FROM vw_vendor_listing_pricing vlp
    WHERE vlp.listing_status = 'active'
      AND vlp.vendor_status = 'active'
      AND vlp.quantity_on_hand > 0
    GROUP BY vlp.product_id`,

  compareProducts: `
    SELECT p.product_id, p.product_name, p.brand, p.model_number, p.variant,
           p.description AS product_description, p.category_id, c.category_name,
           pc.category_name AS parent_category_name,
           cpu.socket_type, cpu.core_count, cpu.thread_count, cpu.base_clock_ghz,
           cpu.boost_clock_ghz, cpu.tdp_watts AS cpu_tdp_watts,
           gpu.chipset AS gpu_chipset, gpu.vram_capacity_gb, gpu.memory_type AS gpu_memory_type,
           gpu.interface AS gpu_interface, gpu.tdp_watts AS gpu_tdp_watts
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    WHERE p.product_id IN (?)
    ORDER BY p.product_id`,

  activePromotions: `
    SELECT ap.promotion_id, ap.vendor_product_id, ap.vendor_id, ap.vendor_name,
           ap.product_id, ap.product_name, ap.brand, ap.seller_sku, ap.listing_status,
           ap.discount_type, ap.discount_value, ap.start_date, ap.end_date,
           ap.regular_price, ap.promotional_price, ap.savings_per_unit
    FROM vw_active_promotions ap
    ORDER BY ap.end_date ASC, ap.savings_per_unit DESC`,

  promotionById: `
    SELECT promotion_id, vendor_product_id, discount_type, discount_value, start_date, end_date
    FROM Promotions
    WHERE promotion_id = ?`,

  vendorById: `
    SELECT vendor_id, user_id, store_name, store_description, business_address,
           contact_number, account_status, created_at
    FROM Vendors
    WHERE vendor_id = ?`,

  vendorRating: `
    SELECT vendor_id, vendor_name, vendor_status, seller_rating_count, avg_seller_rating
    FROM vw_vendor_ratings
    WHERE vendor_id = ?`,

  vendorSalesSummary: `
    SELECT vendor_id, vendor_name, vendor_status, completed_suborders_count,
           total_units_sold, gross_sales, total_discounts, net_sales
    FROM vw_vendor_sales_summary
    WHERE vendor_id = ?`,

  vendorListings: `
    SELECT vlp.vendor_product_id, vlp.vendor_id, vlp.vendor_name, vlp.vendor_status,
           vlp.product_id, vlp.product_name, vlp.brand, p.model_number, vlp.seller_sku,
           vlp.listing_status, vlp.quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold,
           vlp.regular_price, vlp.effective_price, vlp.discount_per_unit,
           vlp.promotion_id, vlp.discount_type, vlp.discount_value,
           vlp.promo_start_date, vlp.promo_end_date,
           vr.avg_seller_rating, vr.seller_rating_count
    FROM vw_vendor_listing_pricing vlp
    JOIN Products p ON p.product_id = vlp.product_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vlp.vendor_product_id
    LEFT JOIN vw_vendor_ratings vr ON vr.vendor_id = vlp.vendor_id
    WHERE vlp.vendor_id = ?
      AND vlp.vendor_status = 'active'
      AND vlp.listing_status = 'active'
    ORDER BY vlp.product_name`,

  vendorReviews: `
    SELECT r.review_id, r.order_item_id, r.product_rating, r.seller_rating,
           r.review_text, r.reviewed_at,
           p.product_id, p.product_name, vo.vendor_id, v.store_name AS vendor_name,
           u.full_name AS user_name
    FROM Reviews r
    JOIN Order_Items oi ON oi.order_item_id = r.order_item_id
    JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Users u ON u.user_id = o.user_id
    WHERE vo.vendor_id = ?
    ORDER BY r.reviewed_at DESC
    LIMIT 200`,
};

// Product reviews need the reviewer name via Orders -> Users.
export const productReviewsQuery = `
  SELECT r.review_id, r.order_item_id, r.product_rating, r.seller_rating,
         r.review_text, r.reviewed_at,
         p.product_id, p.product_name, vo.vendor_id, v.store_name AS vendor_name,
         u.full_name AS user_name
  FROM Reviews r
  JOIN Order_Items oi ON oi.order_item_id = r.order_item_id
  JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
  JOIN Products p ON p.product_id = vp.product_id
  JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
  JOIN Vendors v ON v.vendor_id = vo.vendor_id
  JOIN Orders o ON o.order_id = vo.order_id
  JOIN Users u ON u.user_id = o.user_id
  WHERE p.product_id = ?
  ORDER BY r.reviewed_at DESC
  LIMIT 200`;
