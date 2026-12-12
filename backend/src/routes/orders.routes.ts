/*
    File: backend/src/routes/orders.routes.ts
    Target Object(s): GET /api/orders, GET /api/orders/:id
    Description: Customer order history routes. Returns the user's Orders with Vendor_Orders, Order_Items, Payments, Shipments, and Reviews, computing the derived overall_status in the DTO layer since Orders.order_status has no 'shipped' value.
    Prerequisites: backend/src/services/orders.service.ts, Orders/Vendor_Orders/Order_Items/Payments/Shipments/Reviews tables
*/
