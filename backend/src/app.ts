/*
    File: backend/src/app.ts
    Target Object(s): Express app factory, middleware registration, /api route mounting, health endpoint
    Description: Builds and exports the Express application without starting the HTTP listener. Registers JSON parsing, CORS, authentication/error/validation middleware, and mounts all route modules under /api so the app can be exercised by supertest integration tests.
    Prerequisites: backend/src/server.ts (entry that calls listen), backend/src/routes/*.routes.ts, backend/src/middleware/*.middleware.ts
*/
