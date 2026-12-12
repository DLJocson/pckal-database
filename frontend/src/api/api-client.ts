/*
    File: frontend/src/api/api-client.ts
    Target Object(s): fetch wrapper for /api endpoints, auth token attachment, error normalization
    Description: HTTP client. Attaches the auth token from AuthContext storage, parses JSON, maps backend error payloads to typed ApiError objects, and exposes helpers for GET/POST/PATCH/DELETE plus CSV download responses.
    Prerequisites: frontend/.env VITE_API_BASE_URL, backend error contract from error-handler.middleware.ts
*/
