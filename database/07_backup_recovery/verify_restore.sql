/*
    PCKAL restored-database verification
    Run this against the restore target, for example:
    mysql -u root -p pckal_db_restore_test < verify_restore.sql

    Every PASS result must be reviewed as PASS; CHECK or FAIL means the
    restoration is not complete.
*/

SELECT 'Tables' AS object_type,
       COUNT(*) AS actual_count,
       20 AS expected_count,
       CASE WHEN COUNT(*) = 20 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_type = 'BASE TABLE';

SELECT table_name,
       CASE WHEN table_name IN (
           'Roles','Categories','Users','User_Roles','Vendors','Products',
           'CPU_Specifications','GPU_Specifications','Vendor_Products',
           'Inventory','Inventory_Transactions','Promotions','Shopping_Carts',
           'Cart_Items','Orders','Vendor_Orders','Order_Items','Payments',
           'Shipments','Reviews'
       ) THEN 'PASS' ELSE 'CHECK' END AS validation
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

SELECT table_name, expected_rows, actual_rows,
       CASE WHEN expected_rows = actual_rows THEN 'PASS' ELSE 'FAIL' END AS validation
FROM (
    SELECT 'Roles' AS table_name, 3 AS expected_rows, (SELECT COUNT(*) FROM Roles) AS actual_rows
    UNION ALL SELECT 'Categories', 10, (SELECT COUNT(*) FROM Categories)
    UNION ALL SELECT 'Users', 19, (SELECT COUNT(*) FROM Users)
    UNION ALL SELECT 'User_Roles', 20, (SELECT COUNT(*) FROM User_Roles)
    UNION ALL SELECT 'Vendors', 10, (SELECT COUNT(*) FROM Vendors)
    UNION ALL SELECT 'Products', 27, (SELECT COUNT(*) FROM Products)
    UNION ALL SELECT 'CPU_Specifications', 10, (SELECT COUNT(*) FROM CPU_Specifications)
    UNION ALL SELECT 'GPU_Specifications', 10, (SELECT COUNT(*) FROM GPU_Specifications)
    UNION ALL SELECT 'Vendor_Products', 36, (SELECT COUNT(*) FROM Vendor_Products)
    UNION ALL SELECT 'Inventory', 36, (SELECT COUNT(*) FROM Inventory)
    UNION ALL SELECT 'Inventory_Transactions', 65, (SELECT COUNT(*) FROM Inventory_Transactions)
    UNION ALL SELECT 'Promotions', 10, (SELECT COUNT(*) FROM Promotions)
    UNION ALL SELECT 'Shopping_Carts', 10, (SELECT COUNT(*) FROM Shopping_Carts)
    UNION ALL SELECT 'Cart_Items', 19, (SELECT COUNT(*) FROM Cart_Items)
    UNION ALL SELECT 'Orders', 13, (SELECT COUNT(*) FROM Orders)
    UNION ALL SELECT 'Vendor_Orders', 17, (SELECT COUNT(*) FROM Vendor_Orders)
    UNION ALL SELECT 'Order_Items', 25, (SELECT COUNT(*) FROM Order_Items)
    UNION ALL SELECT 'Payments', 13, (SELECT COUNT(*) FROM Payments)
    UNION ALL SELECT 'Shipments', 16, (SELECT COUNT(*) FROM Shipments)
    UNION ALL SELECT 'Reviews', 14, (SELECT COUNT(*) FROM Reviews)
) AS row_count_check
ORDER BY table_name;

SELECT 'Programmable objects' AS object_type,
       SUM(object_count) AS actual_count,
       16 AS expected_count,
       CASE WHEN SUM(object_count) = 16 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM (
    SELECT COUNT(*) AS object_count
    FROM information_schema.views
    WHERE table_schema = DATABASE()
    UNION ALL
    SELECT COUNT(*) FROM information_schema.routines
    WHERE routine_schema = DATABASE()
      AND routine_type IN ('FUNCTION','PROCEDURE')
    UNION ALL
    SELECT COUNT(*) FROM information_schema.triggers
    WHERE trigger_schema = DATABASE()
) AS programmable_object_counts;

SELECT routine_type, routine_name,
       CASE
           WHEN routine_type = 'FUNCTION' AND routine_name IN
                ('fn_calculate_order_total','fn_calculate_promotional_price')
             THEN 'PASS'
           WHEN routine_type = 'PROCEDURE' AND routine_name IN
                ('sp_adjust_inventory','sp_checkout_cart','sp_update_vendor_order_status')
             THEN 'PASS'
           ELSE 'CHECK'
       END AS validation
FROM information_schema.routines
WHERE routine_schema = DATABASE()
  AND routine_type IN ('FUNCTION','PROCEDURE')
ORDER BY routine_type, routine_name;

SELECT table_name AS view_name, 'PASS' AS validation
FROM information_schema.views
WHERE table_schema = DATABASE()
ORDER BY table_name;

SELECT trigger_name, 'PASS' AS validation
FROM information_schema.triggers
WHERE trigger_schema = DATABASE()
ORDER BY trigger_name;

SELECT 'Primary keys' AS check_name,
       COUNT(*) AS actual_count,
       CASE WHEN COUNT(*) >= 20 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM information_schema.table_constraints
WHERE constraint_schema = DATABASE()
  AND constraint_type = 'PRIMARY KEY';

SELECT 'Foreign keys' AS check_name,
       COUNT(*) AS actual_count,
       CASE WHEN COUNT(*) >= 20 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM information_schema.table_constraints
WHERE constraint_schema = DATABASE()
  AND constraint_type = 'FOREIGN KEY';

SELECT 'Unique constraints' AS check_name,
       COUNT(*) AS actual_count,
       CASE WHEN COUNT(*) >= 1 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM information_schema.table_constraints
WHERE constraint_schema = DATABASE()
  AND constraint_type = 'UNIQUE';

SELECT tc.table_name, tc.constraint_name,
       kcu.column_name, kcu.referenced_table_name, kcu.referenced_column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON kcu.constraint_schema = tc.constraint_schema
 AND kcu.table_name = tc.table_name
 AND kcu.constraint_name = tc.constraint_name
WHERE tc.constraint_schema = DATABASE()
  AND tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position;

SELECT 'User_Roles -> Users' AS relationship_check,
       COUNT(*) AS orphan_rows,
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM User_Roles c LEFT JOIN Users p ON p.user_id = c.user_id
WHERE p.user_id IS NULL
UNION ALL
SELECT 'User_Roles -> Roles', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM User_Roles c LEFT JOIN Roles p ON p.role_id = c.role_id
WHERE p.role_id IS NULL
UNION ALL
SELECT 'Products -> Categories', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Products c LEFT JOIN Categories p ON p.category_id = c.category_id
WHERE p.category_id IS NULL
UNION ALL
SELECT 'Vendor_Products -> Vendors', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Vendor_Products c LEFT JOIN Vendors p ON p.vendor_id = c.vendor_id
WHERE p.vendor_id IS NULL
UNION ALL
SELECT 'Vendor_Products -> Products', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Vendor_Products c LEFT JOIN Products p ON p.product_id = c.product_id
WHERE p.product_id IS NULL
UNION ALL
SELECT 'Orders -> Users', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Orders c LEFT JOIN Users p ON p.user_id = c.user_id
WHERE p.user_id IS NULL
UNION ALL
SELECT 'Order_Items -> Vendor_Orders', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Order_Items c LEFT JOIN Vendor_Orders p ON p.vendor_order_id = c.vendor_order_id
WHERE p.vendor_order_id IS NULL
UNION ALL
SELECT 'Reviews -> Order_Items', COUNT(*),
       CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM Reviews c LEFT JOIN Order_Items p ON p.order_item_id = c.order_item_id
WHERE p.order_item_id IS NULL;

SELECT 'Catalog sample' AS check_name,
       COUNT(*) AS actual_count,
       CASE WHEN COUNT(*) > 0 THEN 'PASS' ELSE 'FAIL' END AS validation
FROM Products
UNION ALL
SELECT 'Vendor sample', COUNT(*),
       CASE WHEN COUNT(*) > 0 THEN 'PASS' ELSE 'FAIL' END
FROM Vendors
UNION ALL
SELECT 'Order sample', COUNT(*),
       CASE WHEN COUNT(*) > 0 THEN 'PASS' ELSE 'FAIL' END
FROM Orders
UNION ALL
SELECT 'Review sample', COUNT(*),
       CASE WHEN COUNT(*) > 0 THEN 'PASS' ELSE 'FAIL' END
FROM Reviews;
