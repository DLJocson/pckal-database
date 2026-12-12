/*
    File: backend/src/middleware/authentication.middleware.ts
    Target Object(s): Users, User_Roles, Roles, Vendors; Authorization header / session token
    Description: Authentication and authorization middleware. Verifies the issued token, loads the user's roles and vendor linkage, and enforces required-role and ownership guards before route handlers run.
    Prerequisites: backend/src/config/environment.config.ts (AUTH_SECRET), backend/src/config/database.config.ts readonly pool, backend/src/services/auth.service.ts
*/
