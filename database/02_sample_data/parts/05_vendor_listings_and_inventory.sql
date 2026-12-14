/*
    File: database/02_sample_data/parts/05_vendor_listings_and_inventory.sql
    Tables: Vendor_Products, Inventory, Inventory_Transactions
    Description: 80 vendor listings (baseline 1-36 + expanded 37-80 across 15
                 vendors), 80 Inventory rows, and 80 initial restock records.
                 Idempotent: Inventory.quantity_on_hand is reconciled from
                 Inventory_Transactions at the end.
    Prerequisite: 03_users_and_vendors.sql and 04_products_and_specs.sql loaded.
*/

USE pckal_db;

INSERT INTO Vendor_Products (vendor_product_id, vendor_id, product_id, seller_sku, price, listing_status, listed_at) VALUES
  (1,  1, 1,  'PF-CPU-7600X',    13500.00, 'active',       '2026-07-25 09:00:00'),
  (2,  1, 2,  'PF-CPU-7800X3D',  24900.00, 'active',       '2026-07-25 09:05:00'),
  (3,  1, 3,  'PF-CPU-13600K',   16800.00, 'active',       '2026-07-25 09:10:00'),
  (4,  1, 6,  'PF-GPU-4060',     18900.00, 'active',       '2026-07-25 09:15:00'),
  (5,  1, 7,  'PF-GPU-4070S',    39500.00, 'active',       '2026-07-25 09:20:00'),
  (6,  1, 11, 'PF-MON-27GP850',  18500.00, 'active',       '2026-07-25 09:25:00'),
  (7,  1, 12, 'PF-KBD-K2',        5900.00, 'inactive',     '2026-07-25 09:30:00'),
  (8,  2, 1,  'BB-CPU-7600X',    13200.00, 'active',       '2026-07-26 10:00:00'),
  (9,  2, 3,  'BB-CPU-13600K',   16500.00, 'active',       '2026-07-26 10:05:00'),
  (10, 2, 4,  'BB-CPU-14700K',   22900.00, 'active',       '2026-07-26 10:10:00'),
  (11, 2, 5,  'BB-CPU-5600',      6300.00, 'active',       '2026-07-26 10:15:00'),
  (12, 2, 6,  'BB-GPU-4060',     18500.00, 'active',       '2026-07-26 10:20:00'),
  (13, 2, 8,  'BB-GPU-7800XT',   32900.00, 'active',       '2026-07-26 10:25:00'),
  (14, 2, 9,  'BB-GPU-7600',     14500.00, 'active',       '2026-07-26 10:30:00'),
  (15, 2, 13, 'BB-MSE-G102',      1250.00, 'active',       '2026-07-26 10:35:00'),
  (16, 3, 2,  'CZ-CPU-7800X3D',  24500.00, 'active',       '2026-07-27 11:00:00'),
  (17, 3, 4,  'CZ-CPU-14700K',   23200.00, 'active',       '2026-07-27 11:05:00'),
  (18, 3, 7,  'CZ-GPU-4070S',    38900.00, 'active',       '2026-07-27 11:10:00'),
  (19, 3, 8,  'CZ-GPU-7800XT',   32500.00, 'active',       '2026-07-27 11:15:00'),
  (20, 3, 10, 'CZ-GPU-A750',     11500.00, 'active',       '2026-07-27 11:20:00'),
  (21, 3, 11, 'CZ-MON-27GP850',  17900.00, 'active',       '2026-07-27 11:25:00'),
  (22, 3, 12, 'CZ-KBD-K2',        5800.00, 'active',       '2026-07-27 11:30:00'),
  (23, 3, 13, 'CZ-MSE-G102',      1200.00, 'discontinued', '2026-07-27 11:35:00'),
  (24, 4, 14, 'SH-SSD-990PRO',    7900.00, 'active',       '2026-08-02 09:00:00'),
  (25, 5, 15, 'NTP-PSU-RM850E',   6500.00, 'active',       '2026-08-02 09:05:00'),
  (26, 6, 16, 'CC-COOL-AK620',    3800.00, 'active',       '2026-08-02 09:10:00'),
  (27, 4, 17, 'SH-CPU-7950X',    32500.00, 'active',       '2026-08-02 09:15:00'),
  (28, 5, 18, 'NTP-CPU-7900X',   24500.00, 'active',       '2026-08-02 09:20:00'),
  (29, 6, 19, 'CC-CPU-R7700',    17900.00, 'active',       '2026-08-02 09:25:00'),
  (30, 7, 20, 'BWD-CPU-R7600',   12500.00, 'active',       '2026-08-03 10:00:00'),
  (31, 8, 21, 'NGC-CPU-I514400F',10900.00, 'active',       '2026-08-03 10:05:00'),
  (32, 9, 22, 'GG-GPU-4080S',    65000.00, 'active',       '2026-08-03 10:10:00'),
  (33,10, 23, 'PTS-GPU-4090',   105000.00, 'active',       '2026-08-03 10:15:00'),
  (34, 4, 24, 'SH-GPU-7900XTX',  52000.00, 'active',       '2026-08-03 10:20:00'),
  (35, 5, 25, 'NTP-GPU-7900XT',  42000.00, 'active',       '2026-08-03 10:25:00'),
  (36, 6, 26, 'CC-GPU-ARCB580',  14500.00, 'active',       '2026-08-03 10:30:00'),
  (37, 11, 28, 'AX-CPU-9800X3D', 28500.00, 'active', '2026-08-03 11:00:00'),
  (38, 4, 28, 'SH-CPU-9800X3D', 28900.00, 'active', '2026-08-03 11:05:00'),
  (39, 11, 29, 'AX-CPU-9950X', 38900.00, 'active', '2026-08-03 11:10:00'),
  (40, 8, 29, 'NGC-CPU-9950X', 39400.00, 'active', '2026-08-03 11:15:00'),
  (41, 11, 30, 'AX-CPU-14900K', 31900.00, 'active', '2026-08-03 11:20:00'),
  (42, 7, 30, 'BWD-CPU-14900K', 31500.00, 'active', '2026-08-03 11:25:00'),
  (43, 11, 31, 'AX-CPU-265K', 24500.00, 'active', '2026-08-03 11:30:00'),
  (44, 7, 32, 'BWD-CPU-5700X3D', 12900.00, 'active', '2026-08-03 11:35:00'),
  (45, 2, 32, 'BB-CPU-5700X3D', 12750.00, 'active', '2026-08-03 11:40:00'),
  (46, 7, 33, 'BWD-CPU-12400F', 6900.00, 'active', '2026-08-03 11:45:00'),
  (47, 13, 33, 'MT-CPU-12400F', 6800.00, 'active', '2026-08-03 11:50:00'),
  (48, 9, 34, 'GG-GPU-4070TIS', 48500.00, 'active', '2026-08-03 12:00:00'),
  (49, 14, 34, 'FR-GPU-4070TIS', 47900.00, 'active', '2026-08-03 12:05:00'),
  (50, 9, 35, 'GG-GPU-4060TI', 23500.00, 'active', '2026-08-03 12:10:00'),
  (51, 14, 35, 'FR-GPU-4060TI', 23200.00, 'active', '2026-08-03 12:15:00'),
  (52, 9, 36, 'GG-GPU-7700XT', 26900.00, 'active', '2026-08-03 12:20:00'),
  (53, 3, 36, 'CZ-GPU-7700XT', 27200.00, 'active', '2026-08-03 12:25:00'),
  (54, 9, 37, 'GG-GPU-7900GRE', 33900.00, 'active', '2026-08-03 12:30:00'),
  (55, 14, 38, 'FR-GPU-5080', 69900.00, 'active', '2026-08-03 12:35:00'),
  (56, 9, 38, 'GG-GPU-5080', 70500.00, 'active', '2026-08-03 12:40:00'),
  (57, 10, 39, 'PTS-GPU-5090FE', 129000.00, 'active', '2026-08-03 12:45:00'),
  (58, 11, 40, 'AX-MOBO-B650EF', 16500.00, 'active', '2026-08-03 13:00:00'),
  (59, 13, 40, 'MT-MOBO-B650EF', 16800.00, 'active', '2026-08-03 13:05:00'),
  (60, 11, 41, 'AX-MOBO-B760TOM', 12900.00, 'active', '2026-08-03 13:10:00'),
  (61, 12, 42, 'VE-RAM-FURY32', 6900.00, 'active', '2026-08-03 13:15:00'),
  (62, 8, 42, 'NGC-RAM-FURY32', 7100.00, 'active', '2026-08-03 13:20:00'),
  (63, 12, 43, 'VE-RAM-VENG32', 7450.00, 'active', '2026-08-03 13:25:00'),
  (64, 13, 44, 'MT-SSD-SN850X2T', 11200.00, 'active', '2026-08-03 13:30:00'),
  (65, 4, 44, 'SH-SSD-SN850X2T', 11500.00, 'active', '2026-08-03 13:35:00'),
  (66, 12, 45, 'VE-PSU-GX750', 6800.00, 'active', '2026-08-03 13:40:00'),
  (67, 5, 45, 'NTP-PSU-GX750', 6950.00, 'active', '2026-08-03 13:45:00'),
  (68, 6, 46, 'CC-COOL-NHD15', 6200.00, 'active', '2026-08-03 13:50:00'),
  (69, 11, 46, 'AX-COOL-NHD15', 6350.00, 'active', '2026-08-03 13:55:00'),
  (70, 12, 47, 'VE-CASE-NORTH', 8900.00, 'active', '2026-08-03 14:00:00'),
  (71, 13, 47, 'MT-CASE-NORTH', 9150.00, 'active', '2026-08-03 14:05:00'),
  (72, 14, 48, 'FR-MON-XG27ACS', 19500.00, 'active', '2026-08-03 14:10:00'),
  (73, 3, 48, 'CZ-MON-XG27ACS', 19900.00, 'active', '2026-08-03 14:15:00'),
  (74, 13, 49, 'MT-KBD-GPROXTKL', 9400.00, 'active', '2026-08-03 14:20:00'),
  (75, 14, 50, 'FR-HDS-CLOUD3W', 8500.00, 'active', '2026-08-03 14:25:00'),
  (76, 13, 14, 'MT-SSD-990PRO', 7750.00, 'active', '2026-08-03 14:30:00'),
  (77, 10, 15, 'PTS-PSU-RM850E', 6350.00, 'active', '2026-08-03 14:35:00'),
  (78, 12, 49, 'VE-KBD-GPROXTKL', 9600.00, 'inactive', '2026-08-03 14:40:00'),
  (79, 15, 5, 'LP-CPU-5600', 5950.00, 'active', '2026-08-03 14:45:00'),
  (80, 15, 33, 'LP-CPU-12400F', 6500.00, 'discontinued', '2026-08-03 14:50:00')
ON DUPLICATE KEY UPDATE
  price = VALUES(price),
  listing_status = VALUES(listing_status);

INSERT INTO Inventory (vendor_product_id, quantity_on_hand, low_stock_threshold) VALUES
  (1, 0, 5), (2, 0, 5), (3, 0, 5), (4, 0, 5), (5, 0, 5), (6, 0, 3),
  (7, 0, 5), (8, 0, 5), (9, 0, 5), (10, 0, 5), (11, 0, 5), (12, 0, 5),
  (13, 0, 5), (14, 0, 5), (15, 0, 10), (16, 0, 5), (17, 0, 5), (18, 0, 5),
  (19, 0, 5), (20, 0, 5), (21, 0, 3), (22, 0, 5), (23, 0, 5), (24, 0, 5),
  (25, 0, 5), (26, 0, 5), (27, 0, 3), (28, 0, 4), (29, 0, 5), (30, 0, 5),
  (31, 0, 5), (32, 0, 2), (33, 0, 2), (34, 0, 3), (35, 0, 4), (36, 0, 5),
  (37, 0, 4),
  (38, 0, 4),
  (39, 0, 3),
  (40, 0, 3),
  (41, 0, 3),
  (42, 0, 4),
  (43, 0, 4),
  (44, 0, 5),
  (45, 0, 5),
  (46, 0, 6),
  (47, 0, 6),
  (48, 0, 3),
  (49, 0, 3),
  (50, 0, 5),
  (51, 0, 5),
  (52, 0, 4),
  (53, 0, 4),
  (54, 0, 3),
  (55, 0, 2),
  (56, 0, 2),
  (57, 0, 2),
  (58, 0, 4),
  (59, 0, 4),
  (60, 0, 4),
  (61, 0, 6),
  (62, 0, 6),
  (63, 0, 5),
  (64, 0, 5),
  (65, 0, 5),
  (66, 0, 5),
  (67, 0, 5),
  (68, 0, 4),
  (69, 0, 4),
  (70, 0, 4),
  (71, 0, 4),
  (72, 0, 3),
  (73, 0, 3),
  (74, 0, 4),
  (75, 0, 4),
  (76, 0, 5),
  (77, 0, 5),
  (78, 0, 4),
  (79, 0, 5),
  (80, 0, 5)
ON DUPLICATE KEY UPDATE
  low_stock_threshold = VALUES(low_stock_threshold);

-- Initial restocks (1-36 baseline + 37-80 expanded), inserted idempotently
INSERT INTO Inventory_Transactions (inventory_transaction_id, vendor_product_id, transaction_type, quantity_change, reason, transaction_date)
SELECT inventory_transaction_id, vendor_product_id, transaction_type, quantity_change, reason, transaction_date
FROM (
  SELECT '1' AS inventory_transaction_id, '1' AS vendor_product_id, 'restock' AS transaction_type, '10' AS quantity_change, 'Initial stock' AS reason, '2026-08-01 08:00:00' AS transaction_date
  UNION ALL
  SELECT '2', '2', 'restock', '6', 'Initial stock', '2026-08-01 08:01:00'
  UNION ALL
  SELECT '3', '3', 'restock', '8', 'Initial stock', '2026-08-01 08:02:00'
  UNION ALL
  SELECT '4', '4', 'restock', '6', 'Initial stock', '2026-08-01 08:03:00'
  UNION ALL
  SELECT '5', '5', 'restock', '4', 'Initial stock', '2026-08-01 08:04:00'
  UNION ALL
  SELECT '6', '6', 'restock', '10', 'Initial stock', '2026-08-01 08:05:00'
  UNION ALL
  SELECT '7', '7', 'restock', '12', 'Initial stock', '2026-08-01 08:06:00'
  UNION ALL
  SELECT '8', '8', 'restock', '15', 'Initial stock', '2026-08-01 09:00:00'
  UNION ALL
  SELECT '9', '9', 'restock', '8', 'Initial stock', '2026-08-01 09:01:00'
  UNION ALL
  SELECT '10', '10', 'restock', '6', 'Initial stock', '2026-08-01 09:02:00'
  UNION ALL
  SELECT '11', '11', 'restock', '20', 'Initial stock', '2026-08-01 09:03:00'
  UNION ALL
  SELECT '12', '12', 'restock', '4', 'Initial stock', '2026-08-01 09:04:00'
  UNION ALL
  SELECT '13', '13', 'restock', '5', 'Initial stock', '2026-08-01 09:05:00'
  UNION ALL
  SELECT '14', '14', 'restock', '8', 'Initial stock', '2026-08-01 09:06:00'
  UNION ALL
  SELECT '15', '15', 'restock', '30', 'Initial stock', '2026-08-01 09:07:00'
  UNION ALL
  SELECT '16', '16', 'restock', '4', 'Initial stock', '2026-08-01 10:00:00'
  UNION ALL
  SELECT '17', '17', 'restock', '4', 'Initial stock', '2026-08-01 10:01:00'
  UNION ALL
  SELECT '18', '18', 'restock', '1', 'Initial stock', '2026-08-01 10:02:00'
  UNION ALL
  SELECT '19', '19', 'restock', '6', 'Initial stock', '2026-08-01 10:03:00'
  UNION ALL
  SELECT '20', '20', 'restock', '5', 'Initial stock', '2026-08-01 10:04:00'
  UNION ALL
  SELECT '21', '21', 'restock', '6', 'Initial stock', '2026-08-01 10:05:00'
  UNION ALL
  SELECT '22', '22', 'restock', '8', 'Initial stock', '2026-08-01 10:06:00'
  UNION ALL
  SELECT '23', '23', 'restock', '2', 'Initial stock', '2026-08-01 10:07:00'
  UNION ALL
  SELECT '24', '24', 'restock', '10', 'Initial stock', '2026-08-04 08:00:00'
  UNION ALL
  SELECT '25', '25', 'restock', '6', 'Initial stock', '2026-08-04 08:01:00'
  UNION ALL
  SELECT '26', '26', 'restock', '8', 'Initial stock', '2026-08-04 08:02:00'
  UNION ALL
  SELECT '27', '27', 'restock', '3', 'Initial stock', '2026-08-04 08:03:00'
  UNION ALL
  SELECT '28', '28', 'restock', '4', 'Initial stock', '2026-08-04 08:04:00'
  UNION ALL
  SELECT '29', '29', 'restock', '6', 'Initial stock', '2026-08-04 08:05:00'
  UNION ALL
  SELECT '30', '30', 'restock', '12', 'Initial stock', '2026-08-04 08:06:00'
  UNION ALL
  SELECT '31', '31', 'restock', '10', 'Initial stock', '2026-08-04 08:07:00'
  UNION ALL
  SELECT '32', '32', 'restock', '2', 'Initial stock', '2026-08-04 08:08:00'
  UNION ALL
  SELECT '33', '33', 'restock', '2', 'Initial stock', '2026-08-04 08:09:00'
  UNION ALL
  SELECT '34', '34', 'restock', '3', 'Initial stock', '2026-08-04 08:10:00'
  UNION ALL
  SELECT '35', '35', 'restock', '4', 'Initial stock', '2026-08-04 08:11:00'
  UNION ALL
  SELECT '36', '36', 'restock', '8', 'Initial stock', '2026-08-04 08:12:00'
  UNION ALL
  SELECT '66', '37', 'restock', '18', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '67', '38', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '68', '39', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '69', '40', 'restock', '8', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '70', '41', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '71', '42', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '72', '43', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '73', '44', 'restock', '16', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '74', '45', 'restock', '15', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '75', '46', 'restock', '20', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '76', '47', 'restock', '18', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '77', '48', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '78', '49', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '79', '50', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '80', '51', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '81', '52', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '82', '53', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '83', '54', 'restock', '9', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '84', '55', 'restock', '6', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '85', '56', 'restock', '5', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '86', '57', 'restock', '4', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '87', '58', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '88', '59', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '89', '60', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '90', '61', 'restock', '22', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '91', '62', 'restock', '18', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '92', '63', 'restock', '16', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '93', '64', 'restock', '18', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '94', '65', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '95', '66', 'restock', '16', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '96', '67', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '97', '68', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '98', '69', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '99', '70', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '100', '71', 'restock', '10', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '101', '72', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '102', '73', 'restock', '8', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '103', '74', 'restock', '12', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '104', '75', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '105', '76', 'restock', '16', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '106', '77', 'restock', '14', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '107', '78', 'restock', '5', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '108', '79', 'restock', '7', 'Initial stock', '2026-08-04 08:30:00'
  UNION ALL
  SELECT '109', '80', 'restock', '3', 'Initial stock', '2026-08-04 08:30:00'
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

SELECT (SELECT COUNT(*) FROM Vendor_Products)        AS listings,
       (SELECT COUNT(*) FROM Inventory)              AS inventory_rows,
       (SELECT COUNT(*) FROM Inventory_Transactions) AS transactions;
