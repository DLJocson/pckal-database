/*
    File: frontend/src/pages/vendor/VendorInventoryPage.tsx
    Target Object(s): GET /api/vendor/inventory, GET /api/vendor/inventory/:vp/transactions, POST /api/vendor/inventory/:vp/adjust
    Description: Inventory table with low-stock highlighting and history modal; adjustment form calls sp_adjust_inventory via the backend with restock/sale_deduction/return/adjustment types.
    Prerequisites: frontend/src/components/ui/Modal.tsx, /api/vendor/inventory endpoints
*/
