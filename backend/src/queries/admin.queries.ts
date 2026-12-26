/*
    File: backend/src/queries/admin.queries.ts
    Target Object(s): Users, User_Roles, Roles, Vendors, Categories, Products, CPU_Specifications, GPU_Specifications, Vendor_Products, Inventory, Shipments
    Description: Parameterized queries for admin CRUD and oversight: user/role listings, vendor directory, category tree, product+spec reads, cross-vendor listing table, and delete-guard reference checks.
    Prerequisites: backend/src/config/database.config.ts admin pool; database/01_schema tables
*/

export const adminQueries = {
  listUsers: `
    SELECT u.user_id, u.username, u.email, u.full_name, u.phone_number,
           u.default_shipping_address, u.account_status, u.created_at,
           GROUP_CONCAT(DISTINCT r.role_name ORDER BY r.role_name SEPARATOR ',') AS roles,
           v.vendor_id
    FROM Users u
    LEFT JOIN User_Roles ur ON ur.user_id = u.user_id
    LEFT JOIN Roles r ON r.role_id = ur.role_id
    LEFT JOIN Vendors v ON v.user_id = u.user_id
    GROUP BY u.user_id
    ORDER BY u.user_id`,

  userById: `
    SELECT u.user_id, u.username, u.email, u.password_hash, u.full_name,
           u.phone_number, u.default_shipping_address, u.account_status, u.created_at,
           GROUP_CONCAT(DISTINCT r.role_name ORDER BY r.role_name SEPARATOR ',') AS roles,
           v.vendor_id
    FROM Users u
    LEFT JOIN User_Roles ur ON ur.user_id = u.user_id
    LEFT JOIN Roles r ON r.role_id = ur.role_id
    LEFT JOIN Vendors v ON v.user_id = u.user_id
    WHERE u.user_id = ?
    GROUP BY u.user_id`,

  userByUsernameOrEmail: `
    SELECT u.user_id, u.username, u.email, u.password_hash, u.full_name,
           u.phone_number, u.default_shipping_address, u.account_status, u.created_at,
           GROUP_CONCAT(DISTINCT r.role_name ORDER BY r.role_name SEPARATOR ',') AS roles,
           v.vendor_id
    FROM Users u
    LEFT JOIN User_Roles ur ON ur.user_id = u.user_id
    LEFT JOIN Roles r ON r.role_id = ur.role_id
    LEFT JOIN Vendors v ON v.user_id = u.user_id
    WHERE u.username = ? OR u.email = ?
    GROUP BY u.user_id
    LIMIT 1`,

  insertUser: `
    INSERT INTO Users (username, email, password_hash, full_name, phone_number,
                       default_shipping_address, account_status)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,

  updateUser: `
    UPDATE Users
    SET email = COALESCE(?, email),
        full_name = COALESCE(?, full_name),
        phone_number = COALESCE(?, phone_number),
        default_shipping_address = COALESCE(?, default_shipping_address),
        account_status = COALESCE(?, account_status),
        password_hash = COALESCE(?, password_hash)
    WHERE user_id = ?`,

  deleteUser: `DELETE FROM Users WHERE user_id = ?`,

  userRoles: `
    SELECT r.role_name
    FROM User_Roles ur
    JOIN Roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = ?`,

  roleIdByName: `SELECT role_id, role_name FROM Roles WHERE role_name = ?`,

  clearUserRoles: `DELETE FROM User_Roles WHERE user_id = ?`,

  addUserRole: `
    INSERT IGNORE INTO User_Roles (user_id, role_id)
    VALUES (?, ?)`,

  listVendors: `
    SELECT v.vendor_id, v.user_id, v.store_name, v.store_description,
           v.business_address, v.contact_number, v.account_status, v.created_at,
           u.username AS owner_username, u.email AS owner_email,
           (SELECT COUNT(*) FROM Vendor_Products vp WHERE vp.vendor_id = v.vendor_id) AS listing_count,
           vr.avg_seller_rating, vr.seller_rating_count
    FROM Vendors v
    JOIN Users u ON u.user_id = v.user_id
    LEFT JOIN vw_vendor_ratings vr ON vr.vendor_id = v.vendor_id
    ORDER BY v.vendor_id`,

  vendorById: `
    SELECT v.vendor_id, v.user_id, v.store_name, v.store_description,
           v.business_address, v.contact_number, v.account_status, v.created_at,
           u.username AS owner_username, u.email AS owner_email,
           (SELECT COUNT(*) FROM Vendor_Products vp WHERE vp.vendor_id = v.vendor_id) AS listing_count,
           vr.avg_seller_rating, vr.seller_rating_count
    FROM Vendors v
    JOIN Users u ON u.user_id = v.user_id
    LEFT JOIN vw_vendor_ratings vr ON vr.vendor_id = v.vendor_id
    WHERE v.vendor_id = ?`,

  insertVendor: `
    INSERT INTO Vendors (user_id, store_name, store_description, business_address,
                         contact_number, account_status)
    VALUES (?, ?, ?, ?, ?, ?)`,

  updateVendor: `
    UPDATE Vendors
    SET store_name = COALESCE(?, store_name),
        store_description = COALESCE(?, store_description),
        business_address = COALESCE(?, business_address),
        contact_number = COALESCE(?, contact_number),
        account_status = COALESCE(?, account_status)
    WHERE vendor_id = ?`,

  deleteVendor: `DELETE FROM Vendors WHERE vendor_id = ?`,

  listCategories: `
    SELECT c.category_id, c.category_name, c.parent_category_id,
           pc.category_name AS parent_category_name, c.description,
           (SELECT COUNT(*) FROM Products p WHERE p.category_id = c.category_id) AS product_count
    FROM Categories c
    LEFT JOIN Categories pc ON pc.category_id = c.parent_category_id
    ORDER BY c.category_name`,

  categoryById: `
    SELECT category_id, category_name, parent_category_id, description
    FROM Categories WHERE category_id = ?`,

  insertCategory: `
    INSERT INTO Categories (category_name, parent_category_id, description)
    VALUES (?, ?, ?)`,

  updateCategory: `
    UPDATE Categories
    SET category_name = COALESCE(?, category_name),
        parent_category_id = COALESCE(?, parent_category_id),
        description = COALESCE(?, description)
    WHERE category_id = ?`,

  deleteCategory: `DELETE FROM Categories WHERE category_id = ?`,

  // Cycle check: would setting parent_category_id = ? on category ? create a loop?
  categoryDescendants: `
    WITH RECURSIVE descendants AS (
        SELECT category_id FROM Categories WHERE category_id = ?
        UNION ALL
        SELECT c.category_id FROM Categories c
        JOIN descendants d ON c.parent_category_id = d.category_id
    )
    SELECT category_id FROM descendants`,

  listProducts: `
    SELECT p.product_id, p.product_name, p.brand, p.model_number, p.variant,
           p.description, p.category_id, c.category_name, p.created_at,
           cpu.socket_type, cpu.core_count, cpu.thread_count, cpu.base_clock_ghz,
           cpu.boost_clock_ghz, cpu.tdp_watts AS cpu_tdp_watts,
           gpu.chipset AS gpu_chipset, gpu.vram_capacity_gb, gpu.memory_type AS gpu_memory_type,
           gpu.interface AS gpu_interface, gpu.tdp_watts AS gpu_tdp_watts,
           (SELECT COUNT(*) FROM Vendor_Products vp WHERE vp.product_id = p.product_id) AS listing_count
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    ORDER BY p.product_id`,

  productById: `
    SELECT p.product_id, p.product_name, p.brand, p.model_number, p.variant,
           p.description, p.category_id, c.category_name, p.created_at,
           cpu.socket_type, cpu.core_count, cpu.thread_count, cpu.base_clock_ghz,
           cpu.boost_clock_ghz, cpu.tdp_watts AS cpu_tdp_watts,
           gpu.chipset AS gpu_chipset, gpu.vram_capacity_gb, gpu.memory_type AS gpu_memory_type,
           gpu.interface AS gpu_interface, gpu.tdp_watts AS gpu_tdp_watts,
           (SELECT COUNT(*) FROM Vendor_Products vp WHERE vp.product_id = p.product_id) AS listing_count
    FROM Products p
    JOIN Categories c ON c.category_id = p.category_id
    LEFT JOIN CPU_Specifications cpu ON cpu.product_id = p.product_id
    LEFT JOIN GPU_Specifications gpu ON gpu.product_id = p.product_id
    WHERE p.product_id = ?`,

  insertProduct: `
    INSERT INTO Products (category_id, product_name, brand, model_number, variant, description)
    VALUES (?, ?, ?, ?, ?, ?)`,

  updateProduct: `
    UPDATE Products
    SET category_id = COALESCE(?, category_id),
        product_name = COALESCE(?, product_name),
        brand = COALESCE(?, brand),
        model_number = COALESCE(?, model_number),
        variant = COALESCE(?, variant),
        description = COALESCE(?, description)
    WHERE product_id = ?`,

  deleteProduct: `DELETE FROM Products WHERE product_id = ?`,

  upsertCpuSpec: `
    INSERT INTO CPU_Specifications (product_id, socket_type, core_count, thread_count,
                                    base_clock_ghz, boost_clock_ghz, tdp_watts)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      socket_type = VALUES(socket_type), core_count = VALUES(core_count),
      thread_count = VALUES(thread_count), base_clock_ghz = VALUES(base_clock_ghz),
      boost_clock_ghz = VALUES(boost_clock_ghz), tdp_watts = VALUES(tdp_watts)`,

  upsertGpuSpec: `
    INSERT INTO GPU_Specifications (product_id, chipset, vram_capacity_gb, memory_type,
                                    interface, tdp_watts)
    VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      chipset = VALUES(chipset), vram_capacity_gb = VALUES(vram_capacity_gb),
      memory_type = VALUES(memory_type), interface = VALUES(interface),
      tdp_watts = VALUES(tdp_watts)`,

  deleteCpuSpec: `DELETE FROM CPU_Specifications WHERE product_id = ?`,
  deleteGpuSpec: `DELETE FROM GPU_Specifications WHERE product_id = ?`,

  listListings: `
    SELECT vp.vendor_product_id, vp.vendor_id, v.store_name AS vendor_name,
           vp.product_id, p.product_name, p.brand, vp.seller_sku, vp.price,
           vlp.effective_price, vlp.discount_per_unit, vlp.promotion_id,
           vp.listing_status, COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold
    FROM Vendor_Products vp
    JOIN Vendors v ON v.vendor_id = vp.vendor_id
    JOIN Products p ON p.product_id = vp.product_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
    LEFT JOIN vw_vendor_listing_pricing vlp ON vlp.vendor_product_id = vp.vendor_product_id
    ORDER BY vp.vendor_product_id`,

  listingById: `
    SELECT vp.vendor_product_id, vp.vendor_id, v.store_name AS vendor_name,
           vp.product_id, p.product_name, p.brand, vp.seller_sku, vp.price,
           vlp.effective_price, vlp.discount_per_unit, vlp.promotion_id,
           vp.listing_status, COALESCE(inv.quantity_on_hand, 0) AS quantity_on_hand,
           COALESCE(inv.low_stock_threshold, 5) AS low_stock_threshold
    FROM Vendor_Products vp
    JOIN Vendors v ON v.vendor_id = vp.vendor_id
    JOIN Products p ON p.product_id = vp.product_id
    LEFT JOIN Inventory inv ON inv.vendor_product_id = vp.vendor_product_id
    LEFT JOIN vw_vendor_listing_pricing vlp ON vlp.vendor_product_id = vp.vendor_product_id
    WHERE vp.vendor_product_id = ?`,

  updateAdminListing: `
    UPDATE Vendor_Products
    SET seller_sku = COALESCE(?, seller_sku),
        price = COALESCE(?, price),
        listing_status = COALESCE(?, listing_status)
    WHERE vendor_product_id = ?`,

  deleteAdminListing: `DELETE FROM Vendor_Products WHERE vendor_product_id = ?`,

  // ---------- Platform orders (admin oversight) ----------

  listAdminOrders: `
    SELECT o.order_id, o.order_status, o.order_date, o.completion_date,
           u.username AS customer_username, u.full_name AS customer_name,
           pay.payment_method, pay.payment_status, pay.transaction_reference,
           pay.amount_paid, pay.paid_at,
           (SELECT COUNT(*) FROM Order_Items oi
              JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
             WHERE vo.order_id = o.order_id) AS item_count,
           (SELECT COUNT(DISTINCT vo.vendor_id) FROM Vendor_Orders vo
             WHERE vo.order_id = o.order_id) AS vendor_count,
           (SELECT GROUP_CONCAT(DISTINCT v.store_name ORDER BY v.store_name SEPARATOR ', ')
              FROM Vendor_Orders vo
              JOIN Vendors v ON v.vendor_id = vo.vendor_id
             WHERE vo.order_id = o.order_id) AS vendors
    FROM Orders o
    JOIN Users u ON u.user_id = o.user_id
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    ORDER BY o.order_date DESC, o.order_id DESC`,

  adminOrderById: `
    SELECT o.order_id, o.order_status, o.shipping_address, o.order_date, o.completion_date,
           u.username AS customer_username, u.full_name AS customer_name,
           pay.payment_method, pay.payment_status, pay.transaction_reference,
           pay.amount_paid, pay.paid_at
    FROM Orders o
    JOIN Users u ON u.user_id = o.user_id
    LEFT JOIN Payments pay ON pay.order_id = o.order_id
    WHERE o.order_id = ?`,
};
