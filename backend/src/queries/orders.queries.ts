/*
    File: backend/src/queries/orders.queries.ts
    Target Object(s): Orders, Vendor_Orders, Order_Items, Payments, Shipments, Reviews, Users; fn_calculate_order_total
    Description: Parameterized queries for customer order history and detail: orders with nested vendor suborders, items, payment, latest shipment per vendor_order_id, reviews, and the derived overall_status computation (Orders.order_status has no 'shipped' value).
    Prerequisites: database/01_schema e_orders_and_fulfillment tables; backend/src/config/database.config.ts pools
*/
