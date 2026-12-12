/*
    File: backend/src/routes/auth.routes.ts
    Target Object(s): POST /api/auth/login, GET /api/auth/me, POST /api/auth/switch-context, POST /api/auth/logout
    Description: Authentication routes. Login verifies bcrypt password_hash against Users, issues a token, and returns roles plus vendor linkage; /me returns the current principal; switch-context selects the active role for dual-role users.
    Prerequisites: backend/src/services/auth.service.ts, backend/src/middleware/authentication.middleware.ts, Users/User_Roles/Roles/Vendors tables
*/
