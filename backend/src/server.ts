/*
    File: backend/src/server.ts
    Target Object(s): HTTP server startup, graceful shutdown (SIGINT/SIGTERM), MySQL pool drain
    Description: Process entry point. Imports the app factory from app.ts, binds the configured PORT, and wires graceful shutdown that closes the HTTP server and ends all mysql2 pools from database.config.ts.
    Prerequisites: backend/src/app.ts, backend/src/config/environment.config.ts, backend/src/config/database.config.ts
*/
