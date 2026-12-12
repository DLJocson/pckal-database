/*
    File: database/03_queries/a_crud/users_and_vendors.sql
    Target Object(s): Users, User_Roles, Vendors
    Description: CRUD examples for user accounts, role assignments, and vendor profiles.
                 Runs inside a transaction and ends with ROLLBACK, so sample data is unchanged.
    Prerequisites: Schema scripts through 01_schema; sample data in 02_sample_data (reference and demo).
*/

USE pckal_db;

START TRANSACTION;

-- CREATE: new user, two roles, and a vendor profile
INSERT INTO Users (username, email, password_hash, full_name, phone_number)
VALUES ('demo_vendor_zoe', 'zoe.lim@demo.example',
        '$2y$10$oGgMW28XgAx2dPW12YAXHu6ZO.lHntwXWn4flrIKyBMJhBtWiEuhS',
        'Zoe Lim', '09190000099');
SET @new_user_id = LAST_INSERT_ID();

INSERT INTO User_Roles (user_id, role_id)
SELECT @new_user_id, role_id FROM Roles WHERE role_name IN ('customer', 'vendor');

INSERT INTO Vendors (user_id, store_name, store_description, business_address, contact_number)
VALUES (@new_user_id, 'Zoe Tech Depot', 'Refurbished and new PC parts.',
        '77 Katipunan Ave, Quezon City', '028-555-0199');
SET @new_vendor_id = LAST_INSERT_ID();

-- READ: user with roles, and all vendor storefronts
SELECT u.user_id, u.username, u.full_name, u.account_status,
       GROUP_CONCAT(r.role_name ORDER BY r.role_name) AS roles
FROM Users u
JOIN User_Roles ur ON ur.user_id = u.user_id
JOIN Roles r       ON r.role_id  = ur.role_id
WHERE u.user_id = @new_user_id
GROUP BY u.user_id, u.username, u.full_name, u.account_status;

SELECT v.vendor_id, v.store_name, u.full_name AS owner_name, v.account_status
FROM Vendors v
JOIN Users u ON u.user_id = v.user_id
ORDER BY v.vendor_id;

-- UPDATE: phone number, and suspend the vendor
UPDATE Users
SET phone_number = '09190000100'
WHERE user_id = @new_user_id;

UPDATE Vendors
SET account_status = 'suspended',
    store_description = 'Temporarily closed for inventory audit.'
WHERE vendor_id = @new_vendor_id;

SELECT vendor_id, store_name, account_status, store_description
FROM Vendors
WHERE vendor_id = @new_vendor_id;

-- DELETE: only the rows created above, children first
DELETE FROM Vendors    WHERE vendor_id = @new_vendor_id;
DELETE FROM User_Roles WHERE user_id   = @new_user_id;
DELETE FROM Users      WHERE user_id   = @new_user_id;

-- Expect 0
SELECT COUNT(*) AS remaining_demo_rows FROM Users WHERE user_id = @new_user_id;

ROLLBACK;
