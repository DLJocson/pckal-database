/*
    File: backend/src/routes/checkout.routes.ts
    Target Object(s): POST /api/checkout
    Description: Checkout route. Delegates to sp_checkout_cart inside a single CALL so order, vendor suborders, items, payment, shipments, inventory deductions, and cart checkout marking commit or roll back atomically; maps the OUT order id into the response.
    Prerequisites: backend/src/services/checkout.service.ts, svc_pckal_app pool, sp_checkout_cart procedure
*/
