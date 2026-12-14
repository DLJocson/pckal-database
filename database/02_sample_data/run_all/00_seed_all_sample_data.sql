/*
    PCKAL: Run-all sample-data seed script (Expanded Idempotent Dev/Test Dataset)
    Target: MySQL 8.0.16+
    WARNING: FOR DISPOSABLE DEVELOPMENT AND TEST DATABASES ONLY.
             NEVER EXECUTE AGAINST PRODUCTION OR USER-DATA DATABASES.
    Prerequisite: all 20 finalized schema tables and 3 triggers must exist in pckal_db.

    HOW TO USE:
    1. Confirm the target database is a disposable development/test pckal_db instance.
    2. Execute this entire file once (or re-run safely — all inserts are idempotent).
    3. Verify with database/02_sample_data/verification/01_verify_row_counts.sql and
       02_verify_referential_integrity.sql.
*/

USE pckal_db;

-- ========================================================================
-- BEGIN INCLUDED FILE: 01_roles.sql
-- ========================================================================
/*
    File: database/02_sample_data/parts/01_roles.sql
    Table: Roles
    Description: Inserts the three application-level roles defined by the
                 finalized schema. This reference table intentionally has
                 three rows: customer, vendor, and administrator.
    Prerequisite Parent Tables: None
*/

USE pckal_db;

INSERT INTO Roles (role_id, role_name, description) VALUES
    (1, 'customer',      'Browses the catalog, manages a cart, places orders, and writes reviews.'),
    (2, 'vendor',        'Owns a storefront, manages listings and inventory, and fulfills vendor suborders.'),
    (3, 'administrator', 'Marketplace moderation and management (accounts, catalog, disputes).')
ON DUPLICATE KEY UPDATE
    description = VALUES(description);

SELECT role_id, role_name FROM Roles ORDER BY role_id;


-- ========================================================================
-- BEGIN INCLUDED FILE: 02_categories.sql
-- ========================================================================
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


-- ========================================================================
-- BEGIN INCLUDED FILE: 03_users_and_vendors.sql
-- ========================================================================
/*
    File: database/02_sample_data/parts/03_users_and_vendors.sql
    Tables: Users, User_Roles, Vendors
    Description: 48 synthetic user accounts (1 administrator, 15 vendor owners,
                 32 customer-only accounts; 3 vendor owners also hold the
                 customer role -> 52 User_Roles), and 15 vendor storefronts.
                 Baseline accounts 1-19 retain their test password hash; new
                 synthetic accounts 20-48 use unique non-shared synthetic hashes.
    Prerequisite: 01_roles.sql loaded.
*/

USE pckal_db;

INSERT INTO Users (user_id, username, email, password_hash, full_name, phone_number, default_shipping_address, account_status, created_at) VALUES
  (1,  'admin_marco',       'marco.villanueva@pckal.example',     '$2y$10$76IW6NSw.hwp82rgFU.Cx.cLeicR6EZlAWJmmjotUrYJk4MpYiMvq', 'Marco Villanueva',  '09170000001', NULL, 'active',      '2026-07-01 08:00:00'),
  (2,  'pixelforge_rina',   'rina.castillo@pixelforge.example',   '$2y$10$4tiBdBJ.oPH30ZXqT2Ar7uctw7oztco/dfddtQJIBNhpFb4tnz3ny', 'Rina Castillo',     '09170000002', NULL, 'active',      '2026-07-02 09:00:00'),
  (3,  'bytebazaar_ken',    'ken.aquino@bytebazaar.example',      '$2y$10$KG2wObLj34xNAh5Of.3CIO2cS4/ifWdU.VS1t3UHf6nvCccC3lD0W', 'Ken Aquino',        '09170000003', NULL, 'active',      '2026-07-02 09:30:00'),
  (4,  'corezone_lia',      'lia.navarro@corezone.example',       '$2y$10$h.ZRQZsS04oWG8hNuFHvKOk2H2WYoa7bSzvQEzG3ZXqLF.4ey2E2K', 'Lia Navarro',       NULL,          NULL, 'active',      '2026-07-03 10:00:00'),
  (5,  'juan_dc',           'juan.delacruz@mail.example',         '$2y$10$KzZT8fMVNMyvAy/5NhMheOcv.T7umXGjr/W2gwAzQjowX/y71KqRm', 'Juan dela Cruz',    '09180000005', NULL, 'active',      '2026-07-10 14:20:00'),
  (6,  'maria_s',           'maria.santos@mail.example',          '$2y$10$tQ.JD0DJEF0MPivm/ivVsuMeqPRoSd/m0haPimTQ67iPKG1tr3Xdy', 'Maria Santos',      '09180000006', NULL, 'active',      '2026-07-12 11:05:00'),
  (7,  'paolo_r',           'paolo.reyes@mail.example',           '$2y$10$HG8z1UJW5qjCzlrBTjtVmuW1YPvdHvhgvJ4uz3s892UCSWa5sMMF2', 'Paolo Reyes',       '09180000007', NULL, 'active',      '2026-07-15 16:40:00'),
  (8,  'angela_t',          'angela.tan@mail.example',            '$2y$10$lQfxUxJ7xE1aC19vxPl8CuzEyr88S/NPAD9LGqo/6QWOeFVGKPcRa', 'Angela Tan',        '09180000008', NULL, 'active',      '2026-07-20 13:10:00'),
  (9,  'miguel_r',          'miguel.ramos@mail.example',          '$2y$10$nydxqBLkMlwP108wv8Uot.5qOC4SvcBpqBDOs44WtYbO7IUd2yH4O', 'Miguel Ramos',      NULL,          NULL, 'active',      '2026-08-01 09:15:00'),
  (10, 'sofia_m',           'sofia.mendoza@mail.example',         '$2y$10$3Kz1V4TAIKucDLP8qvvhkuGonOBSnuPf8jmI4Sww3B3Nrk8fqBFBq', 'Sofia Mendoza',     '09180000010', NULL, 'active',      '2026-08-03 18:00:00'),
  (11, 'carlo_b',           'carlo.bautista@mail.example',        '$2y$10$8HLlCITUNCoatMO/so7JF.osZILEGZblS1F3iqCzgkCfU/ZA4f8yC', 'Carlo Bautista',    '09180000011', NULL, 'suspended',   '2026-08-10 12:00:00'),
  (12, 'dina_f',            'dina.flores@mail.example',           '$2y$10$lptYYOxZ/4iwn4vQtzUgMOvvX1tTTQSHckku8Mh2EZTr0MH5gnIPq', 'Dina Flores',       NULL,          NULL, 'deactivated', '2026-08-12 15:30:00'),
  (13, 'siliconhub_eli',    'eli.morales@siliconhub.example',     '$2y$10$Or8yrM4bIRTtwOTdTiGC2eVMm9wWru4m..GMXtIeWiEp6ApZno3ii', 'Eli Morales',       '09190000013', NULL, 'active',      '2026-07-28 09:00:00'),
  (14, 'nexatech_ana',      'ana.garcia@nexatech.example',        '$2y$10$D0fp3.8vO9mgOVo.Q2Zb0uG0sTJe7U54Yo524qpg6mHFTO4sgHmoO', 'Ana Garcia',        '09190000014', NULL, 'active',      '2026-07-28 09:30:00'),
  (15, 'circuitcentral_noel','noel.ramos@circuitcentral.example', '$2y$10$/OO5suEoP5m4QOatJoVvEOJmWFcHuITZogAMDM7FHdO33fEU1ex/K', 'Noel Ramos',        '09190000015', NULL, 'active',      '2026-07-28 10:00:00'),
  (16, 'byteworks_mia',     'mia.reyes@byteworks.example',        '$2y$10$BYeu3CiobjLWG2HeEp15SuvBW9RUZGmgTdhuoBlkRiz9ESEa6NLoG', 'Mia Reyes',         '09190000016', NULL, 'active',      '2026-07-29 09:00:00'),
  (17, 'nextgen_jules',     'jules.lim@nextgen.example',          '$2y$10$zNx4hw7zjdLSHyEY7dgaTu/YKpTv09r7nsjNwc8DBtu.mvanqjLgK', 'Jules Lim',         '09190000017', NULL, 'active',      '2026-07-29 09:30:00'),
  (18, 'gpugalaxy_ira',     'ira.cruz@gpugalaxy.example',         '$2y$10$F7oeK9zK4TlKoa3Hu2vkWO8F540XR29iLaWlG35xvlK5JRl1jQj8q', 'Ira Cruz',          '09190000018', NULL, 'active',      '2026-07-30 09:00:00'),
  (19, 'powertech_lex',     'lex.torres@powertech.example',       '$2y$10$oGgMW28XgAx2dPW12YAXHu6ZO.lHntwXWn4flrIKyBMJhBtWiEuhS', 'Lex Torres',        '09190000019', NULL, 'active',      '2026-07-30 09:30:00'),
  (20, 'apexrig_dan', 'dan.santiago@apexrig.example', '$2b$10$Ushi1xL.gwgIe23yz1/FWOJoj0usHLKypBQ/i9r1d5zuV9orpvDmG', 'Dan Santiago', '09190000020', '77 Katipunan Ave, Quezon City', 'active', '2026-07-31 09:00:00'),
  (21, 'voltedge_claire', 'claire.reyes@voltedge.example', '$2b$10$y0REvFj26Xebtuq9.1SihuDkzYr9PrTakBrscULDw.wfabdlC//Km', 'Claire Reyes', '09190000021', '14 Gorordo Ave, Cebu City', 'active', '2026-07-31 09:30:00'),
  (22, 'metrotech_ramon', 'ramon.cruz@metrotech.example', '$2b$10$h7jUfn9rU/VrjIkN4uLRlOxJSbdDUb2hx3nRTNz.a.5SnKO1.bUii', 'Ramon Cruz', '09190000022', '52 Shaw Blvd, Mandaluyong', 'active', '2026-08-01 08:30:00'),
  (23, 'framerate_joy', 'joy.bautista@framerate.example', '$2b$10$tmyIoYODJ8eLNxwXDje2UOLwxrPoiYP2MtToT6ateSHH7HwfZavie', 'Joy Bautista', '09190000023', '19 Quirino Hwy, Davao City', 'active', '2026-08-01 09:00:00'),
  (24, 'legacyparts_vic', 'vic.mendoza@legacyparts.example', '$2b$10$1mIgGfTc9vYl3ywnXu.oGOnpI99oPQIJ2e2kuAeCPFx12ApHqGDaG', 'Vic Mendoza', '09190000024', '88 Taft Ave, Manila', 'active', '2026-08-01 09:30:00'),
  (25, 'bea_alvarez', 'bea.alvarez@mail.example', '$2b$10$xWYBMEx0asKR1sVE5WNlhOc3DZbAmHSu1kwVUEdOoME7ZsepOXDxa', 'Bea Alvarez', '09180000025', '102 Ayala Ave, Makati', 'active', '2026-08-05 10:00:00'),
  (26, 'nico_mercado', 'nico.mercado@mail.example', '$2b$10$5gxV.hCi7qAz9CKowiQkn..A/gtRsR.Os9JODkZl5y.2VTp6qiNFu', 'Nico Mercado', '09180000026', '41 Ortigas Ext, Pasig', 'active', '2026-08-06 11:00:00'),
  (27, 'trisha_lim', 'trisha.lim@mail.example', '$2b$10$nGprcTVgs543LSou9cAnUO5s69Z/lrEuFG.PIXyWwMIEn9/eGcH5G', 'Trisha Lim', '09180000027', '15 Banawe St, Quezon City', 'active', '2026-08-07 14:15:00'),
  (28, 'gabe_soriano', 'gabe.soriano@mail.example', '$2b$10$ZSV2Y5PI8AwNqGd0kjo6te5Q4QrI9znPiG6mNaYQfuyWumLQzA9BK', 'Gabe Soriano', '09180000028', '28 Mango Ave, Cebu City', 'active', '2026-08-08 09:45:00'),
  (29, 'chloe_velasco', 'chloe.velasco@mail.example', '$2b$10$LIQ7atudbQmUhSiKEK7Vouuz5j80SimrlCsrxtl2nSNw8W1tGfOWm', 'Chloe Velasco', '09180000029', '66 Session Rd, Baguio City', 'active', '2026-08-09 16:20:00'),
  (30, 'enzo_pascual', 'enzo.pascual@mail.example', '$2b$10$QkZJwJ/Erp5LVuRX1Hm3uOw7U7UVWPB/1CjQApAsxWNHt941pfhRK', 'Enzo Pascual', NULL, '9 J.P. Laurel Ave, Davao City', 'active', '2026-08-11 10:10:00'),
  (31, 'hanna_villar', 'hanna.villar@mail.example', '$2b$10$.MICOfNbtLaNmjf/8KH9SOaytK/QhpRTfhhKGCpWbdHFnwUeCWr2e', 'Hanna Villar', '09180000031', '33 Alabang-Zapote Rd, Muntinlupa', 'active', '2026-08-12 13:40:00'),
  (32, 'kevin_ong', 'kevin.ong@mail.example', '$2b$10$qi5GS.37.Gtf1xLjXoCwZ.LJK3XrXwXKH7hHb5z1KoXtFHOVyO2Z.', 'Kevin Ong', '09180000032', '84 Ongpin St, Manila', 'active', '2026-08-14 15:00:00'),
  (33, 'lara_deguzman', 'lara.deguzman@mail.example', '$2b$10$46Y0EENxIwHCnwv57SpV3e.DoVJ/aHQuO.FiPpGZYDkPHsjne8L76', 'Lara de Guzman', '09180000033', '22 MacArthur Hwy, Pampanga', 'active', '2026-08-15 08:30:00'),
  (34, 'marco_pineda', 'marco.pineda@mail.example', '$2b$10$buvKQy1N7CYZfDOIeNEkBufCMPDzs0EkJq12jVIIsahYpBzBZaeQe', 'Marco Pineda', NULL, '5 Gen. Luna St, Iloilo City', 'active', '2026-08-16 12:15:00'),
  (35, 'nina_torres', 'nina.torres@mail.example', '$2b$10$eMvOGjZZqmqyeEUDK3M3YuUnNBNVWV0MQlFdwW1zRwa749uYFANV.', 'Nina Torres', '09180000035', '71 Marcos Hwy, Antipolo', 'active', '2026-08-18 17:00:00'),
  (36, 'oscar_chua', 'oscar.chua@mail.example', '$2b$10$ZbAWJMnGuwmggi6YSFgnJeZYtQAINe5C6cFEUlPz5Rv59AY7PZP4y', 'Oscar Chua', '09180000036', '12 Lacson St, Bacolod City', 'active', '2026-08-19 10:25:00'),
  (37, 'patricia_go', 'patricia.go@mail.example', '$2b$10$muKNT17v8eOxUPZIYPl2LO0B7PPLYGA7GR0LBzqTcdMSz/3mfrOvW', 'Patricia Go', '09180000037', '90 McKinley Pkwy, Taguig', 'active', '2026-08-21 14:50:00'),
  (38, 'quinn_bautista', 'quinn.bautista@mail.example', '$2b$10$fnOFqoMj0EKyQK2eZDB2OuuEb4HCGD8XmlPA8SE2ch7OZOAIQqpY.', 'Quinn Bautista', '09180000038', '48 Rizal Blvd, Dumaguete', 'active', '2026-08-23 11:30:00'),
  (39, 'rafael_navarro', 'rafael.navarro@mail.example', '$2b$10$oRHhD8hLSymGwoYC9XvfhevVxv0oSYalzAYl3EH96qK7vq.hldHdu', 'Rafael Navarro', NULL, '16 Aguinaldo Hwy, Cavite', 'active', '2026-08-25 16:00:00'),
  (40, 'sam_fernandez', 'sam.fernandez@mail.example', '$2b$10$bDAGvVekfH2LaKNK7H4mS.MbvzHOTPb6dhvzkblja5NruLHkzdlQe', 'Sam Fernandez', '09180000040', '60 National Hwy, Laguna', 'active', '2026-08-27 09:20:00'),
  (41, 'tessa_aquino', 'tessa.aquino@mail.example', '$2b$10$31Y8c7ZTMVKfzC17p1ffquRD7X12YjuXEJGYpXO1ZMf648Q9EQCM.', 'Tessa Aquino', '09180000041', '30 Colon St, Cebu City', 'active', '2026-08-29 13:10:00'),
  (42, 'ulysses_ramos', 'ulysses.ramos@mail.example', '$2b$10$.wVxgyegDe8VLWZzjO68qOTx.k/f3J9pTzEWiZ5sQXGLYyPhRwCNK', 'Ulysses Ramos', '09180000042', '11 Real St, Tacloban', 'active', '2026-09-01 10:45:00'),
  (43, 'vera_castro', 'vera.castro@mail.example', '$2b$10$HLXA7Yif97e36X8y2xidAub0btPRSdoOXI06inFN6jhnW8UqbBynS', 'Vera Castro', '09180000043', '74 C.M. Recto Ave, CDO', 'active', '2026-09-03 15:30:00'),
  (44, 'winston_dy', 'winston.dy@mail.example', '$2b$10$ByBKvTg7kAIg6iyHsqI1t..e3ubW/hvezXejHFYJcfwMC4lls9T/S', 'Winston Dy', '09180000044', '25 Bonifacio High St, Taguig', 'active', '2026-09-05 18:10:00'),
  (45, 'xandra_reyes', 'xandra.reyes@mail.example', '$2b$10$4qRA.090GIbbm9fngXxs6O9opHALaJ90.y5XalAY1WAmZflQEkXYq', 'Xandra Reyes', NULL, '37 Tomas Morato, Quezon City', 'active', '2026-09-07 11:20:00'),
  (46, 'yuri_santos', 'yuri.santos@mail.example', '$2b$10$Uldp9dmwwPHfEaxaKYBpmOcl//kAWVgoGR1SeL3GC1uFFYXe.u7na', 'Yuri Santos', '09180000046', '55 EDSA, Mandaluyong', 'suspended', '2026-09-09 14:00:00'),
  (47, 'zoe_manalo', 'zoe.manalo@mail.example', '$2b$10$wkDwFWcCFzNprLkqFM9OE.ssqhu911e9wSkbV/KRr6SylER4BqM0q', 'Zoe Manalo', '09180000047', '8 Katipunan Ave, Quezon City', 'suspended', '2026-09-11 09:05:00'),
  (48, 'arthur_diaz', 'arthur.diaz@mail.example', '$2b$10$vfaRvezDZWVez6jEZGrOFOJzXttiYEq.rAvmB2sVKT.BS7zT2Up7W', 'Arthur Diaz', NULL, '101 Espana Blvd, Manila', 'deactivated', '2026-09-12 16:40:00')
ON DUPLICATE KEY UPDATE
  email = VALUES(email),
  full_name = VALUES(full_name),
  phone_number = VALUES(phone_number),
  default_shipping_address = VALUES(default_shipping_address),
  account_status = VALUES(account_status);

INSERT INTO User_Roles (user_role_id, user_id, role_id, assigned_at) VALUES
  (1,  1, 3, '2026-07-01 08:00:00'),
  (2,  2, 2, '2026-07-02 09:00:00'),
  (3,  3, 2, '2026-07-02 09:30:00'),
  (4,  3, 1, '2026-07-02 09:35:00'),
  (5,  4, 2, '2026-07-03 10:00:00'),
  (6,  5, 1, '2026-07-10 14:20:00'),
  (7,  6, 1, '2026-07-12 11:05:00'),
  (8,  7, 1, '2026-07-15 16:40:00'),
  (9,  8, 1, '2026-07-20 13:10:00'),
  (10, 9, 1, '2026-08-01 09:15:00'),
  (11, 10, 1, '2026-08-03 18:00:00'),
  (12, 11, 1, '2026-08-10 12:00:00'),
  (13, 12, 1, '2026-08-12 15:30:00'),
  (14, 13, 2, '2026-07-28 09:00:00'),
  (15, 14, 2, '2026-07-28 09:30:00'),
  (16, 15, 2, '2026-07-28 10:00:00'),
  (17, 16, 2, '2026-07-29 09:00:00'),
  (18, 17, 2, '2026-07-29 09:30:00'),
  (19, 18, 2, '2026-07-30 09:00:00'),
  (20, 19, 2, '2026-07-30 09:30:00'),
  (21, 20, 2, '2026-07-31 09:00:00'),
  (22, 20, 1, '2026-07-31 09:05:00'),
  (23, 21, 2, '2026-07-31 09:30:00'),
  (24, 21, 1, '2026-07-31 09:35:00'),
  (25, 22, 2, '2026-08-01 08:30:00'),
  (26, 23, 2, '2026-08-01 09:00:00'),
  (27, 24, 2, '2026-08-01 09:30:00'),
  (28, 25, 1, '2026-08-05 10:00:00'),
  (29, 26, 1, '2026-08-06 11:00:00'),
  (30, 27, 1, '2026-08-07 14:15:00'),
  (31, 28, 1, '2026-08-08 09:45:00'),
  (32, 29, 1, '2026-08-09 16:20:00'),
  (33, 30, 1, '2026-08-11 10:10:00'),
  (34, 31, 1, '2026-08-12 13:40:00'),
  (35, 32, 1, '2026-08-14 15:00:00'),
  (36, 33, 1, '2026-08-15 08:30:00'),
  (37, 34, 1, '2026-08-16 12:15:00'),
  (38, 35, 1, '2026-08-18 17:00:00'),
  (39, 36, 1, '2026-08-19 10:25:00'),
  (40, 37, 1, '2026-08-21 14:50:00'),
  (41, 38, 1, '2026-08-23 11:30:00'),
  (42, 39, 1, '2026-08-25 16:00:00'),
  (43, 40, 1, '2026-08-27 09:20:00'),
  (44, 41, 1, '2026-08-29 13:10:00'),
  (45, 42, 1, '2026-09-01 10:45:00'),
  (46, 43, 1, '2026-09-03 15:30:00'),
  (47, 44, 1, '2026-09-05 18:10:00'),
  (48, 45, 1, '2026-09-07 11:20:00'),
  (49, 46, 1, '2026-09-09 14:00:00'),
  (50, 47, 1, '2026-09-11 09:05:00'),
  (51, 48, 1, '2026-09-12 16:40:00')
ON DUPLICATE KEY UPDATE
  role_id = VALUES(role_id);

INSERT INTO Vendors (vendor_id, user_id, store_name, store_description, business_address, contact_number, account_status, created_at) VALUES
  (1,  2,  'PixelForge Computers',  'Gaming-focused PC parts and peripherals.',          '12 Aurora Blvd, Quezon City',       '028-555-0101', 'active',    '2026-07-02 10:00:00'),
  (2,  3,  'Byte Bazaar PH',        'Budget-friendly processors, GPUs, and accessories.', '45 Rizal Ave, Cebu City',           '032-555-0102', 'active',    '2026-07-02 10:30:00'),
  (3,  4,  'CoreZone Hardware',     'High-performance CPUs, GPUs, and displays.',         '8 Magsaysay Rd, Davao City',        NULL,           'active',    '2026-07-03 11:00:00'),
  (4,  13, 'SiliconHub Components', 'Storage, processors, and premium graphics cards.',   '20 Commonwealth Ave, Quezon City',  '028-555-0104', 'active',    '2026-07-28 10:00:00'),
  (5,  14, 'NexaTech Parts',        'Power supplies, CPUs, and graphics components.',     '15 Osmena Blvd, Cebu City',         '032-555-0105', 'active',    '2026-07-28 10:30:00'),
  (6,  15, 'Circuit Central',       'Cooling parts and mainstream PC components.',        '27 San Pedro St, Davao City',       '082-555-0106', 'active',    '2026-07-28 11:00:00'),
  (7,  16, 'ByteWorks Depot',       'Affordable desktop processors and upgrade parts.',   '18 J.M. Basa St, Iloilo City',      '033-555-0107', 'active',    '2026-07-29 10:00:00'),
  (8,  17, 'NextGen Components',    'Processors, memory, and computing components.',      '44 Session Rd, Baguio City',        '074-555-0108', 'active',    '2026-07-29 10:30:00'),
  (9,  18, 'GPU Galaxy PH',         'Graphics cards and enthusiast gaming components.',   '9 Lacson St, Bacolod City',         '034-555-0109', 'active',    '2026-07-30 10:00:00'),
  (10, 19, 'PowerTech Supply',      'Power and performance components for PC builders.',  '31 Magsaysay Ave, Cagayan de Oro',  '088-555-0110', 'active',    '2026-07-30 10:30:00'),
  (11, 20, 'Apex Rig Builders',     'Enthusiast AM5/LGA1851 CPUs, motherboards, and cases.','77 Katipunan Ave, Quezon City',   '028-555-0111', 'active',    '2026-07-31 10:00:00'),
  (12, 21, 'VoltEdge Hardware',     'High-wattage PSUs, DDR5 kits, and airflow chassis.', '14 Gorordo Ave, Cebu City',         '032-555-0112', 'active',    '2026-07-31 10:30:00'),
  (13, 22, 'MetroTech Depot',       'Mainstream PC builds, NVMe storage, and peripherals.','52 Shaw Blvd, Mandaluyong',        '028-555-0113', 'active',    '2026-08-01 10:00:00'),
  (14, 23, 'FrameRate Hub',         'High-refresh monitors, GPUs, and audio gear.',       '19 Quirino Hwy, Davao City',        '082-555-0114', 'active',    '2026-08-01 10:30:00'),
  (15, 24, 'LegacyParts PH',        'Clearance and older-generation desktop parts.',      '88 Taft Ave, Manila',               '028-555-0115', 'suspended', '2026-08-01 11:00:00')
ON DUPLICATE KEY UPDATE
  store_name = VALUES(store_name),
  store_description = VALUES(store_description),
  business_address = VALUES(business_address),
  contact_number = VALUES(contact_number),
  account_status = VALUES(account_status);

SELECT (SELECT COUNT(*) FROM Users)      AS users_count,
       (SELECT COUNT(*) FROM User_Roles) AS user_roles_count,
       (SELECT COUNT(*) FROM Vendors)    AS vendors_count;


-- ========================================================================
-- BEGIN INCLUDED FILE: 04_products_and_specs.sql
-- ========================================================================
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


-- ========================================================================
-- BEGIN INCLUDED FILE: 05_vendor_listings_and_inventory.sql
-- ========================================================================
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


-- ========================================================================
-- BEGIN INCLUDED FILE: 06_promotions_and_carts.sql
-- ========================================================================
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


-- ========================================================================
-- BEGIN INCLUDED FILE: 07_orders_and_transactions.sql
-- ========================================================================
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
