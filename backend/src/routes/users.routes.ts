/*
    File: backend/src/routes/users.routes.ts
    Target Object(s): GET/PATCH /api/users/me
    Description: Self-service profile routes for the authenticated user. Reads and updates Users fields including phone_number and default_shipping_address used for checkout prefill.
    Prerequisites: backend/src/services/users.service.ts, backend/src/middleware/authentication.middleware.ts, Users table
*/
