/*
    File: frontend/src/pages/customer/OrderDetailPage.tsx
    Target Object(s): GET /api/orders/:id, POST /api/order-items/:id/reviews
    Description: Order detail with vendor suborders, items, payment status, shipment tracking (latest shipment per suborder), status stepper, and verified-review entry points for completed items.
    Prerequisites: frontend/src/components/domain/OrderStatusStepper.tsx, RatingStars.tsx, frontend/src/components/ui/Modal.tsx, review endpoint
*/
