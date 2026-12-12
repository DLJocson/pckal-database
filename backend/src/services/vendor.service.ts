/*
    File: backend/src/services/vendor.service.ts
    Target Object(s): Vendors, Vendor_Products, Inventory, Inventory_Transactions, Promotions, Vendor_Orders, Orders, Order_Items, Payments, Shipments; sp_adjust_inventory, sp_update_vendor_order_status, vw_low_stock_inventory, vw_vendor_sales_summary, vw_vendor_ratings
    Description: Vendor service. All queries are scoped by Vendors.user_id = authenticated user. Implements listing CRUD (Vendor_Products + Inventory in one transaction), inventory adjustments via sp_adjust_inventory, fulfillment transitions via sp_update_vendor_order_status with carrier/tracking validation, shipment tracking updates, promotion CRUD (trigger-enforced), and dashboard summaries.
    Prerequisites: backend/src/config/database.config.ts vendor pool, backend/src/queries/vendor.queries.ts, pckal_vendor_mgr grants, both procedures' EXECUTE grants
*/
