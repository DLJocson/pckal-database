/*
    File: frontend/src/context/AuthContext.tsx
    Target Object(s): Session token storage, user identity, roles, active role, dual-role workspace switching
    Description: React context + provider for authentication state. Persists the session token, exposes the current AuthUser and active role, provides login/logout/switchContext actions wired to api-endpoints, and gates role-scoped routes.
    Prerequisites: frontend/src/types/auth.types.ts, frontend/src/api/api-endpoints.ts, frontend/src/api/api-client.ts
*/
