/*
    File: database/02_sample_data/parts/02_categories.sql
    Table: Categories
    Description: Inserts product categories (14 total: 2 top-level parents and
                 12 child categories). Parent categories are inserted before
                 their children. Idempotent via ON DUPLICATE KEY UPDATE.
    Prerequisite Parent Tables: None
*/

USE pckal_db;

-- 1) Top-level (parent) categories
INSERT INTO Categories (category_id, category_name, parent_category_id, description) VALUES
    (1, 'PC Components', NULL, 'Internal parts used to build or upgrade a desktop PC.'),
    (4, 'Peripherals',   NULL, 'External devices used with a computer.')
ON DUPLICATE KEY UPDATE
    parent_category_id = VALUES(parent_category_id),
    description = VALUES(description);

-- 2) Child categories under PC Components
INSERT INTO Categories (category_id, category_name, parent_category_id, description) VALUES
    (2,  'CPUs',           1, 'Desktop processors with socket, core, and clock specifications.'),
    (3,  'GPUs',           1, 'Graphics cards with chipset, VRAM, and interface specifications.'),
    (8,  'Storage',        1, 'Internal storage devices such as solid-state drives.'),
    (9,  'Power Supplies', 1, 'Power supply units for desktop computer systems.'),
    (10, 'Cooling',        1, 'Air and liquid cooling components for computer systems.'),
    (11, 'Motherboards',   1, 'ATX, micro-ATX, and mini-ITX desktop motherboards.'),
    (12, 'Memory (RAM)',   1, 'DDR4 and DDR5 desktop memory kits.'),
    (13, 'PC Cases',       1, 'Mid-tower, full-tower, and small-form-factor desktop chassis.')
ON DUPLICATE KEY UPDATE
    parent_category_id = VALUES(parent_category_id),
    description = VALUES(description);

-- 3) Child categories under Peripherals
INSERT INTO Categories (category_id, category_name, parent_category_id, description) VALUES
    (5,  'Monitors',         4, 'Computer displays for work and gaming.'),
    (6,  'Keyboards',        4, 'Wired and wireless keyboards.'),
    (7,  'Mice',             4, 'Wired and wireless mice.'),
    (14, 'Headsets & Audio', 4, 'Gaming headsets and desktop audio peripherals.')
ON DUPLICATE KEY UPDATE
    parent_category_id = VALUES(parent_category_id),
    description = VALUES(description);

SELECT COUNT(*) AS categories_count FROM Categories;
