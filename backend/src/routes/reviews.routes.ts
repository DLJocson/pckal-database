/*
    File: backend/src/routes/reviews.routes.ts
    Target Object(s): POST /api/order-items/:id/reviews
    Description: Verified-purchase review submission. Enforces eligibility (succeeded Payments row plus completed Vendor_Orders for the order item) before inserting Reviews with both product_rating and seller_rating.
    Prerequisites: backend/src/services/reviews.service.ts, Reviews/Order_Items/Vendor_Orders/Payments tables, uq_reviews_order_item_id
*/
