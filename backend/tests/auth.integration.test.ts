/*
    File: backend/tests/auth.integration.test.ts
    Target Object(s): POST /api/auth/login, GET /api/auth/me, POST /api/auth/switch-context; Users/User_Roles/Roles/Vendors
    Description: Integration tests for authentication flows: valid/invalid bcrypt login, token issuance, /me principal shape, dual-role context switching, and 401/403 guards. Runs against the app factory from src/app.ts via supertest with a seeded disposable database.
    Prerequisites: backend/src/app.ts, backend/tests seeded pckal_db (database/02_sample_data), backend/.env test credentials
*/
