/*
    File: database/02_sample_data/parts/04_products_and_specs.sql
    Tables: Products, CPU_Specifications, GPU_Specifications
    Description: 50 products (16 CPUs, 16 GPUs, 18 other components/peripherals)
                 with structured CPU and GPU specifications. Product 27 stays
                 unlisted for safe DELETE demos.
    Prerequisite: 02_categories.sql loaded.
*/

USE pckal_db;

INSERT INTO Products (product_id, category_id, product_name, brand, model_number, variant, description, created_at) VALUES
  (1,  2,  'AMD Ryzen 5 7600X Processor',               'AMD',             '7600X',          NULL,           '6-core, 12-thread AM5 desktop processor.',                        '2026-07-20 09:00:00'),
  (2,  2,  'AMD Ryzen 7 7800X3D Processor',             'AMD',             '7800X3D',        NULL,           '8-core AM5 processor with 3D V-Cache for gaming.',                '2026-07-20 09:05:00'),
  (3,  2,  'Intel Core i5-13600K Processor',            'Intel',           'i5-13600K',      NULL,           '14-core (6P+8E) LGA1700 unlocked processor.',                     '2026-07-20 09:10:00'),
  (4,  2,  'Intel Core i7-14700K Processor',            'Intel',           'i7-14700K',      NULL,           '20-core (8P+12E) LGA1700 unlocked processor.',                    '2026-07-20 09:15:00'),
  (5,  2,  'AMD Ryzen 5 5600 Processor',                'AMD',             '5600',           NULL,           '6-core, 12-thread AM4 processor for budget builds.',              '2026-07-20 09:20:00'),
  (6,  3,  'MSI GeForce RTX 4060 Ventus 2X 8GB',        'MSI',             NULL,             NULL,           'Compact dual-fan 8GB graphics card for 1080p gaming.',            '2026-07-21 10:00:00'),
  (7,  3,  'ASUS Dual GeForce RTX 4070 Super 12GB',     'ASUS',            NULL,             NULL,           '12GB GDDR6X graphics card for 1440p gaming.',                     '2026-07-21 10:05:00'),
  (8,  3,  'Sapphire Pulse Radeon RX 7800 XT 16GB',     'Sapphire',        NULL,             NULL,           '16GB GDDR6 graphics card for high-refresh 1440p gaming.',         '2026-07-21 10:10:00'),
  (9,  3,  'XFX Speedster SWFT 210 Radeon RX 7600 8GB', 'XFX',             NULL,             NULL,           'Entry-level 8GB graphics card for 1080p gaming.',                 '2026-07-21 10:15:00'),
  (10, 3,  'ASRock Challenger Arc A750 8GB',            'ASRock',          NULL,             NULL,           '8GB graphics card with PCIe 4.0 interface.',                      '2026-07-21 10:20:00'),
  (11, 5,  'LG UltraGear 27-inch QHD 165Hz Monitor',    'LG',              '27GP850-B',      NULL,           '27-inch QHD IPS gaming monitor, 165Hz.',                          '2026-07-22 11:00:00'),
  (12, 6,  'Keychron K2 Wireless Mechanical Keyboard',  'Keychron',        NULL,             NULL,           'Compact 75% wireless mechanical keyboard.',                       '2026-07-22 11:05:00'),
  (13, 7,  'Logitech G102 Gaming Mouse',                'Logitech',        'G102',           NULL,           'Wired gaming mouse with 8,000 DPI sensor.',                       '2026-07-22 11:10:00'),
  (14, 8,  'Samsung 990 PRO 1TB NVMe SSD',              'Samsung',         '990 PRO 1TB',    NULL,           '1TB NVMe M.2 solid-state drive for desktop storage.',             '2026-07-23 09:00:00'),
  (15, 9,  'Corsair RM850e 850W Power Supply',          'Corsair',         'RM850e',         NULL,           '850W modular power supply for desktop PC builds.',                '2026-07-23 09:05:00'),
  (16, 10, 'DeepCool AK620 CPU Air Cooler',             'DeepCool',        'AK620',          NULL,           'Dual-tower air cooler for compatible desktop processors.',        '2026-07-23 09:10:00'),
  (17, 2,  'AMD Ryzen 9 7950X Processor',               'AMD',             '7950X',          NULL,           '16-core, 32-thread AM5 desktop processor.',                       '2026-07-24 09:00:00'),
  (18, 2,  'AMD Ryzen 9 7900X Processor',               'AMD',             '7900X',          NULL,           '12-core, 24-thread AM5 desktop processor.',                       '2026-07-24 09:05:00'),
  (19, 2,  'AMD Ryzen 7 7700 Processor',                'AMD',             '7700',           NULL,           '8-core, 16-thread AM5 desktop processor.',                        '2026-07-24 09:10:00'),
  (20, 2,  'AMD Ryzen 5 7600 Processor',                'AMD',             '7600',           NULL,           '6-core, 12-thread AM5 desktop processor.',                        '2026-07-24 09:15:00'),
  (21, 2,  'Intel Core i5-14400F Processor',            'Intel',           'i5-14400F',      NULL,           '10-core (6P+4E), 16-thread LGA1700 desktop processor.',           '2026-07-24 09:20:00'),
  (22, 3,  'NVIDIA GeForce RTX 4080 SUPER 16GB',        'NVIDIA',          'RTX 4080 SUPER', NULL,           '16GB GDDR6X graphics card for high-end gaming and creation.',     '2026-07-24 10:00:00'),
  (23, 3,  'NVIDIA GeForce RTX 4090 24GB',              'NVIDIA',          'RTX 4090',       NULL,           '24GB GDDR6X graphics card for demanding workloads.',              '2026-07-24 10:05:00'),
  (24, 3,  'AMD Radeon RX 7900 XTX 24GB',               'AMD',             'RX 7900 XTX',    NULL,           '24GB GDDR6 graphics card for high-end gaming.',                   '2026-07-24 10:10:00'),
  (25, 3,  'AMD Radeon RX 7900 XT 20GB',                'AMD',             'RX 7900 XT',     NULL,           '20GB GDDR6 graphics card for enthusiast gaming.',                 '2026-07-24 10:15:00'),
  (26, 3,  'Intel Arc B580 12GB Graphics Card',         'Intel',           'Arc B580',       NULL,           '12GB GDDR6 graphics card for modern gaming systems.',             '2026-07-24 10:20:00'),
  (27, 8,  'SanDisk Ultra USB 3.0 Flash Drive 64GB',    'SanDisk',         'Ultra 64GB',     NULL,           'Portable 64GB USB 3.0 flash drive for file storage and transfer.','2026-07-25 09:00:00'),
  (28, 2,  'AMD Ryzen 7 9800X3D Processor',             'AMD',             '9800X3D',        'Boxed WOF',    'Zen 5 8-core AM5 processor with second-gen 3D V-Cache.',         '2026-07-26 09:00:00'),
  (29, 2,  'AMD Ryzen 9 9950X Processor',               'AMD',             '9950X',          'Boxed WOF',    '16-core, 32-thread Zen 5 workstation and gaming processor.',      '2026-07-26 09:05:00'),
  (30, 2,  'Intel Core i9-14900K Processor',            'Intel',           'i9-14900K',      'Unlocked',     '24-core (8P+16E), 32-thread flagship LGA1700 processor.',         '2026-07-26 09:10:00'),
  (31, 2,  'Intel Core Ultra 7 265K Processor',         'Intel',           '265K',           'Boxed',        '20-core, 20-thread Arrow Lake LGA1851 desktop processor.',        '2026-07-26 09:15:00'),
  (32, 2,  'AMD Ryzen 7 5700X3D Processor',             'AMD',             '5700X3D',        NULL,           '8-core AM4 upgrade processor with 96MB L3 3D V-Cache.',           '2026-07-26 09:20:00'),
  (33, 2,  'Intel Core i5-12400F Processor',            'Intel',           'i5-12400F',      NULL,           '6-core, 12-thread Alder Lake value gaming processor.',            '2026-07-26 09:25:00'),
  (34, 3,  'ASUS TUF Gaming GeForce RTX 4070 Ti SUPER 16GB','ASUS',        'TUF-RTX4070TIS', 'OC Edition',   '16GB GDDR6X triple-fan graphics card for 1440p/4K gaming.',       '2026-07-27 10:00:00'),
  (35, 3,  'Gigabyte WindForce GeForce RTX 4060 Ti 8GB','Gigabyte',        'GV-N406TWF2OC',  '8GB OC',       'Dual-fan 8GB GDDR6 graphics card for high-FPS 1080p builds.',     '2026-07-27 10:05:00'),
  (36, 3,  'PowerColor Hellhound Radeon RX 7700 XT 12GB','PowerColor',     'RX7700XT-12G-L', 'Hellhound',    '12GB GDDR6 graphics card tuned for 1440p gaming.',                '2026-07-27 10:10:00'),
  (37, 3,  'Sapphire Nitro+ Radeon RX 7900 GRE 16GB',   'Sapphire',        '11325-02-20G',   'Nitro+',       '16GB GDDR6 triple-fan enthusiast Radeon graphics card.',          '2026-07-27 10:15:00'),
  (38, 3,  'ZOTAC Gaming GeForce RTX 5080 AMP 16GB',    'ZOTAC',           'ZT-B50800F-10P', 'AMP Extreme',  '16GB GDDR7 PCIe 5.0 graphics card for 4K ray-traced gaming.',     '2026-07-27 10:20:00'),
  (39, 3,  'NVIDIA GeForce RTX 5090 Founders 32GB',     'NVIDIA',          'RTX 5090 FE',    'Founders',     '32GB GDDR7 flagship PCIe 5.0 GPU for AI and 4K workloads.',       '2026-07-27 10:25:00'),
  (40, 11, 'ASUS ROG STRIX B650E-F GAMING WIFI',        'ASUS',            'ROG-STRIX-B650E-F','ATX AM5',    'AM5 ATX motherboard with PCIe 5.0, Wi-Fi 6E, and DDR5 support.',  '2026-07-28 09:00:00'),
  (41, 11, 'MSI MAG B760 TOMAHAWK WIFI',                'MSI',             'MAG-B760-TOMAHAWK','ATX LGA1700','LGA1700 ATX motherboard with 12+1+1 power delivery and Wi-Fi 6E.', '2026-07-28 09:05:00'),
  (42, 12, 'Kingston FURY Beast 32GB (2x16GB) DDR5-6000','Kingston',       'KF560C30BBK2-32','CL30 EXPO',    '32GB dual-channel DDR5-6000 CL30 desktop memory kit.',            '2026-07-28 09:10:00'),
  (43, 12, 'Corsair Vengeance RGB 32GB DDR5-6000',      'Corsair',         'CMH32GX5M2B6000Z30','CL30 Black','32GB (2x16GB) DDR5-6000 low-latency RGB memory kit.',             '2026-07-28 09:15:00'),
  (44, 8,  'WD Black SN850X 2TB NVMe SSD',              'Western Digital', 'WDS200T2X0E',    '2TB M.2',      '2TB PCIe Gen4 M.2 NVMe SSD up to 7,300 MB/s read speed.',         '2026-07-28 09:20:00'),
  (45, 9,  'Seasonic Focus GX-750 ATX 3.0 750W',        'Seasonic',        'SSR-750FX3',     '80+ Gold',     '750W 80+ Gold fully modular ATX 3.0 power supply.',               '2026-07-28 09:25:00'),
  (46, 10, 'Noctua NH-D15 chromax.black Dual-Tower',    'Noctua',          'NH-D15-CH-BK',   'chromax.black','Flagship dual-tower 140mm CPU cooler in matte black.',            '2026-07-28 09:30:00'),
  (47, 13, 'Fractal Design North Charcoal Mid-Tower',   'Fractal Design',  'FD-C-NOR1C-01',  'Mesh Black',   'Airflow mid-tower ATX case with walnut front slats.',             '2026-07-28 09:35:00'),
  (48, 5,  'ASUS ROG Strix XG27ACS 27-inch QHD 180Hz',  'ASUS',            'XG27ACS',        'Fast IPS',     '27-inch 2560x1440 Fast IPS gaming monitor, 180Hz, USB-C.',        '2026-07-28 09:40:00'),
  (49, 6,  'Logitech G Pro X TKL Lightspeed Keyboard',  'Logitech',        '920-012127',     'Tactile Black','Tenkeyless wireless mechanical esports keyboard.',                '2026-07-28 09:45:00'),
  (50, 14, 'HyperX Cloud III Wireless Gaming Headset',  'HyperX',          '77Z45AA',        'Black/Red',    '2.4GHz wireless gaming headset with 120-hour battery life.',      '2026-07-28 09:50:00')
ON DUPLICATE KEY UPDATE
  category_id = VALUES(category_id),
  product_name = VALUES(product_name),
  brand = VALUES(brand),
  model_number = VALUES(model_number),
  variant = VALUES(variant),
  description = VALUES(description);

INSERT INTO CPU_Specifications (product_id, socket_type, core_count, thread_count, base_clock_ghz, boost_clock_ghz, tdp_watts) VALUES
  (1,  'AM5',     6,  12, 4.70, 5.30, 105),
  (2,  'AM5',     8,  16, 4.20, 5.00, 120),
  (3,  'LGA1700', 14, 20, 3.50, 5.10, 125),
  (4,  'LGA1700', 20, 28, 3.40, 5.60, 125),
  (5,  'AM4',     6,  12, 3.50, 4.40, 65),
  (17, 'AM5',     16, 32, 4.50, 5.70, 170),
  (18, 'AM5',     12, 24, 4.70, 5.60, 170),
  (19, 'AM5',     8,  16, 3.80, 5.30, 65),
  (20, 'AM5',     6,  12, 3.80, 5.10, 65),
  (21, 'LGA1700', 10, 16, 2.50, 4.70, 65),
  (28, 'AM5',     8,  16, 4.70, 5.20, 120),
  (29, 'AM5',     16, 32, 4.30, 5.70, 170),
  (30, 'LGA1700', 24, 32, 3.20, 6.00, 125),
  (31, 'LGA1851', 20, 20, 3.90, 5.50, 125),
  (32, 'AM4',     8,  16, 3.00, 4.10, 105),
  (33, 'LGA1700', 6,  12, 2.50, 4.40, 65)
ON DUPLICATE KEY UPDATE
  socket_type = VALUES(socket_type),
  core_count = VALUES(core_count),
  thread_count = VALUES(thread_count),
  base_clock_ghz = VALUES(base_clock_ghz),
  boost_clock_ghz = VALUES(boost_clock_ghz),
  tdp_watts = VALUES(tdp_watts);

INSERT INTO GPU_Specifications (product_id, chipset, vram_capacity_gb, memory_type, interface, tdp_watts) VALUES
  (6,  'RTX 4060',          8,  'GDDR6',  'PCIe 4.0 x8',  115),
  (7,  'RTX 4070 Super',    12, 'GDDR6X', 'PCIe 4.0 x16', 220),
  (8,  'RX 7800 XT',        16, 'GDDR6',  'PCIe 4.0 x16', 263),
  (9,  'RX 7600',           8,  'GDDR6',  'PCIe 4.0 x8',  165),
  (10, 'Arc A750',          8,  'GDDR6',  'PCIe 4.0 x16', NULL),
  (22, 'RTX 4080 SUPER',    16, 'GDDR6X', 'PCIe 4.0 x16', 320),
  (23, 'RTX 4090',          24, 'GDDR6X', 'PCIe 4.0 x16', 450),
  (24, 'RX 7900 XTX',       24, 'GDDR6',  'PCIe 4.0 x16', 355),
  (25, 'RX 7900 XT',        20, 'GDDR6',  'PCIe 4.0 x16', 315),
  (26, 'Arc B580',          12, 'GDDR6',  'PCIe 4.0 x8',  190),
  (34, 'RTX 4070 Ti SUPER', 16, 'GDDR6X', 'PCIe 4.0 x16', 285),
  (35, 'RTX 4060 Ti',       8,  'GDDR6',  'PCIe 4.0 x8',  160),
  (36, 'RX 7700 XT',        12, 'GDDR6',  'PCIe 4.0 x16', 245),
  (37, 'RX 7900 GRE',       16, 'GDDR6',  'PCIe 4.0 x16', 260),
  (38, 'RTX 5080',          16, 'GDDR7',  'PCIe 5.0 x16', 360),
  (39, 'RTX 5090',          32, 'GDDR7',  'PCIe 5.0 x16', 575)
ON DUPLICATE KEY UPDATE
  chipset = VALUES(chipset),
  vram_capacity_gb = VALUES(vram_capacity_gb),
  memory_type = VALUES(memory_type),
  interface = VALUES(interface),
  tdp_watts = VALUES(tdp_watts);

SELECT (SELECT COUNT(*) FROM Products)           AS products_count,
       (SELECT COUNT(*) FROM CPU_Specifications) AS cpu_specs,
       (SELECT COUNT(*) FROM GPU_Specifications) AS gpu_specs;
