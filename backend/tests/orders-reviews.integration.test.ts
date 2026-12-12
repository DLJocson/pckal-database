/*
    File: backend/tests/orders-reviews.integration.test.ts
    Target Object(s): GET /api/orders*, POST /api/order-items/:id/reviews; Orders through Reviews tables
    Description: Integration tests for order history/detail (derived overall_status), ownership scoping, verified-purchase review eligibility, dual product_rating/seller_rating submission, and uq_reviews_order_item_id duplicate handling.
    Prerequisites: backend/src/app.ts, seeded pckal_db order data, backend/src/services/orders.service.ts and reviews.service.ts
*/
