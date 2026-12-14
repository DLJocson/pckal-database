/*
    File: database/02_sample_data/parts/07_orders_and_transactions.sql
    Tables: Orders, Vendor_Orders, Order_Items, Payments, Shipments,
            Reviews, Inventory_Transactions
    Description: 45 orders (13 baseline + 32 expanded), 69 vendor suborders,
                 92 order items, 45 payments, 68 shipments, 48 reviews, and
                 191 total inventory transactions.
                 Idempotent via NOT EXISTS guards; reconciles Inventory at end.
    Prerequisite: 01_roles.sql through 06_promotions_and_carts.sql loaded.
*/

USE pckal_db;

INSERT INTO Orders (order_id, user_id, shipping_address, order_date, completion_date, order_status)
SELECT order_id, user_id, shipping_address, order_date, completion_date, order_status
FROM (
  SELECT '1' AS order_id, '5' AS user_id, 'Unit 5B, 21 Maginhawa St, Quezon City' AS shipping_address, '2026-08-05 10:15:00' AS order_date, '2026-08-09 16:00:00' AS completion_date, 'completed' AS order_status
  UNION ALL
  SELECT '2', '6', '88 Osmena Blvd, Cebu City', '2026-08-18 14:30:00', '2026-08-24 14:00:00', 'completed'
  UNION ALL
  SELECT '3', '7', '17 Lanang Rd, Davao City', '2026-09-10 09:20:00', '2026-09-16 12:00:00', 'completed'
  UNION ALL
  SELECT '4', '8', '3F Ortigas Ave, Pasig City', '2026-09-20 19:45:00', '2026-09-27 11:00:00', 'completed'
  UNION ALL
  SELECT '5', '9', '5 Session Rd, Baguio City', '2026-10-03 13:10:00', '2026-10-10 15:00:00', 'completed'
  UNION ALL
  SELECT '6', '5', 'Unit 5B, 21 Maginhawa St, Quezon City', '2026-10-12 20:00:00', '2026-10-20 13:00:00', 'completed'
  UNION ALL
  SELECT '7', '10', '29 Iznart St, Iloilo City', '2026-10-18 11:30:00', '2026-10-25 17:00:00', 'completed'
  UNION ALL
  SELECT '8', '6', '88 Osmena Blvd, Cebu City', '2026-11-02 15:25:00', '2026-11-08 11:00:00', 'completed'
  UNION ALL
  SELECT '9', '7', '17 Lanang Rd, Davao City', '2026-11-12 18:10:00', NULL, 'processing'
  UNION ALL
  SELECT '10', '8', '3F Ortigas Ave, Pasig City', '2026-11-19 09:00:00', NULL, 'pending'
  UNION ALL
  SELECT '11', '9', '5 Session Rd, Baguio City', '2026-11-20 12:30:00', NULL, 'processing'
  UNION ALL
  SELECT '12', '10', '29 Iznart St, Iloilo City', '2026-10-28 10:00:00', NULL, 'cancelled'
  UNION ALL
  SELECT '13', '5', 'Unit 5B, 21 Maginhawa St, Quezon City', '2026-11-05 16:40:00', '2026-11-13 15:00:00', 'completed'
  UNION ALL
  SELECT '14', '25', '102 Ayala Ave, Makati', '2026-08-15 10:00:00', '2026-08-21 15:00:00', 'completed'
  UNION ALL
  SELECT '15', '26', '41 Ortigas Ext, Pasig', '2026-08-20 14:00:00', '2026-08-26 11:00:00', 'completed'
  UNION ALL
  SELECT '16', '27', '15 Banawe St, Quezon City', '2026-08-25 16:30:00', '2026-08-31 17:00:00', 'completed'
  UNION ALL
  SELECT '17', '28', '28 Mango Ave, Cebu City', '2026-09-05 09:20:00', '2026-09-11 13:00:00', 'completed'
  UNION ALL
  SELECT '18', '29', '66 Session Rd, Baguio City', '2026-09-12 11:40:00', '2026-09-18 16:00:00', 'completed'
  UNION ALL
  SELECT '19', '30', '9 J.P. Laurel Ave, Davao City', '2026-09-18 15:10:00', '2026-09-24 14:00:00', 'completed'
  UNION ALL
  SELECT '20', '31', '33 Alabang-Zapote Rd, Muntinlupa', '2026-09-24 18:00:00', '2026-09-30 12:00:00', 'completed'
  UNION ALL
  SELECT '21', '32', '84 Ongpin St, Manila', '2026-10-04 10:30:00', '2026-10-10 15:00:00', 'completed'
  UNION ALL
  SELECT '22', '33', '22 MacArthur Hwy, Pampanga', '2026-10-09 13:15:00', '2026-10-15 16:00:00', 'completed'
  UNION ALL
  SELECT '23', '34', '5 Gen. Luna St, Iloilo City', '2026-10-14 16:45:00', '2026-10-20 14:00:00', 'completed'
  UNION ALL
  SELECT '24', '35', '71 Marcos Hwy, Antipolo', '2026-10-19 11:00:00', '2026-10-26 11:00:00', 'completed'
  UNION ALL
  SELECT '25', '36', '12 Lacson St, Bacolod City', '2026-10-24 09:30:00', NULL, 'cancelled'
  UNION ALL
  SELECT '26', '25', '102 Ayala Ave, Makati', '2026-10-27 14:20:00', '2026-11-02 15:00:00', 'completed'
  UNION ALL
  SELECT '27', '37', '90 McKinley Pkwy, Taguig', '2026-11-03 10:15:00', '2026-11-09 16:00:00', 'completed'
  UNION ALL
  SELECT '28', '38', '48 Rizal Blvd, Dumaguete', '2026-11-07 12:30:00', '2026-11-14 14:00:00', 'completed'
  UNION ALL
  SELECT '29', '39', '16 Aguinaldo Hwy, Cavite', '2026-11-11 15:45:00', '2026-11-18 11:00:00', 'completed'
  UNION ALL
  SELECT '30', '40', '60 National Hwy, Laguna', '2026-11-14 17:00:00', '2026-11-21 15:00:00', 'completed'
  UNION ALL
  SELECT '31', '26', '41 Ortigas Ext, Pasig', '2026-11-17 09:10:00', '2026-11-23 13:00:00', 'completed'
  UNION ALL
  SELECT '32', '27', '15 Banawe St, Quezon City', '2026-11-21 14:00:00', '2026-11-27 17:00:00', 'completed'
  UNION ALL
  SELECT '33', '28', '28 Mango Ave, Cebu City', '2026-11-25 11:30:00', '2026-12-01 12:00:00', 'completed'
  UNION ALL
  SELECT '34', '29', '66 Session Rd, Baguio City', '2026-11-28 16:00:00', NULL, 'cancelled'
  UNION ALL
  SELECT '35', '30', '9 J.P. Laurel Ave, Davao City', '2026-12-01 10:00:00', '2026-12-06 14:00:00', 'completed'
  UNION ALL
  SELECT '36', '31', '33 Alabang-Zapote Rd, Muntinlupa', '2026-12-02 15:20:00', '2026-12-07 16:00:00', 'completed'
  UNION ALL
  SELECT '37', '32', '84 Ongpin St, Manila', '2026-12-04 11:45:00', '2026-12-09 15:00:00', 'completed'
  UNION ALL
  SELECT '38', '33', '22 MacArthur Hwy, Pampanga', '2026-12-06 09:30:00', NULL, 'processing'
  UNION ALL
  SELECT '39', '34', '5 Gen. Luna St, Iloilo City', '2026-12-07 14:15:00', NULL, 'processing'
  UNION ALL
  SELECT '40', '35', '71 Marcos Hwy, Antipolo', '2026-12-08 16:00:00', NULL, 'processing'
  UNION ALL
  SELECT '41', '36', '12 Lacson St, Bacolod City', '2026-12-09 10:30:00', NULL, 'processing'
  UNION ALL
  SELECT '42', '37', '90 McKinley Pkwy, Taguig', '2026-12-10 13:00:00', NULL, 'processing'
  UNION ALL
  SELECT '43', '38', '48 Rizal Blvd, Dumaguete', '2026-12-11 11:20:00', NULL, 'pending'
  UNION ALL
  SELECT '44', '39', '16 Aguinaldo Hwy, Cavite', '2026-12-12 15:40:00', NULL, 'pending'
  UNION ALL
  SELECT '45', '40', '60 National Hwy, Laguna', '2026-12-12 18:00:00', NULL, 'cancelled'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Orders existing WHERE existing.order_id = src.order_id
);

INSERT INTO Vendor_Orders (vendor_order_id, order_id, vendor_id, vendor_order_status)
SELECT vendor_order_id, order_id, vendor_id, vendor_order_status
FROM (
  SELECT '1' AS vendor_order_id, '1' AS order_id, '1' AS vendor_id, 'completed' AS vendor_order_status
  UNION ALL
  SELECT '2', '1', '2', 'completed'
  UNION ALL
  SELECT '3', '2', '3', 'completed'
  UNION ALL
  SELECT '4', '3', '2', 'completed'
  UNION ALL
  SELECT '5', '4', '1', 'completed'
  UNION ALL
  SELECT '6', '5', '1', 'completed'
  UNION ALL
  SELECT '7', '5', '3', 'completed'
  UNION ALL
  SELECT '8', '6', '2', 'completed'
  UNION ALL
  SELECT '9', '7', '3', 'completed'
  UNION ALL
  SELECT '10', '8', '2', 'completed'
  UNION ALL
  SELECT '11', '9', '1', 'shipped'
  UNION ALL
  SELECT '12', '9', '3', 'processing'
  UNION ALL
  SELECT '13', '10', '2', 'pending'
  UNION ALL
  SELECT '14', '10', '3', 'pending'
  UNION ALL
  SELECT '15', '11', '2', 'processing'
  UNION ALL
  SELECT '16', '12', '1', 'cancelled'
  UNION ALL
  SELECT '17', '13', '3', 'completed'
  UNION ALL
  SELECT '18', '14', '11', 'completed'
  UNION ALL
  SELECT '19', '14', '12', 'completed'
  UNION ALL
  SELECT '20', '15', '9', 'completed'
  UNION ALL
  SELECT '21', '16', '4', 'completed'
  UNION ALL
  SELECT '22', '16', '5', 'completed'
  UNION ALL
  SELECT '23', '16', '6', 'completed'
  UNION ALL
  SELECT '24', '17', '7', 'completed'
  UNION ALL
  SELECT '25', '18', '13', 'completed'
  UNION ALL
  SELECT '26', '18', '14', 'completed'
  UNION ALL
  SELECT '27', '19', '8', 'completed'
  UNION ALL
  SELECT '28', '20', '10', 'completed'
  UNION ALL
  SELECT '29', '20', '12', 'completed'
  UNION ALL
  SELECT '30', '21', '11', 'completed'
  UNION ALL
  SELECT '31', '22', '4', 'completed'
  UNION ALL
  SELECT '32', '22', '9', 'completed'
  UNION ALL
  SELECT '33', '23', '5', 'completed'
  UNION ALL
  SELECT '34', '23', '6', 'completed'
  UNION ALL
  SELECT '35', '24', '2', 'completed'
  UNION ALL
  SELECT '36', '24', '14', 'completed'
  UNION ALL
  SELECT '37', '25', '13', 'cancelled'
  UNION ALL
  SELECT '38', '26', '10', 'completed'
  UNION ALL
  SELECT '39', '27', '11', 'completed'
  UNION ALL
  SELECT '40', '27', '12', 'completed'
  UNION ALL
  SELECT '41', '28', '3', 'completed'
  UNION ALL
  SELECT '42', '29', '7', 'completed'
  UNION ALL
  SELECT '43', '29', '13', 'completed'
  UNION ALL
  SELECT '44', '30', '9', 'completed'
  UNION ALL
  SELECT '45', '30', '8', 'completed'
  UNION ALL
  SELECT '46', '31', '14', 'completed'
  UNION ALL
  SELECT '47', '32', '4', 'completed'
  UNION ALL
  SELECT '48', '32', '12', 'completed'
  UNION ALL
  SELECT '49', '33', '6', 'completed'
  UNION ALL
  SELECT '50', '33', '13', 'completed'
  UNION ALL
  SELECT '51', '34', '9', 'cancelled'
  UNION ALL
  SELECT '52', '35', '11', 'completed'
  UNION ALL
  SELECT '53', '35', '14', 'completed'
  UNION ALL
  SELECT '54', '36', '10', 'completed'
  UNION ALL
  SELECT '55', '37', '2', 'completed'
  UNION ALL
  SELECT '56', '37', '13', 'completed'
  UNION ALL
  SELECT '57', '38', '11', 'shipped'
  UNION ALL
  SELECT '58', '38', '12', 'processing'
  UNION ALL
  SELECT '59', '39', '9', 'shipped'
  UNION ALL
  SELECT '60', '39', '14', 'pending'
  UNION ALL
  SELECT '61', '40', '13', 'processing'
  UNION ALL
  SELECT '62', '41', '5', 'shipped'
  UNION ALL
  SELECT '63', '41', '4', 'completed'
  UNION ALL
  SELECT '64', '42', '8', 'processing'
  UNION ALL
  SELECT '65', '42', '7', 'pending'
  UNION ALL
  SELECT '66', '43', '12', 'pending'
  UNION ALL
  SELECT '67', '44', '6', 'pending'
  UNION ALL
  SELECT '68', '44', '14', 'pending'
  UNION ALL
  SELECT '69', '45', '11', 'cancelled'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Vendor_Orders existing WHERE existing.vendor_order_id = src.vendor_order_id
);

INSERT INTO Order_Items (order_item_id, vendor_order_id, vendor_product_id, quantity, unit_price_before_discount, discount_applied_per_unit)
SELECT order_item_id, vendor_order_id, vendor_product_id, quantity, unit_price_before_discount, discount_applied_per_unit
FROM (
  SELECT '1' AS order_item_id, '1' AS vendor_order_id, '1' AS vendor_product_id, '1' AS quantity, '13500' AS unit_price_before_discount, '0' AS discount_applied_per_unit
  UNION ALL
  SELECT '2', '2', '15', '2', '1250', '0'
  UNION ALL
  SELECT '3', '3', '20', '1', '11500', '0'
  UNION ALL
  SELECT '4', '3', '22', '1', '5800', '0'
  UNION ALL
  SELECT '5', '4', '12', '1', '18500', '1850'
  UNION ALL
  SELECT '6', '4', '11', '1', '6300', '0'
  UNION ALL
  SELECT '7', '5', '5', '1', '39500', '2000'
  UNION ALL
  SELECT '8', '5', '2', '1', '24900', '0'
  UNION ALL
  SELECT '9', '6', '1', '1', '13500', '1350'
  UNION ALL
  SELECT '10', '7', '17', '1', '23200', '0'
  UNION ALL
  SELECT '11', '7', '22', '1', '5800', '0'
  UNION ALL
  SELECT '12', '8', '13', '1', '32900', '0'
  UNION ALL
  SELECT '13', '8', '15', '1', '1250', '0'
  UNION ALL
  SELECT '14', '9', '18', '1', '38900', '0'
  UNION ALL
  SELECT '15', '9', '21', '2', '17900', '0'
  UNION ALL
  SELECT '16', '10', '12', '1', '18500', '1480'
  UNION ALL
  SELECT '17', '10', '8', '1', '13200', '0'
  UNION ALL
  SELECT '18', '11', '3', '1', '16800', '0'
  UNION ALL
  SELECT '19', '12', '16', '1', '24500', '0'
  UNION ALL
  SELECT '20', '13', '9', '1', '16500', '1000'
  UNION ALL
  SELECT '21', '14', '16', '1', '24500', '1225'
  UNION ALL
  SELECT '22', '15', '13', '1', '32900', '1500'
  UNION ALL
  SELECT '23', '16', '4', '1', '18900', '0'
  UNION ALL
  SELECT '24', '17', '19', '1', '32500', '0'
  UNION ALL
  SELECT '25', '17', '22', '1', '5800', '0'
  UNION ALL
  SELECT '26', '18', '37', '1', '28500', '0'
  UNION ALL
  SELECT '27', '18', '58', '1', '16500', '0'
  UNION ALL
  SELECT '28', '19', '61', '1', '6900', '0'
  UNION ALL
  SELECT '29', '20', '48', '1', '48500', '0'
  UNION ALL
  SELECT '30', '21', '24', '2', '7900', '0'
  UNION ALL
  SELECT '31', '22', '25', '1', '6500', '0'
  UNION ALL
  SELECT '32', '23', '26', '1', '3800', '0'
  UNION ALL
  SELECT '33', '24', '42', '1', '31500', '0'
  UNION ALL
  SELECT '34', '24', '44', '1', '12900', '0'
  UNION ALL
  SELECT '35', '25', '64', '1', '11200', '0'
  UNION ALL
  SELECT '36', '25', '74', '1', '9400', '0'
  UNION ALL
  SELECT '37', '26', '72', '1', '19500', '0'
  UNION ALL
  SELECT '38', '27', '31', '2', '10900', '0'
  UNION ALL
  SELECT '39', '27', '62', '1', '7100', '0'
  UNION ALL
  SELECT '40', '28', '77', '2', '6350', '0'
  UNION ALL
  SELECT '41', '29', '70', '1', '8900', '0'
  UNION ALL
  SELECT '42', '30', '39', '1', '38900', '0'
  UNION ALL
  SELECT '43', '30', '69', '1', '6350', '0'
  UNION ALL
  SELECT '44', '31', '27', '1', '32500', '0'
  UNION ALL
  SELECT '45', '31', '65', '1', '11500', '0'
  UNION ALL
  SELECT '46', '32', '50', '1', '23500', '0'
  UNION ALL
  SELECT '47', '33', '28', '1', '24500', '0'
  UNION ALL
  SELECT '48', '33', '67', '1', '6950', '0'
  UNION ALL
  SELECT '49', '34', '29', '1', '17900', '0'
  UNION ALL
  SELECT '50', '35', '45', '2', '12750', '0'
  UNION ALL
  SELECT '51', '36', '75', '1', '8500', '0'
  UNION ALL
  SELECT '52', '37', '47', '1', '6800', '0'
  UNION ALL
  SELECT '53', '38', '57', '1', '129000', '0'
  UNION ALL
  SELECT '54', '39', '37', '1', '28500', '1425'
  UNION ALL
  SELECT '55', '39', '60', '1', '12900', '0'
  UNION ALL
  SELECT '56', '40', '66', '1', '6800', '0'
  UNION ALL
  SELECT '57', '41', '53', '1', '27200', '1632'
  UNION ALL
  SELECT '58', '41', '73', '1', '19900', '0'
  UNION ALL
  SELECT '59', '42', '46', '2', '6900', '0'
  UNION ALL
  SELECT '60', '43', '76', '1', '7750', '775'
  UNION ALL
  SELECT '61', '44', '52', '1', '26900', '0'
  UNION ALL
  SELECT '62', '44', '54', '1', '33900', '0'
  UNION ALL
  SELECT '63', '45', '40', '1', '39400', '0'
  UNION ALL
  SELECT '64', '46', '49', '1', '47900', '0'
  UNION ALL
  SELECT '65', '46', '51', '1', '23200', '0'
  UNION ALL
  SELECT '66', '47', '38', '1', '28900', '0'
  UNION ALL
  SELECT '67', '48', '63', '1', '7450', '0'
  UNION ALL
  SELECT '68', '49', '68', '2', '6200', '0'
  UNION ALL
  SELECT '69', '50', '59', '1', '16800', '750'
  UNION ALL
  SELECT '70', '51', '56', '1', '70500', '0'
  UNION ALL
  SELECT '71', '52', '41', '1', '31900', '0'
  UNION ALL
  SELECT '72', '52', '43', '1', '24500', '0'
  UNION ALL
  SELECT '73', '53', '55', '1', '69900', '0'
  UNION ALL
  SELECT '74', '54', '33', '1', '105000', '0'
  UNION ALL
  SELECT '75', '55', '11', '2', '6300', '0'
  UNION ALL
  SELECT '76', '55', '14', '1', '14500', '0'
  UNION ALL
  SELECT '77', '56', '71', '1', '9150', '0'
  UNION ALL
  SELECT '78', '57', '37', '1', '28500', '2280'
  UNION ALL
  SELECT '79', '58', '61', '1', '6900', '690'
  UNION ALL
  SELECT '80', '59', '54', '1', '33900', '3390'
  UNION ALL
  SELECT '81', '60', '72', '1', '19500', '2340'
  UNION ALL
  SELECT '82', '61', '64', '1', '11200', '700'
  UNION ALL
  SELECT '83', '61', '74', '1', '9400', '0'
  UNION ALL
  SELECT '84', '62', '35', '1', '42000', '0'
  UNION ALL
  SELECT '85', '63', '34', '1', '52000', '0'
  UNION ALL
  SELECT '86', '64', '40', '1', '39400', '0'
  UNION ALL
  SELECT '87', '65', '44', '1', '12900', '0'
  UNION ALL
  SELECT '88', '66', '66', '1', '6800', '476'
  UNION ALL
  SELECT '89', '66', '70', '1', '8900', '600'
  UNION ALL
  SELECT '90', '67', '68', '1', '6200', '0'
  UNION ALL
  SELECT '91', '68', '75', '1', '8500', '500'
  UNION ALL
  SELECT '92', '69', '58', '1', '16500', '0'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Order_Items existing WHERE existing.order_item_id = src.order_item_id
);

INSERT INTO Payments (payment_id, order_id, payment_method, transaction_reference, amount_paid, payment_status, paid_at)
SELECT payment_id, order_id, payment_method, transaction_reference, amount_paid, payment_status, paid_at
FROM (
  SELECT '1' AS payment_id, '1' AS order_id, 'simulated_card' AS payment_method, 'SIM-CARD-2026-0001' AS transaction_reference, '16000' AS amount_paid, 'succeeded' AS payment_status, '2026-08-05 10:16:00' AS paid_at
  UNION ALL
  SELECT '2', '2', 'cash_on_delivery', NULL, '17300', 'succeeded', '2026-08-24 13:05:00'
  UNION ALL
  SELECT '3', '3', 'simulated_ewallet', 'SIM-EWAL-2026-0003', '22950', 'succeeded', '2026-09-10 09:21:00'
  UNION ALL
  SELECT '4', '4', 'simulated_card', 'SIM-CARD-2026-0004', '62400', 'succeeded', '2026-09-20 19:46:00'
  UNION ALL
  SELECT '5', '5', 'simulated_ewallet', 'SIM-EWAL-2026-0005', '41150', 'succeeded', '2026-10-03 13:11:00'
  UNION ALL
  SELECT '6', '6', 'simulated_card', 'SIM-CARD-2026-0006', '34150', 'succeeded', '2026-10-12 20:01:00'
  UNION ALL
  SELECT '7', '7', 'simulated_card', 'SIM-CARD-2026-0007', '74700', 'succeeded', '2026-10-18 11:31:00'
  UNION ALL
  SELECT '8', '8', 'simulated_ewallet', 'SIM-EWAL-2026-0008', '30220', 'succeeded', '2026-11-02 15:26:00'
  UNION ALL
  SELECT '9', '9', 'simulated_ewallet', 'SIM-EWAL-2026-0009', '41300', 'succeeded', '2026-11-12 18:11:00'
  UNION ALL
  SELECT '10', '10', 'cash_on_delivery', NULL, '38775', 'pending', NULL
  UNION ALL
  SELECT '11', '11', 'simulated_card', 'SIM-CARD-2026-0011', '31400', 'succeeded', '2026-11-20 12:31:00'
  UNION ALL
  SELECT '12', '12', 'simulated_ewallet', 'SIM-EWAL-2026-0012', '0', 'failed', NULL
  UNION ALL
  SELECT '13', '13', 'simulated_card', 'SIM-CARD-2026-0013', '38300', 'succeeded', '2026-11-05 16:41:00'
  UNION ALL
  SELECT '14', '14', 'simulated_card', 'SIM-CARD-2026-0014', '51900', 'succeeded', '2026-08-15 10:00:45'
  UNION ALL
  SELECT '15', '15', 'simulated_ewallet', 'SIM-EWAL-2026-0015', '48500', 'succeeded', '2026-08-20 14:00:45'
  UNION ALL
  SELECT '16', '16', 'cash_on_delivery', NULL, '26100', 'succeeded', '2026-08-31 17:00:00'
  UNION ALL
  SELECT '17', '17', 'simulated_card', 'SIM-CARD-2026-0017', '44400', 'succeeded', '2026-09-05 09:20:45'
  UNION ALL
  SELECT '18', '18', 'simulated_ewallet', 'SIM-EWAL-2026-0018', '40100', 'succeeded', '2026-09-12 11:40:45'
  UNION ALL
  SELECT '19', '19', 'simulated_card', 'SIM-CARD-2026-0019', '28900', 'succeeded', '2026-09-18 15:10:45'
  UNION ALL
  SELECT '20', '20', 'cash_on_delivery', NULL, '21600', 'succeeded', '2026-09-30 12:00:00'
  UNION ALL
  SELECT '21', '21', 'simulated_card', 'SIM-CARD-2026-0021', '45250', 'succeeded', '2026-10-04 10:30:45'
  UNION ALL
  SELECT '22', '22', 'simulated_ewallet', 'SIM-EWAL-2026-0022', '67500', 'succeeded', '2026-10-09 13:15:45'
  UNION ALL
  SELECT '23', '23', 'simulated_card', 'SIM-CARD-2026-0023', '49350', 'succeeded', '2026-10-14 16:45:45'
  UNION ALL
  SELECT '24', '24', 'simulated_ewallet', 'SIM-EWAL-2026-0024', '34000', 'succeeded', '2026-10-19 11:00:45'
  UNION ALL
  SELECT '25', '25', 'simulated_card', 'SIM-CARD-2026-0025', '0', 'failed', NULL
  UNION ALL
  SELECT '26', '26', 'simulated_card', 'SIM-CARD-2026-0026', '129000', 'succeeded', '2026-10-27 14:20:45'
  UNION ALL
  SELECT '27', '27', 'simulated_ewallet', 'SIM-EWAL-2026-0027', '46775', 'succeeded', '2026-11-03 10:15:45'
  UNION ALL
  SELECT '28', '28', 'simulated_card', 'SIM-CARD-2026-0028', '45468', 'succeeded', '2026-11-07 12:30:45'
  UNION ALL
  SELECT '29', '29', 'cash_on_delivery', NULL, '20775', 'succeeded', '2026-11-18 11:00:00'
  UNION ALL
  SELECT '30', '30', 'simulated_card', 'SIM-CARD-2026-0030', '100200', 'succeeded', '2026-11-14 17:00:45'
  UNION ALL
  SELECT '31', '31', 'simulated_ewallet', 'SIM-EWAL-2026-0031', '71100', 'succeeded', '2026-11-17 09:10:45'
  UNION ALL
  SELECT '32', '32', 'simulated_card', 'SIM-CARD-2026-0032', '36350', 'succeeded', '2026-11-21 14:00:45'
  UNION ALL
  SELECT '33', '33', 'simulated_ewallet', 'SIM-EWAL-2026-0033', '28450', 'succeeded', '2026-11-25 11:30:45'
  UNION ALL
  SELECT '34', '34', 'simulated_ewallet', 'SIM-EWAL-2026-0034', '0', 'failed', NULL
  UNION ALL
  SELECT '35', '35', 'simulated_card', 'SIM-CARD-2026-0035', '126300', 'succeeded', '2026-12-01 10:00:45'
  UNION ALL
  SELECT '36', '36', 'cash_on_delivery', NULL, '105000', 'succeeded', '2026-12-07 16:00:00'
  UNION ALL
  SELECT '37', '37', 'simulated_card', 'SIM-CARD-2026-0037', '36250', 'succeeded', '2026-12-04 11:45:45'
  UNION ALL
  SELECT '38', '38', 'simulated_card', 'SIM-CARD-2026-0038', '32430', 'succeeded', '2026-12-06 09:30:45'
  UNION ALL
  SELECT '39', '39', 'simulated_ewallet', 'SIM-EWAL-2026-0039', '47670', 'succeeded', '2026-12-07 14:15:45'
  UNION ALL
  SELECT '40', '40', 'simulated_card', 'SIM-CARD-2026-0040', '19900', 'succeeded', '2026-12-08 16:00:45'
  UNION ALL
  SELECT '41', '41', 'cash_on_delivery', NULL, '94000', 'pending', NULL
  UNION ALL
  SELECT '42', '42', 'simulated_ewallet', 'SIM-EWAL-2026-0042', '52300', 'succeeded', '2026-12-10 13:00:45'
  UNION ALL
  SELECT '43', '43', 'cash_on_delivery', NULL, '14624', 'pending', NULL
  UNION ALL
  SELECT '44', '44', 'simulated_card', 'SIM-CARD-2026-0044', '14200', 'succeeded', '2026-12-12 15:40:45'
  UNION ALL
  SELECT '45', '45', 'cash_on_delivery', NULL, '0', 'failed', NULL
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Payments existing WHERE existing.payment_id = src.payment_id
);

INSERT INTO Shipments (shipment_id, vendor_order_id, carrier_name, tracking_number, shipment_status, shipped_at, delivered_at)
SELECT shipment_id, vendor_order_id, carrier_name, tracking_number, shipment_status, shipped_at, delivered_at
FROM (
  SELECT '1' AS shipment_id, '1' AS vendor_order_id, 'LBC Express' AS carrier_name, 'LBC-1000001' AS tracking_number, 'delivered' AS shipment_status, '2026-08-06 09:00:00' AS shipped_at, '2026-08-09 15:30:00' AS delivered_at
  UNION ALL
  SELECT '2', '2', 'J&T Express', 'JT-2000001', 'delivered', '2026-08-06 10:00:00', '2026-08-08 14:00:00'
  UNION ALL
  SELECT '3', '3', 'Flash Express', 'FE-3000001', 'delivered', '2026-08-19 10:00:00', '2026-08-24 13:00:00'
  UNION ALL
  SELECT '4', '4', 'LBC Express', 'LBC-1000002', 'delivered', '2026-09-11 09:30:00', '2026-09-16 11:00:00'
  UNION ALL
  SELECT '5', '5', 'J&T Express', 'JT-2000002', 'delivered', '2026-09-21 10:00:00', '2026-09-25 10:00:00'
  UNION ALL
  SELECT '6', '5', 'LBC Express', 'LBC-1000003', 'delivered', '2026-09-22 10:00:00', '2026-09-27 10:30:00'
  UNION ALL
  SELECT '7', '6', 'LBC Express', 'LBC-1000004', 'delivered', '2026-10-04 09:00:00', '2026-10-08 15:00:00'
  UNION ALL
  SELECT '8', '7', 'Flash Express', 'FE-3000002', 'delivered', '2026-10-04 11:00:00', '2026-10-10 14:00:00'
  UNION ALL
  SELECT '9', '8', 'J&T Express', 'JT-2000003', 'delivered', '2026-10-13 09:30:00', '2026-10-20 12:00:00'
  UNION ALL
  SELECT '10', '9', 'LBC Express', 'LBC-1000005', 'delivered', '2026-10-19 10:00:00', '2026-10-25 16:00:00'
  UNION ALL
  SELECT '11', '10', 'Flash Express', 'FE-3000003', 'delivered', '2026-11-03 09:00:00', '2026-11-08 10:00:00'
  UNION ALL
  SELECT '12', '11', 'LBC Express', 'LBC-1000006', 'shipped', '2026-11-13 09:00:00', NULL
  UNION ALL
  SELECT '13', '12', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '14', '13', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '15', '15', NULL, NULL, 'packed', NULL, NULL
  UNION ALL
  SELECT '16', '17', 'J&T Express', 'JT-2000004', 'delivered', '2026-11-06 09:00:00', '2026-11-13 14:00:00'
  UNION ALL
  SELECT '17', '18', 'LBC Express', 'LBC-2026-1014A', 'delivered', '2026-08-16 09:00:00', '2026-08-21 14:00:00'
  UNION ALL
  SELECT '18', '19', 'J&T Express', 'JT-2026-1014B', 'delivered', '2026-08-16 10:00:00', '2026-08-20 16:00:00'
  UNION ALL
  SELECT '19', '20', 'Flash Express', 'FE-2026-1015', 'delivered', '2026-08-21 09:30:00', '2026-08-26 10:30:00'
  UNION ALL
  SELECT '20', '21', 'LBC Express', 'LBC-2026-1016A', 'delivered', '2026-08-26 10:00:00', '2026-08-31 16:00:00'
  UNION ALL
  SELECT '21', '22', 'J&T Express', 'JT-2026-1016B', 'delivered', '2026-08-26 11:00:00', '2026-08-30 15:00:00'
  UNION ALL
  SELECT '22', '23', 'Flash Express', 'FE-2026-1016C', 'delivered', '2026-08-26 12:00:00', '2026-08-31 16:30:00'
  UNION ALL
  SELECT '23', '24', 'LBC Express', 'LBC-2026-1017A', 'delivered', '2026-09-06 09:00:00', '2026-09-11 12:00:00'
  UNION ALL
  SELECT '24', '25', 'J&T Express', 'JT-2026-1018A', 'delivered', '2026-09-13 09:00:00', '2026-09-18 15:00:00'
  UNION ALL
  SELECT '25', '26', 'LBC Express', 'LBC-2026-1018B', 'delivered', '2026-09-13 10:00:00', '2026-09-17 14:00:00'
  UNION ALL
  SELECT '26', '27', 'Flash Express', 'FE-2026-1019', 'delivered', '2026-09-19 09:00:00', '2026-09-24 13:30:00'
  UNION ALL
  SELECT '27', '28', 'LBC Express', 'LBC-2026-1020A', 'delivered', '2026-09-25 10:00:00', '2026-09-30 11:30:00'
  UNION ALL
  SELECT '28', '29', 'J&T Express', 'JT-2026-1020B', 'delivered', '2026-09-25 11:00:00', '2026-09-29 17:00:00'
  UNION ALL
  SELECT '29', '30', 'LBC Express', 'LBC-2026-1021A', 'delivered', '2026-10-05 09:00:00', '2026-10-10 14:30:00'
  UNION ALL
  SELECT '30', '31', 'J&T Express', 'JT-2026-1022A', 'delivered', '2026-10-10 09:00:00', '2026-10-15 15:00:00'
  UNION ALL
  SELECT '31', '32', 'Flash Express', 'FE-2026-1022B', 'delivered', '2026-10-10 10:00:00', '2026-10-14 17:00:00'
  UNION ALL
  SELECT '32', '33', 'LBC Express', 'LBC-2026-1023A', 'delivered', '2026-10-15 09:00:00', '2026-10-20 13:00:00'
  UNION ALL
  SELECT '33', '34', 'J&T Express', 'JT-2026-1023B', 'delivered', '2026-10-15 10:00:00', '2026-10-19 16:00:00'
  UNION ALL
  SELECT '34', '35', 'Flash Express', 'FE-2026-1024A', 'delivered', '2026-10-20 09:00:00', '2026-10-26 10:30:00'
  UNION ALL
  SELECT '35', '36', 'LBC Express', 'LBC-2026-1024B', 'delivered', '2026-10-20 10:00:00', '2026-10-25 14:00:00'
  UNION ALL
  SELECT '36', '37', NULL, NULL, 'cancelled', NULL, NULL
  UNION ALL
  SELECT '37', '38', 'LBC Express', 'LBC-2026-1026', 'delivered', '2026-10-28 09:00:00', '2026-11-02 14:30:00'
  UNION ALL
  SELECT '38', '39', 'J&T Express', 'JT-2026-1027A', 'delivered', '2026-11-04 09:00:00', '2026-11-09 15:00:00'
  UNION ALL
  SELECT '39', '40', 'LBC Express', 'LBC-2026-1027B', 'delivered', '2026-11-04 10:00:00', '2026-11-08 17:00:00'
  UNION ALL
  SELECT '40', '41', 'Flash Express', 'FE-2026-1028A', 'delivered', '2026-11-08 09:00:00', '2026-11-14 13:30:00'
  UNION ALL
  SELECT '41', '42', 'LBC Express', 'LBC-2026-1029A', 'delivered', '2026-11-12 09:00:00', '2026-11-18 10:00:00'
  UNION ALL
  SELECT '42', '43', 'J&T Express', 'JT-2026-1029B', 'delivered', '2026-11-12 10:00:00', '2026-11-17 16:00:00'
  UNION ALL
  SELECT '43', '44', 'LBC Express', 'LBC-2026-1030A', 'delivered', '2026-11-15 09:00:00', '2026-11-21 14:00:00'
  UNION ALL
  SELECT '44', '45', 'Flash Express', 'FE-2026-1030B', 'delivered', '2026-11-15 10:00:00', '2026-11-20 15:00:00'
  UNION ALL
  SELECT '45', '46', 'J&T Express', 'JT-2026-1031', 'delivered', '2026-11-18 09:00:00', '2026-11-23 12:30:00'
  UNION ALL
  SELECT '46', '47', 'LBC Express', 'LBC-2026-1032A', 'delivered', '2026-11-22 09:00:00', '2026-11-27 16:00:00'
  UNION ALL
  SELECT '47', '48', 'J&T Express', 'JT-2026-1032B', 'delivered', '2026-11-22 10:00:00', '2026-11-26 15:00:00'
  UNION ALL
  SELECT '48', '49', 'Flash Express', 'FE-2026-1033A', 'delivered', '2026-11-26 09:00:00', '2026-12-01 11:00:00'
  UNION ALL
  SELECT '49', '50', 'LBC Express', 'LBC-2026-1033B', 'delivered', '2026-11-26 10:00:00', '2026-11-30 14:00:00'
  UNION ALL
  SELECT '50', '51', NULL, NULL, 'cancelled', NULL, NULL
  UNION ALL
  SELECT '51', '52', 'LBC Express', 'LBC-2026-1035A', 'delivered', '2026-12-02 09:00:00', '2026-12-06 13:30:00'
  UNION ALL
  SELECT '52', '53', 'J&T Express', 'JT-2026-1035B', 'delivered', '2026-12-02 10:00:00', '2026-12-05 17:00:00'
  UNION ALL
  SELECT '53', '54', 'Flash Express', 'FE-2026-1036', 'delivered', '2026-12-03 09:00:00', '2026-12-07 15:00:00'
  UNION ALL
  SELECT '54', '55', 'LBC Express', 'LBC-2026-1037A', 'delivered', '2026-12-05 09:00:00', '2026-12-09 14:00:00'
  UNION ALL
  SELECT '55', '56', 'J&T Express', 'JT-2026-1037B', 'delivered', '2026-12-05 10:00:00', '2026-12-08 16:00:00'
  UNION ALL
  SELECT '56', '57', 'LBC Express', 'LBC-2026-1038A', 'shipped', '2026-12-08 09:00:00', NULL
  UNION ALL
  SELECT '57', '58', NULL, NULL, 'packed', NULL, NULL
  UNION ALL
  SELECT '58', '59', 'J&T Express', 'JT-2026-1039A', 'shipped', '2026-12-09 10:00:00', NULL
  UNION ALL
  SELECT '59', '60', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '60', '61', NULL, NULL, 'packed', NULL, NULL
  UNION ALL
  SELECT '61', '62', 'Flash Express', 'FE-2026-1041A', 'shipped', '2026-12-10 09:00:00', NULL
  UNION ALL
  SELECT '62', '63', 'LBC Express', 'LBC-2026-1041B', 'delivered', '2026-12-10 09:30:00', '2026-12-12 14:00:00'
  UNION ALL
  SELECT '63', '64', NULL, NULL, 'packed', NULL, NULL
  UNION ALL
  SELECT '64', '65', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '65', '66', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '66', '67', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '67', '68', NULL, NULL, 'pending', NULL, NULL
  UNION ALL
  SELECT '68', '69', NULL, NULL, 'cancelled', NULL, NULL
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Shipments existing WHERE existing.shipment_id = src.shipment_id
);

INSERT INTO Reviews (review_id, order_item_id, product_rating, seller_rating, review_text, reviewed_at)
SELECT review_id, order_item_id, product_rating, seller_rating, review_text, reviewed_at
FROM (
  SELECT '1' AS review_id, '1' AS order_item_id, '5' AS product_rating, '5' AS seller_rating, 'Runs cool and fast. Seller shipped within a day.' AS review_text, '2026-08-10 09:00:00' AS reviewed_at
  UNION ALL
  SELECT '2', '3', '4', '5', 'Good value GPU for the price.', '2026-08-25 10:00:00'
  UNION ALL
  SELECT '3', '4', '5', NULL, 'Typing feel is great.', '2026-08-25 10:05:00'
  UNION ALL
  SELECT '4', '5', '5', '4', 'Ran all my games at 1080p with no issues.', '2026-09-17 18:00:00'
  UNION ALL
  SELECT '5', '7', '5', '5', 'Excellent card and very quiet.', '2026-09-28 20:00:00'
  UNION ALL
  SELECT '6', '8', '5', '5', 'Best gaming CPU I have used.', '2026-09-28 20:05:00'
  UNION ALL
  SELECT '7', '10', '4', '4', 'Strong performance, but it runs a bit hot.', '2026-10-11 12:00:00'
  UNION ALL
  SELECT '8', '11', '3', '4', 'The key sound is louder than I expected.', '2026-10-11 12:05:00'
  UNION ALL
  SELECT '9', '12', '5', '4', 'Great 1440p performance.', '2026-10-21 19:00:00'
  UNION ALL
  SELECT '10', '14', '5', '5', 'Fast delivery and well packed.', '2026-10-26 09:00:00'
  UNION ALL
  SELECT '11', '15', '4', '4', 'Sharp picture, but the stand is a bit wobbly.', '2026-10-26 09:10:00'
  UNION ALL
  SELECT '12', '16', '4', '5', 'Good card for the price.', '2026-11-09 13:00:00'
  UNION ALL
  SELECT '13', '2', '5', '5', 'Very good value for a budget mouse.', '2026-08-11 09:30:00'
  UNION ALL
  SELECT '14', '24', '5', '5', 'Runs everything at high settings.', '2026-11-14 18:00:00'
  UNION ALL
  SELECT '15', '26', '5', '5', 'Clean packaging and arrived earlier than estimated. Temps look solid under load.', '2026-08-21 18:00:00'
  UNION ALL
  SELECT '16', '27', '5', '4', 'Authentic sealed box with official distributor sticker.', '2026-08-21 18:00:00'
  UNION ALL
  SELECT '17', '28', '4', '5', 'Great performance upgrade for my AM5 build, seller answered compatibility questions fast.', '2026-08-21 18:00:00'
  UNION ALL
  SELECT '18', '29', '5', '5', 'Runs whisper quiet even during extended 1440p gaming sessions.', '2026-08-26 14:00:00'
  UNION ALL
  SELECT '19', '30', '4', '4', 'Solid value for the price. Delivery took an extra day due to weather.', '2026-08-31 17:00:00'
  UNION ALL
  SELECT '20', '31', '3', '4', 'Works as expected, though stock fan curve was a bit loud until tuned.', '2026-08-31 17:00:00'
  UNION ALL
  SELECT '21', '32', '5', NULL, 'Verified genuine hardware and passes stress tests without issues.', '2026-08-31 17:00:00'
  UNION ALL
  SELECT '22', '33', '5', '5', 'Instant dispatch from the store and zero bent pins or damage.', '2026-09-11 16:00:00'
  UNION ALL
  SELECT '23', '34', '4', '5', 'Good thermals and stable boost clocks out of the box.', '2026-09-11 16:00:00'
  UNION ALL
  SELECT '24', '35', '5', '4', 'Installed in 10 minutes, XMP/EXPO profile booted on the first try.', '2026-09-18 19:00:00'
  UNION ALL
  SELECT '25', '36', '2', '3', 'Box corner was slightly dented on arrival, but the component itself works fine.', '2026-09-18 19:00:00'
  UNION ALL
  SELECT '26', '37', '5', '5', 'Best price across all vendors on PCKAL and super responsive support.', '2026-09-18 19:00:00'
  UNION ALL
  SELECT '27', '38', '4', NULL, 'Reads/writes hit advertised PCIe Gen4 speeds on CrystalDiskMark.', '2026-09-24 17:00:00'
  UNION ALL
  SELECT '28', '39', '5', '5', 'Build quality is top-notch and cables are easy to route.', '2026-09-24 17:00:00'
  UNION ALL
  SELECT '29', '40', '4', '4', 'Sharp panel with minimal IPS glow. Stand adjustment is smooth.', '2026-09-30 15:00:00'
  UNION ALL
  SELECT '30', '41', '5', '5', 'Zero coil whine and great efficiency under full GPU load.', '2026-09-30 15:00:00'
  UNION ALL
  SELECT '31', '42', '3', '5', 'Seller shipped quickly; software utility could be cleaner.', '2026-10-10 18:00:00'
  UNION ALL
  SELECT '32', '43', '5', '5', 'Clean packaging and arrived earlier than estimated. Temps look solid under load.', '2026-10-10 18:00:00'
  UNION ALL
  SELECT '33', '44', '5', '4', 'Authentic sealed box with official distributor sticker.', '2026-10-15 19:00:00'
  UNION ALL
  SELECT '34', '45', '4', '5', 'Great performance upgrade for my AM5 build, seller answered compatibility questions fast.', '2026-10-15 19:00:00'
  UNION ALL
  SELECT '35', '46', '5', '5', 'Runs whisper quiet even during extended 1440p gaming sessions.', '2026-10-15 19:00:00'
  UNION ALL
  SELECT '36', '47', '4', '4', 'Solid value for the price. Delivery took an extra day due to weather.', '2026-10-20 17:00:00'
  UNION ALL
  SELECT '37', '48', '3', '4', 'Works as expected, though stock fan curve was a bit loud until tuned.', '2026-10-20 17:00:00'
  UNION ALL
  SELECT '38', '49', '5', NULL, 'Verified genuine hardware and passes stress tests without issues.', '2026-10-20 17:00:00'
  UNION ALL
  SELECT '39', '50', '5', '5', 'Instant dispatch from the store and zero bent pins or damage.', '2026-10-26 14:00:00'
  UNION ALL
  SELECT '40', '51', '4', '5', 'Good thermals and stable boost clocks out of the box.', '2026-10-26 14:00:00'
  UNION ALL
  SELECT '41', '53', '5', '4', 'Installed in 10 minutes, XMP/EXPO profile booted on the first try.', '2026-11-02 18:00:00'
  UNION ALL
  SELECT '42', '54', '2', '3', 'Box corner was slightly dented on arrival, but the component itself works fine.', '2026-11-09 19:00:00'
  UNION ALL
  SELECT '43', '55', '5', '5', 'Best price across all vendors on PCKAL and super responsive support.', '2026-11-09 19:00:00'
  UNION ALL
  SELECT '44', '56', '4', NULL, 'Reads/writes hit advertised PCIe Gen4 speeds on CrystalDiskMark.', '2026-11-09 19:00:00'
  UNION ALL
  SELECT '45', '57', '5', '5', 'Build quality is top-notch and cables are easy to route.', '2026-11-14 17:00:00'
  UNION ALL
  SELECT '46', '58', '4', '4', 'Sharp panel with minimal IPS glow. Stand adjustment is smooth.', '2026-11-14 17:00:00'
  UNION ALL
  SELECT '47', '59', '5', '5', 'Zero coil whine and great efficiency under full GPU load.', '2026-11-18 14:00:00'
  UNION ALL
  SELECT '48', '60', '3', '5', 'Seller shipped quickly; software utility could be cleaner.', '2026-11-18 14:00:00'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Reviews existing WHERE existing.review_id = src.review_id
);

INSERT INTO Inventory_Transactions (inventory_transaction_id, vendor_product_id, transaction_type, quantity_change, reason, transaction_date)
SELECT inventory_transaction_id, vendor_product_id, transaction_type, quantity_change, reason, transaction_date
FROM (
  SELECT '37' AS inventory_transaction_id, '1' AS vendor_product_id, 'sale_deduction' AS transaction_type, '-1' AS quantity_change, 'Order 1' AS reason, '2026-08-05 10:15:00' AS transaction_date
  UNION ALL
  SELECT '38', '15', 'sale_deduction', '-2', 'Order 1', '2026-08-05 10:15:00'
  UNION ALL
  SELECT '39', '20', 'sale_deduction', '-1', 'Order 2', '2026-08-18 14:30:00'
  UNION ALL
  SELECT '40', '22', 'sale_deduction', '-1', 'Order 2', '2026-08-18 14:30:00'
  UNION ALL
  SELECT '41', '12', 'sale_deduction', '-1', 'Order 3', '2026-09-10 09:20:00'
  UNION ALL
  SELECT '42', '11', 'sale_deduction', '-1', 'Order 3', '2026-09-10 09:20:00'
  UNION ALL
  SELECT '43', '5', 'sale_deduction', '-1', 'Order 4', '2026-09-20 19:45:00'
  UNION ALL
  SELECT '44', '2', 'sale_deduction', '-1', 'Order 4', '2026-09-20 19:45:00'
  UNION ALL
  SELECT '45', '11', 'adjustment', '-2', 'Damaged units found during stock count', '2026-09-30 17:00:00'
  UNION ALL
  SELECT '46', '1', 'sale_deduction', '-1', 'Order 5', '2026-10-03 13:10:00'
  UNION ALL
  SELECT '47', '17', 'sale_deduction', '-1', 'Order 5', '2026-10-03 13:10:00'
  UNION ALL
  SELECT '48', '22', 'sale_deduction', '-1', 'Order 5', '2026-10-03 13:10:00'
  UNION ALL
  SELECT '49', '13', 'sale_deduction', '-1', 'Order 6', '2026-10-12 20:00:00'
  UNION ALL
  SELECT '50', '15', 'sale_deduction', '-1', 'Order 6', '2026-10-12 20:00:00'
  UNION ALL
  SELECT '51', '18', 'sale_deduction', '-1', 'Order 7', '2026-10-18 11:30:00'
  UNION ALL
  SELECT '52', '21', 'sale_deduction', '-2', 'Order 7', '2026-10-18 11:30:00'
  UNION ALL
  SELECT '53', '4', 'sale_deduction', '-1', 'Order 12', '2026-10-28 10:00:00'
  UNION ALL
  SELECT '54', '4', 'return', '1', 'Order 12 cancelled after failed payment', '2026-10-29 09:00:00'
  UNION ALL
  SELECT '55', '23', 'adjustment', '-2', 'Units returned to supplier after discontinuation', '2026-10-30 09:00:00'
  UNION ALL
  SELECT '56', '12', 'sale_deduction', '-1', 'Order 8', '2026-11-02 15:25:00'
  UNION ALL
  SELECT '57', '8', 'sale_deduction', '-1', 'Order 8', '2026-11-02 15:25:00'
  UNION ALL
  SELECT '58', '19', 'sale_deduction', '-1', 'Order 13', '2026-11-05 16:40:00'
  UNION ALL
  SELECT '59', '22', 'sale_deduction', '-1', 'Order 13', '2026-11-05 16:40:00'
  UNION ALL
  SELECT '60', '22', 'restock', '5', 'Supplier restock', '2026-11-10 08:00:00'
  UNION ALL
  SELECT '61', '3', 'sale_deduction', '-1', 'Order 9', '2026-11-12 18:10:00'
  UNION ALL
  SELECT '62', '16', 'sale_deduction', '-1', 'Order 9', '2026-11-12 18:10:00'
  UNION ALL
  SELECT '63', '9', 'sale_deduction', '-1', 'Order 10', '2026-11-19 09:00:00'
  UNION ALL
  SELECT '64', '16', 'sale_deduction', '-1', 'Order 10', '2026-11-19 09:00:00'
  UNION ALL
  SELECT '65', '13', 'sale_deduction', '-1', 'Order 11', '2026-11-20 12:30:00'
  UNION ALL
  SELECT '110', '37', 'sale_deduction', '-1', 'Order #14', '2026-08-15 10:00:00'
  UNION ALL
  SELECT '111', '58', 'sale_deduction', '-1', 'Order #14', '2026-08-15 10:00:00'
  UNION ALL
  SELECT '112', '61', 'sale_deduction', '-1', 'Order #14', '2026-08-15 10:00:00'
  UNION ALL
  SELECT '113', '48', 'sale_deduction', '-1', 'Order #15', '2026-08-20 14:00:00'
  UNION ALL
  SELECT '114', '24', 'sale_deduction', '-2', 'Order #16', '2026-08-25 16:30:00'
  UNION ALL
  SELECT '115', '25', 'sale_deduction', '-1', 'Order #16', '2026-08-25 16:30:00'
  UNION ALL
  SELECT '116', '26', 'sale_deduction', '-1', 'Order #16', '2026-08-25 16:30:00'
  UNION ALL
  SELECT '117', '42', 'sale_deduction', '-1', 'Order #17', '2026-09-05 09:20:00'
  UNION ALL
  SELECT '118', '44', 'sale_deduction', '-1', 'Order #17', '2026-09-05 09:20:00'
  UNION ALL
  SELECT '119', '64', 'sale_deduction', '-1', 'Order #18', '2026-09-12 11:40:00'
  UNION ALL
  SELECT '120', '72', 'sale_deduction', '-1', 'Order #18', '2026-09-12 11:40:00'
  UNION ALL
  SELECT '121', '74', 'sale_deduction', '-1', 'Order #18', '2026-09-12 11:40:00'
  UNION ALL
  SELECT '122', '31', 'sale_deduction', '-2', 'Order #19', '2026-09-18 15:10:00'
  UNION ALL
  SELECT '123', '62', 'sale_deduction', '-1', 'Order #19', '2026-09-18 15:10:00'
  UNION ALL
  SELECT '124', '70', 'sale_deduction', '-1', 'Order #20', '2026-09-24 18:00:00'
  UNION ALL
  SELECT '125', '77', 'sale_deduction', '-2', 'Order #20', '2026-09-24 18:00:00'
  UNION ALL
  SELECT '126', '39', 'sale_deduction', '-1', 'Order #21', '2026-10-04 10:30:00'
  UNION ALL
  SELECT '127', '69', 'sale_deduction', '-1', 'Order #21', '2026-10-04 10:30:00'
  UNION ALL
  SELECT '128', '27', 'sale_deduction', '-1', 'Order #22', '2026-10-09 13:15:00'
  UNION ALL
  SELECT '129', '50', 'sale_deduction', '-1', 'Order #22', '2026-10-09 13:15:00'
  UNION ALL
  SELECT '130', '65', 'sale_deduction', '-1', 'Order #22', '2026-10-09 13:15:00'
  UNION ALL
  SELECT '131', '28', 'sale_deduction', '-1', 'Order #23', '2026-10-14 16:45:00'
  UNION ALL
  SELECT '132', '29', 'sale_deduction', '-1', 'Order #23', '2026-10-14 16:45:00'
  UNION ALL
  SELECT '133', '67', 'sale_deduction', '-1', 'Order #23', '2026-10-14 16:45:00'
  UNION ALL
  SELECT '134', '45', 'sale_deduction', '-2', 'Order #24', '2026-10-19 11:00:00'
  UNION ALL
  SELECT '135', '75', 'sale_deduction', '-1', 'Order #24', '2026-10-19 11:00:00'
  UNION ALL
  SELECT '136', '47', 'sale_deduction', '-1', 'Order #25', '2026-10-24 09:30:00'
  UNION ALL
  SELECT '137', '47', 'return', '1', 'Order #25 cancelled', '2026-10-24 09:30:59'
  UNION ALL
  SELECT '138', '57', 'sale_deduction', '-1', 'Order #26', '2026-10-27 14:20:00'
  UNION ALL
  SELECT '139', '37', 'sale_deduction', '-1', 'Order #27', '2026-11-03 10:15:00'
  UNION ALL
  SELECT '140', '60', 'sale_deduction', '-1', 'Order #27', '2026-11-03 10:15:00'
  UNION ALL
  SELECT '141', '66', 'sale_deduction', '-1', 'Order #27', '2026-11-03 10:15:00'
  UNION ALL
  SELECT '142', '53', 'sale_deduction', '-1', 'Order #28', '2026-11-07 12:30:00'
  UNION ALL
  SELECT '143', '73', 'sale_deduction', '-1', 'Order #28', '2026-11-07 12:30:00'
  UNION ALL
  SELECT '144', '46', 'sale_deduction', '-2', 'Order #29', '2026-11-11 15:45:00'
  UNION ALL
  SELECT '145', '76', 'sale_deduction', '-1', 'Order #29', '2026-11-11 15:45:00'
  UNION ALL
  SELECT '146', '40', 'sale_deduction', '-1', 'Order #30', '2026-11-14 17:00:00'
  UNION ALL
  SELECT '147', '52', 'sale_deduction', '-1', 'Order #30', '2026-11-14 17:00:00'
  UNION ALL
  SELECT '148', '54', 'sale_deduction', '-1', 'Order #30', '2026-11-14 17:00:00'
  UNION ALL
  SELECT '149', '49', 'sale_deduction', '-1', 'Order #31', '2026-11-17 09:10:00'
  UNION ALL
  SELECT '150', '51', 'sale_deduction', '-1', 'Order #31', '2026-11-17 09:10:00'
  UNION ALL
  SELECT '151', '38', 'sale_deduction', '-1', 'Order #32', '2026-11-21 14:00:00'
  UNION ALL
  SELECT '152', '63', 'sale_deduction', '-1', 'Order #32', '2026-11-21 14:00:00'
  UNION ALL
  SELECT '153', '59', 'sale_deduction', '-1', 'Order #33', '2026-11-25 11:30:00'
  UNION ALL
  SELECT '154', '68', 'sale_deduction', '-2', 'Order #33', '2026-11-25 11:30:00'
  UNION ALL
  SELECT '155', '56', 'sale_deduction', '-1', 'Order #34', '2026-11-28 16:00:00'
  UNION ALL
  SELECT '156', '56', 'return', '1', 'Order #34 cancelled', '2026-11-28 16:00:59'
  UNION ALL
  SELECT '157', '41', 'sale_deduction', '-1', 'Order #35', '2026-12-01 10:00:00'
  UNION ALL
  SELECT '158', '43', 'sale_deduction', '-1', 'Order #35', '2026-12-01 10:00:00'
  UNION ALL
  SELECT '159', '55', 'sale_deduction', '-1', 'Order #35', '2026-12-01 10:00:00'
  UNION ALL
  SELECT '160', '33', 'sale_deduction', '-1', 'Order #36', '2026-12-02 15:20:00'
  UNION ALL
  SELECT '161', '11', 'sale_deduction', '-2', 'Order #37', '2026-12-04 11:45:00'
  UNION ALL
  SELECT '162', '14', 'sale_deduction', '-1', 'Order #37', '2026-12-04 11:45:00'
  UNION ALL
  SELECT '163', '71', 'sale_deduction', '-1', 'Order #37', '2026-12-04 11:45:00'
  UNION ALL
  SELECT '164', '37', 'restock', '6', 'December restock batch', '2026-12-05 09:00:00'
  UNION ALL
  SELECT '165', '42', 'restock', '4', 'Supplier delivery PO-402', '2026-12-05 09:30:00'
  UNION ALL
  SELECT '166', '37', 'sale_deduction', '-1', 'Order #38', '2026-12-06 09:30:00'
  UNION ALL
  SELECT '167', '61', 'sale_deduction', '-1', 'Order #38', '2026-12-06 09:30:00'
  UNION ALL
  SELECT '168', '48', 'restock', '5', 'Holiday GPU allocation', '2026-12-06 10:00:00'
  UNION ALL
  SELECT '169', '61', 'restock', '8', 'DDR5 restock shipment', '2026-12-06 10:30:00'
  UNION ALL
  SELECT '170', '64', 'restock', '6', 'Storage restock batch', '2026-12-07 11:00:00'
  UNION ALL
  SELECT '171', '54', 'sale_deduction', '-1', 'Order #39', '2026-12-07 14:15:00'
  UNION ALL
  SELECT '172', '72', 'sale_deduction', '-1', 'Order #39', '2026-12-07 14:15:00'
  UNION ALL
  SELECT '173', '55', 'adjustment', '-3', 'Showroom demo display units', '2026-12-08 09:00:00'
  UNION ALL
  SELECT '174', '56', 'adjustment', '-5', 'Allocated to B2B workstation order', '2026-12-08 09:30:00'
  UNION ALL
  SELECT '175', '57', 'adjustment', '-3', 'Reserved for pre-built flagship rig', '2026-12-08 10:00:00'
  UNION ALL
  SELECT '176', '64', 'sale_deduction', '-1', 'Order #40', '2026-12-08 16:00:00'
  UNION ALL
  SELECT '177', '74', 'sale_deduction', '-1', 'Order #40', '2026-12-08 16:00:00'
  UNION ALL
  SELECT '178', '73', 'adjustment', '-5', 'Transferred to physical branch', '2026-12-09 09:00:00'
  UNION ALL
  SELECT '179', '40', 'adjustment', '-5', 'Audit count reconciliation', '2026-12-09 09:30:00'
  UNION ALL
  SELECT '180', '78', 'adjustment', '-5', 'Returned to distributor (inactive listing)', '2026-12-09 10:00:00'
  UNION ALL
  SELECT '181', '34', 'sale_deduction', '-1', 'Order #41', '2026-12-09 10:30:00'
  UNION ALL
  SELECT '182', '35', 'sale_deduction', '-1', 'Order #41', '2026-12-09 10:30:00'
  UNION ALL
  SELECT '183', '80', 'adjustment', '-3', 'Cleared discontinued stock', '2026-12-09 10:30:00'
  UNION ALL
  SELECT '184', '40', 'sale_deduction', '-1', 'Order #42', '2026-12-10 13:00:00'
  UNION ALL
  SELECT '185', '44', 'sale_deduction', '-1', 'Order #42', '2026-12-10 13:00:00'
  UNION ALL
  SELECT '186', '66', 'sale_deduction', '-1', 'Order #43', '2026-12-11 11:20:00'
  UNION ALL
  SELECT '187', '70', 'sale_deduction', '-1', 'Order #43', '2026-12-11 11:20:00'
  UNION ALL
  SELECT '188', '68', 'sale_deduction', '-1', 'Order #44', '2026-12-12 15:40:00'
  UNION ALL
  SELECT '189', '75', 'sale_deduction', '-1', 'Order #44', '2026-12-12 15:40:00'
  UNION ALL
  SELECT '190', '58', 'sale_deduction', '-1', 'Order #45', '2026-12-12 18:00:00'
  UNION ALL
  SELECT '191', '58', 'return', '1', 'Order #45 cancelled', '2026-12-12 18:00:59'
) AS src
WHERE NOT EXISTS (
  SELECT 1 FROM Inventory_Transactions existing WHERE existing.inventory_transaction_id = src.inventory_transaction_id
);

UPDATE Inventory i
SET i.quantity_on_hand = COALESCE(
      (SELECT SUM(t.quantity_change)
       FROM Inventory_Transactions t
       WHERE t.vendor_product_id = i.vendor_product_id), 0)
WHERE i.vendor_product_id > 0;

SELECT (SELECT COUNT(*) FROM Orders)                 AS orders_count,
       (SELECT COUNT(*) FROM Vendor_Orders)          AS vendor_orders_count,
       (SELECT COUNT(*) FROM Order_Items)            AS order_items_count,
       (SELECT COUNT(*) FROM Payments)               AS payments_count,
       (SELECT COUNT(*) FROM Shipments)              AS shipments_count,
       (SELECT COUNT(*) FROM Reviews)                AS reviews_count,
       (SELECT COUNT(*) FROM Inventory_Transactions) AS inventory_transactions_count;
