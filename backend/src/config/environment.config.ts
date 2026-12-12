/*
    File: backend/src/config/environment.config.ts
    Target Object(s): process.env validation (DB_* credentials, AUTH_SECRET, PORT, NODE_ENV)
    Description: Centralized, validated environment configuration. Parses and type-checks required variables at startup and exports a typed config object consumed by database pools, auth middleware, and server bootstrap.
    Prerequisites: backend/.env.example values; database/05_security service accounts
*/
