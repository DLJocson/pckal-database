/*
    File: backend/src/queries/reports.queries.ts
    Target Object(s): database/03_queries/c_reports/* report SQL, vw_monthly_sales, vw_best_selling_products, vw_vendor_sales_summary, vw_low_stock_inventory, vw_product_ratings, vw_vendor_ratings
    Description: Parameterized report queries backing /api/admin/reports/:name. Ports the analytical datasets with consistent completed-suborder + succeeded-payment filtering, returning tabular rows for JSON and CSV serializers.
    Prerequisites: database/03_queries/c_reports/*.sql; database/04_programmability/views/*; backend/src/config/database.config.ts admin/readonly pools
*/

export const reportQueries: Record<string, string> = {
  'best-selling-products': `
    SELECT product_name, brand, category_name, total_units_sold,
           completed_orders_count, net_revenue
    FROM vw_best_selling_products
    ORDER BY total_units_sold DESC, net_revenue DESC`,

  'monthly-sales': `
    SELECT sales_year, sales_month, year_month_label, completed_orders_count,
           total_units_sold, gross_sales, total_discounts, net_sales
    FROM vw_monthly_sales
    ORDER BY sales_year DESC, sales_month DESC`,

  'vendor-sales-summary': `
    SELECT vendor_id, vendor_name, vendor_status, completed_suborders_count,
           total_units_sold, gross_sales, total_discounts, net_sales
    FROM vw_vendor_sales_summary
    ORDER BY net_sales DESC`,

  'low-stock-inventory': `
    SELECT vendor_name, product_name, brand, category_name, seller_sku,
           listing_status, quantity_on_hand, low_stock_threshold,
           units_below_threshold, stock_alert_status
    FROM vw_low_stock_inventory
    ORDER BY stock_alert_status DESC, quantity_on_hand ASC, vendor_name`,

  'product-ratings': `
    SELECT product_name, brand, category_name, review_count, avg_product_rating
    FROM vw_product_ratings
    ORDER BY avg_product_rating DESC, review_count DESC`,

  'vendor-ratings': `
    SELECT vendor_name, vendor_status, seller_rating_count, avg_seller_rating
    FROM vw_vendor_ratings
    ORDER BY avg_seller_rating DESC, seller_rating_count DESC, vendor_name ASC`,

  'multi-vendor-orders': `
    SELECT o.order_id, o.user_id, u.full_name AS customer_name, o.order_status,
           o.order_date, o.completion_date, COUNT(DISTINCT vo.vendor_id) AS vendor_count,
           GROUP_CONCAT(DISTINCT v.store_name ORDER BY v.store_name SEPARATOR ', ') AS vendors,
           pay.payment_status, pay.amount_paid
    FROM Orders o
    JOIN Users u ON u.user_id = o.user_id
    JOIN Vendor_Orders vo ON vo.order_id = o.order_id
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    GROUP BY o.order_id, o.user_id, u.full_name, o.order_status, o.order_date,
             o.completion_date, pay.payment_status, pay.amount_paid
    HAVING vendor_count > 1
    ORDER BY o.order_date DESC`,

  'never-ordered-customers': `
    SELECT u.user_id, u.username, u.full_name, u.email, u.account_status,
           u.created_at
    FROM Users u
    WHERE EXISTS (
        SELECT 1
        FROM User_Roles ur
        JOIN Roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.role_name = 'customer'
    )
      AND NOT EXISTS (
        SELECT 1 FROM Orders o WHERE o.user_id = u.user_id
    )
    ORDER BY u.full_name`,

  'unreviewed-completed-items': `
    SELECT o.order_id, o.completion_date, v.store_name AS vendor_name,
           p.product_name, oi.quantity,
           oi.unit_price_before_discount - oi.discount_applied_per_unit AS unit_net_price
    FROM Order_Items oi
    JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Payments pay ON pay.order_id = o.order_id AND pay.payment_status = 'succeeded'
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    WHERE vo.vendor_order_status = 'completed'
      AND o.order_status = 'completed'
      AND o.completion_date IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM Reviews r WHERE r.order_item_id = oi.order_item_id)
    ORDER BY o.completion_date DESC`,

  'discount-impact': `
    SELECT o.order_id, o.completion_date, p.product_name, v.store_name AS vendor_name,
           oi.quantity, oi.unit_price_before_discount, oi.discount_applied_per_unit,
           ROUND(100 * oi.discount_applied_per_unit / NULLIF(oi.unit_price_before_discount, 0), 1) AS discount_percent
    FROM Order_Items oi
    JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
    JOIN Orders o ON o.order_id = vo.order_id
    JOIN Payments pay ON pay.order_id = o.order_id AND pay.payment_status = 'succeeded'
    JOIN Vendor_Products vp ON vp.vendor_product_id = oi.vendor_product_id
    JOIN Products p ON p.product_id = vp.product_id
    JOIN Vendors v ON v.vendor_id = vo.vendor_id
    WHERE oi.discount_applied_per_unit > 0
      AND o.order_status = 'completed'
      AND o.completion_date IS NOT NULL
      AND vo.vendor_order_status = 'completed'
    ORDER BY o.order_id`,

  'top-customers': `
    SELECT u.user_id, u.full_name, u.username, u.email,
           COUNT(DISTINCT o.order_id) AS completed_orders,
           SUM((oi.unit_price_before_discount - oi.discount_applied_per_unit) * oi.quantity) AS total_spent
    FROM Users u
    JOIN Orders o ON o.user_id = u.user_id
    JOIN Payments pay ON pay.order_id = o.order_id AND pay.payment_status = 'succeeded'
    JOIN Vendor_Orders vo ON vo.order_id = o.order_id AND vo.vendor_order_status = 'completed'
    JOIN Order_Items oi ON oi.vendor_order_id = vo.vendor_order_id
    WHERE o.order_status = 'completed' AND o.completion_date IS NOT NULL
    GROUP BY u.user_id, u.full_name, u.username, u.email
    ORDER BY total_spent DESC
    LIMIT 50`,
};
