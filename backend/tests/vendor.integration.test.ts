/*
    File: backend/tests/vendor.integration.test.ts
    Target Object(s): /api/vendor/* endpoints; Vendors, Vendor_Products, Inventory, Promotions, Vendor_Orders, Shipments, sp_adjust_inventory, sp_update_vendor_order_status
    Description: Integration tests for the vendor domain: ownership scoping (Vendors.user_id), listing CRUD, inventory adjustment via procedure, fulfillment transitions including shipped carrier/tracking requirement and shipment sync, promotion trigger errors, and sales summaries.
    Prerequisites: backend/src/app.ts, seeded pckal_db vendor data, database/08_tests verified procedure behavior
*/
