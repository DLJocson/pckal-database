/*
    File: backend/src/services/reviews.service.ts
    Target Object(s): Reviews, Order_Items, Vendor_Orders, Orders, Payments, Vendor_Products
    Description: Review service. Verifies the reviewer purchased the item (succeeded payment + completed vendor suborder), then inserts Reviews with product_rating and seller_rating (seller defaults to product rating when omitted) honoring uq_reviews_order_item_id.
    Prerequisites: backend/src/config/database.config.ts app pool, Reviews constraints, verified-purchase eligibility rules
*/
