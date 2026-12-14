/*
    File: database/02_sample_data/parts/06_promotions_and_carts.sql
    Tables: Promotions, Shopping_Carts, Cart_Items
    Description: 42 promotions (10 baseline + 32 dynamic relative-date
                 active/upcoming/expired promotions), 26 carts, and 45 cart
                 items. Idempotent via NOT EXISTS guards so promotion triggers
                 never reject re-runs.
    Prerequisite: 05_vendor_listings_and_inventory.sql loaded.
*/

USE pckal_db;

INSERT INTO Promotions (promotion_id, vendor_product_id, discount_type, discount_value, start_date, end_date, created_at)
SELECT promotion_id, vendor_product_id, discount_type, discount_value, start_date, end_date, created_at
FROM (
  SELECT '1' AS promotion_id, '12' AS vendor_product_id, 'percentage' AS discount_type, '10' AS discount_value, '2026-09-01' AS start_date, '2026-09-30' AS end_date, '2026-08-25 09:00:00' AS created_at
  UNION ALL
  SELECT '2', '5', 'fixed_amount', '2000', '2026-09-15', '2026-10-15', '2026-09-10 09:00:00'
  UNION ALL
  SELECT '3', '16', 'percentage', '5', '2026-11-15', '2026-11-30', '2026-11-10 09:00:00'
  UNION ALL
  SELECT '4', '1', 'percentage', '10', '2026-10-01', '2026-10-31', '2026-09-25 09:00:00'
  UNION ALL
  SELECT '5', '21', 'percentage', '15', '2026-12-01', '2026-12-15', '2026-11-15 09:00:00'
  UNION ALL
  SELECT '6', '12', 'percentage', '8', '2026-11-01', '2026-11-30', '2026-10-25 09:00:00'
  UNION ALL
  SELECT '7', '14', 'fixed_amount', '500', '2026-10-05', '2026-10-12', '2026-10-01 09:00:00'
  UNION ALL
  SELECT '8', '9', 'fixed_amount', '1000', '2026-11-18', '2026-11-25', '2026-11-15 09:00:00'
  UNION ALL
  SELECT '9', '13', 'fixed_amount', '1500', '2026-11-10', '2026-12-10', '2026-11-05 09:00:00'
  UNION ALL
  SELECT '10', '24', 'percentage', '10', '2026-12-20', '2027-01-15', '2026-11-16 09:00:00'
  UNION ALL
  SELECT '11', '37', 'percentage', '8', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), '2026-12-01 09:00:00'
  UNION ALL
  SELECT '12', '39', 'fixed_amount', '1500', DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 15 DAY), '2026-12-02 09:00:00'
  UNION ALL
  SELECT '13', '42', 'percentage', '5', DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 14 DAY), '2026-12-01 09:00:00'
  UNION ALL
  SELECT '14', '45', 'fixed_amount', '500', DATE_SUB(CURDATE(), INTERVAL 4 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), '2026-12-03 09:00:00'
  UNION ALL
  SELECT '15', '48', 'percentage', '6', DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 18 DAY), '2026-12-04 09:00:00'
  UNION ALL
  SELECT '16', '50', 'fixed_amount', '1200', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 10 DAY), '2026-12-01 09:00:00'
  UNION ALL
  SELECT '17', '54', 'percentage', '10', DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 21 DAY), '2026-12-05 09:00:00'
  UNION ALL
  SELECT '18', '58', 'fixed_amount', '800', DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_ADD(CURDATE(), INTERVAL 12 DAY), '2026-12-02 09:00:00'
  UNION ALL
  SELECT '19', '61', 'percentage', '10', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), '2026-12-03 09:00:00'
  UNION ALL
  SELECT '20', '64', 'fixed_amount', '700', DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 16 DAY), '2026-12-02 09:00:00'
  UNION ALL
  SELECT '21', '66', 'percentage', '7', DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 17 DAY), '2026-12-04 09:00:00'
  UNION ALL
  SELECT '22', '70', 'fixed_amount', '600', DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 19 DAY), '2026-12-05 09:00:00'
  UNION ALL
  SELECT '23', '72', 'percentage', '12', DATE_SUB(CURDATE(), INTERVAL 4 DAY), DATE_ADD(CURDATE(), INTERVAL 22 DAY), '2026-12-03 09:00:00'
  UNION ALL
  SELECT '24', '75', 'fixed_amount', '500', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 15 DAY), '2026-12-04 09:00:00'
  UNION ALL
  SELECT '25', '38', 'percentage', '6', DATE_ADD(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 35 DAY), '2026-12-06 09:00:00'
  UNION ALL
  SELECT '26', '41', 'fixed_amount', '1000', DATE_ADD(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 28 DAY), '2026-12-06 09:00:00'
  UNION ALL
  SELECT '27', '46', 'percentage', '8', DATE_ADD(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), '2026-12-06 09:00:00'
  UNION ALL
  SELECT '28', '52', 'fixed_amount', '1500', DATE_ADD(CURDATE(), INTERVAL 12 DAY), DATE_ADD(CURDATE(), INTERVAL 40 DAY), '2026-12-07 09:00:00'
  UNION ALL
  SELECT '29', '55', 'percentage', '5', DATE_ADD(CURDATE(), INTERVAL 14 DAY), DATE_ADD(CURDATE(), INTERVAL 45 DAY), '2026-12-07 09:00:00'
  UNION ALL
  SELECT '30', '60', 'fixed_amount', '600', DATE_ADD(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), '2026-12-07 09:00:00'
  UNION ALL
  SELECT '31', '63', 'percentage', '10', DATE_ADD(CURDATE(), INTERVAL 6 DAY), DATE_ADD(CURDATE(), INTERVAL 26 DAY), '2026-12-08 09:00:00'
  UNION ALL
  SELECT '32', '68', 'fixed_amount', '400', DATE_ADD(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), '2026-12-08 09:00:00'
  UNION ALL
  SELECT '33', '74', 'percentage', '9', DATE_ADD(CURDATE(), INTERVAL 11 DAY), DATE_ADD(CURDATE(), INTERVAL 32 DAY), '2026-12-08 09:00:00'
  UNION ALL
  SELECT '34', '37', 'percentage', '5', DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_SUB(CURDATE(), INTERVAL 35 DAY), '2026-09-20 09:00:00'
  UNION ALL
  SELECT '35', '43', 'fixed_amount', '1000', DATE_SUB(CURDATE(), INTERVAL 50 DAY), DATE_SUB(CURDATE(), INTERVAL 25 DAY), '2026-10-01 09:00:00'
  UNION ALL
  SELECT '36', '44', 'percentage', '7', DATE_SUB(CURDATE(), INTERVAL 45 DAY), DATE_SUB(CURDATE(), INTERVAL 20 DAY), '2026-10-05 09:00:00'
  UNION ALL
  SELECT '37', '49', 'fixed_amount', '2000', DATE_SUB(CURDATE(), INTERVAL 70 DAY), DATE_SUB(CURDATE(), INTERVAL 40 DAY), '2026-09-15 09:00:00'
  UNION ALL
  SELECT '38', '53', 'percentage', '6', DATE_SUB(CURDATE(), INTERVAL 55 DAY), DATE_SUB(CURDATE(), INTERVAL 30 DAY), '2026-09-25 09:00:00'
  UNION ALL
  SELECT '39', '59', 'fixed_amount', '750', DATE_SUB(CURDATE(), INTERVAL 40 DAY), DATE_SUB(CURDATE(), INTERVAL 15 DAY), '2026-10-10 09:00:00'
  UNION ALL
  SELECT '40', '62', 'percentage', '8', DATE_SUB(CURDATE(), INTERVAL 65 DAY), DATE_SUB(CURDATE(), INTERVAL 45 DAY), '2026-09-10 09:00:00'
  UNION ALL
  SELECT '41', '69', 'fixed_amount', '350', DATE_SUB(CURDATE(), INTERVAL 35 DAY), DATE_SUB(CURDATE(), INTERVAL 12 DAY), '2026-10-15 09:00:00'
  UNION ALL
  SELECT '42', '76', 'percentage', '10', DATE_SUB(CURDATE(), INTERVAL 50 DAY), DATE_SUB(CURDATE(), INTERVAL 20 DAY), '2026-10-01 09:00:00'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Promotions existing WHERE existing.promotion_id = src.promotion_id
);

INSERT INTO Shopping_Carts (cart_id, user_id, cart_status, created_at)
SELECT cart_id, user_id, cart_status, created_at
FROM (
  SELECT '1' AS cart_id, '5' AS user_id, 'active' AS cart_status, '2026-11-18 20:00:00' AS created_at
  UNION ALL
  SELECT '2', '6', 'active', '2026-11-19 21:10:00'
  UNION ALL
  SELECT '3', '7', 'abandoned', '2026-10-22 19:30:00'
  UNION ALL
  SELECT '4', '8', 'checked_out', '2026-11-19 08:30:00'
  UNION ALL
  SELECT '5', '9', 'checked_out', '2026-11-20 12:00:00'
  UNION ALL
  SELECT '6', '10', 'active', '2026-11-20 22:45:00'
  UNION ALL
  SELECT '7', '5', 'abandoned', '2026-09-03 11:00:00'
  UNION ALL
  SELECT '8', '6', 'abandoned', '2026-09-05 16:00:00'
  UNION ALL
  SELECT '9', '7', 'abandoned', '2026-09-07 14:30:00'
  UNION ALL
  SELECT '10', '10', 'abandoned', '2026-09-08 18:45:00'
  UNION ALL
  SELECT '11', '25', 'active', '2026-12-01 10:00:00'
  UNION ALL
  SELECT '12', '26', 'active', '2026-12-02 11:00:00'
  UNION ALL
  SELECT '13', '27', 'active', '2026-12-03 12:00:00'
  UNION ALL
  SELECT '14', '28', 'active', '2026-12-04 13:00:00'
  UNION ALL
  SELECT '15', '29', 'active', '2026-12-05 14:00:00'
  UNION ALL
  SELECT '16', '30', 'active', '2026-12-06 15:00:00'
  UNION ALL
  SELECT '17', '31', 'active', '2026-12-07 16:00:00'
  UNION ALL
  SELECT '18', '32', 'active', '2026-12-08 17:00:00'
  UNION ALL
  SELECT '19', '33', 'active', '2026-12-09 18:00:00'
  UNION ALL
  SELECT '20', '34', 'active', '2026-12-10 19:00:00'
  UNION ALL
  SELECT '21', '35', 'active', '2026-12-11 20:00:00'
  UNION ALL
  SELECT '22', '36', 'active', '2026-12-12 21:00:00'
  UNION ALL
  SELECT '23', '37', 'checked_out', '2026-11-22 10:00:00'
  UNION ALL
  SELECT '24', '38', 'checked_out', '2026-11-24 11:00:00'
  UNION ALL
  SELECT '25', '39', 'abandoned', '2026-11-10 09:00:00'
  UNION ALL
  SELECT '26', '40', 'abandoned', '2026-11-12 10:00:00'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Shopping_Carts existing WHERE existing.cart_id = src.cart_id
);

INSERT INTO Cart_Items (cart_item_id, cart_id, vendor_product_id, quantity, added_at)
SELECT cart_item_id, cart_id, vendor_product_id, quantity, added_at
FROM (
  SELECT '1' AS cart_item_id, '1' AS cart_id, '9' AS vendor_product_id, '1' AS quantity, '2026-11-18 20:05:00' AS added_at
  UNION ALL
  SELECT '2', '1', '15', '1', '2026-11-18 20:07:00'
  UNION ALL
  SELECT '3', '2', '12', '1', '2026-11-19 21:15:00'
  UNION ALL
  SELECT '4', '2', '11', '1', '2026-11-19 21:16:00'
  UNION ALL
  SELECT '5', '3', '18', '1', '2026-10-22 19:35:00'
  UNION ALL
  SELECT '6', '3', '21', '1', '2026-10-22 19:36:00'
  UNION ALL
  SELECT '7', '4', '9', '1', '2026-11-19 08:35:00'
  UNION ALL
  SELECT '8', '4', '16', '1', '2026-11-19 08:36:00'
  UNION ALL
  SELECT '9', '5', '13', '1', '2026-11-20 12:05:00'
  UNION ALL
  SELECT '10', '6', '19', '1', '2026-11-20 22:50:00'
  UNION ALL
  SELECT '11', '6', '20', '1', '2026-11-20 22:52:00'
  UNION ALL
  SELECT '12', '7', '11', '1', '2026-09-03 11:05:00'
  UNION ALL
  SELECT '13', '7', '13', '1', '2026-09-03 11:07:00'
  UNION ALL
  SELECT '14', '8', '8', '1', '2026-09-05 16:05:00'
  UNION ALL
  SELECT '15', '8', '15', '1', '2026-09-05 16:07:00'
  UNION ALL
  SELECT '16', '9', '6', '1', '2026-09-07 14:35:00'
  UNION ALL
  SELECT '17', '9', '14', '1', '2026-09-07 14:37:00'
  UNION ALL
  SELECT '18', '10', '16', '1', '2026-09-08 18:50:00'
  UNION ALL
  SELECT '19', '10', '22', '1', '2026-09-08 18:52:00'
  UNION ALL
  SELECT '20', '11', '37', '1', '2026-12-01 10:05:00'
  UNION ALL
  SELECT '21', '11', '58', '1', '2026-12-01 10:07:00'
  UNION ALL
  SELECT '22', '12', '42', '2', '2026-12-02 11:05:00'
  UNION ALL
  SELECT '23', '12', '61', '1', '2026-12-02 11:08:00'
  UNION ALL
  SELECT '24', '13', '48', '1', '2026-12-03 12:05:00'
  UNION ALL
  SELECT '25', '13', '66', '1', '2026-12-03 12:10:00'
  UNION ALL
  SELECT '26', '14', '44', '1', '2026-12-04 13:05:00'
  UNION ALL
  SELECT '27', '14', '70', '1', '2026-12-04 13:10:00'
  UNION ALL
  SELECT '28', '15', '50', '1', '2026-12-05 14:05:00'
  UNION ALL
  SELECT '29', '15', '64', '1', '2026-12-05 14:10:00'
  UNION ALL
  SELECT '30', '16', '41', '1', '2026-12-06 15:05:00'
  UNION ALL
  SELECT '31', '16', '60', '1', '2026-12-06 15:10:00'
  UNION ALL
  SELECT '32', '17', '52', '1', '2026-12-07 16:05:00'
  UNION ALL
  SELECT '33', '17', '68', '1', '2026-12-07 16:10:00'
  UNION ALL
  SELECT '34', '18', '45', '1', '2026-12-08 17:05:00'
  UNION ALL
  SELECT '35', '18', '72', '1', '2026-12-08 17:10:00'
  UNION ALL
  SELECT '36', '19', '39', '1', '2026-12-09 18:05:00'
  UNION ALL
  SELECT '37', '20', '54', '1', '2026-12-10 19:05:00'
  UNION ALL
  SELECT '38', '21', '74', '1', '2026-12-11 20:05:00'
  UNION ALL
  SELECT '39', '21', '75', '1', '2026-12-11 20:10:00'
  UNION ALL
  SELECT '40', '22', '63', '2', '2026-12-12 21:05:00'
  UNION ALL
  SELECT '41', '23', '37', '1', '2026-11-22 10:05:00'
  UNION ALL
  SELECT '42', '24', '48', '1', '2026-11-24 11:05:00'
  UNION ALL
  SELECT '43', '24', '61', '1', '2026-11-24 11:10:00'
  UNION ALL
  SELECT '44', '25', '46', '1', '2026-11-10 09:05:00'
  UNION ALL
  SELECT '45', '26', '76', '1', '2026-11-12 10:05:00'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Cart_Items existing WHERE existing.cart_item_id = src.cart_item_id
);

SELECT (SELECT COUNT(*) FROM Promotions)     AS promotions,
       (SELECT COUNT(*) FROM Shopping_Carts) AS carts,
       (SELECT COUNT(*) FROM Cart_Items)     AS cart_items;
