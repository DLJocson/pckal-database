/*
    File: frontend/src/pages/auth/LoginPage.tsx
    Target Object(s): POST /api/auth/login form (username/email + password)
    Description: Shared login page for customer, vendor, and admin users. Submits credentials to the auth endpoint, stores the returned token via AuthContext, and routes to the user's default workspace.
    Prerequisites: frontend/src/context/AuthContext.tsx, frontend/src/api/api-endpoints.ts, frontend/src/hooks/useApi.ts
*/
