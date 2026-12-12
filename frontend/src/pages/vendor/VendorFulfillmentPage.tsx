/*
    File: frontend/src/pages/vendor/VendorFulfillmentPage.tsx
    Target Object(s): GET /api/vendor/orders, POST /api/vendor/orders/:id/status, PATCH /api/vendor/orders/:id/shipment
    Description: Fulfillment queue with forward-only status transitions. 'shipped' requires explicit carrier_name and tracking_number inputs; cancel restores stock server-side; shipment tracking editable per suborder.
    Prerequisites: frontend/src/components/domain/OrderStatusStepper.tsx, frontend/src/components/ui/Modal.tsx, /api/vendor/orders endpoints
*/
