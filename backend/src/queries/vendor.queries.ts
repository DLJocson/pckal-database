/*
    File: backend/src/queries/vendor.queries.ts
    Target Object(s): Vendors, Vendor_Products, Inventory, Inventory_Transactions, Promotions, Vendor_Orders, Orders, Order_Items, Payments, Shipments; vw_low_stock_inventory, vw_vendor_sales_summary, vw_vendor_ratings
    Description: Parameterized queries for the vendor domain, all scoped by Vendors.user_id: listings join, inventory + transaction history, fulfillment suborders with shipments, promotions, and dashboard summaries.
    Prerequisites: backend/src/config/database.config.ts vendor pool; database/04_programmability/views/*
*/
