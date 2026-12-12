/*
    File: backend/src/services/orders.service.ts
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews, Users
    Description: Order service. Lists a customer's orders and order detail with nested vendor suborders, items, payment, latest shipment per vendor_order_id, and reviews; computes derived overall_status since Orders.order_status has no 'shipped' value.
    Prerequisites: backend/src/config/database.config.ts app/readonly pools, backend/src/queries/orders.queries.ts, Orders through Reviews tables
*/
