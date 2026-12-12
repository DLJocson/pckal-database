/*
    File: backend/src/services/auth.service.ts
    Target Object(s): Users, User_Roles, Roles, Vendors; bcrypt password verification; token issuance
    Description: Authentication service. Verifies credentials against Users.password_hash (bcrypt), assembles the user's role set and vendor account, and issues/verifies session tokens consumed by authentication.middleware.ts.
    Prerequisites: backend/src/config/database.config.ts readonly pool, backend/src/config/environment.config.ts AUTH_SECRET, backend/src/types/auth.types.ts
*/
