/*
    File: backend/src/routes/vendor.routes.ts
    Target Object(s): /api/vendor/me, /api/vendor/listings, /api/vendor/inventory, /api/vendor/orders, /api/vendor/orders/:id/status, /api/vendor/orders/:id/shipment, /api/vendor/promotions, /api/vendor/sales-summary
    Description: Vendor self-service routes scoped to Vendors.user_id = current user. Covers storefront profile, listing CRUD with Inventory rows, inventory history and sp_adjust_inventory calls, fulfillment status via sp_update_vendor_order_status (carrier/tracking required for shipped), shipment tracking edits, promotion CRUD, and sales/rating summaries.
    Prerequisites: backend/src/services/vendor.service.ts, svc_pckal_vendor pool, pckal_vendor_mgr grants, sp_adjust_inventory, sp_update_vendor_order_status
*/
