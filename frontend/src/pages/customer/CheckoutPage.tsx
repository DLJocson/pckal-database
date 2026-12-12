/*
    File: frontend/src/pages/customer/CheckoutPage.tsx
    Target Object(s): POST /api/checkout (shipping address prefilled from Users.default_shipping_address)
    Description: Checkout form collecting shipping address (prefilled from profile default) and simulated payment method/reference, then calling the checkout endpoint once and showing the created order.
    Prerequisites: frontend/src/api/api-endpoints.ts checkout, /api/users/me for address prefill
*/
