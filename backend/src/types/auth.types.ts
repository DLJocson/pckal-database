/*
    File: backend/src/types/auth.types.ts
    Target Object(s): Authenticated principal shape (user id, username, roles, active role, vendor_id)
    Description: TypeScript types for the auth domain: session token payload, AuthPrincipal attached to requests by authentication.middleware.ts, role literals matching Roles.role_name, and login/switch-context request-response DTOs.
    Prerequisites: database/01_schema Roles/User_Roles/Vendors; backend/src/services/auth.service.ts
*/
