/*
    File: backend/src/middleware/validation.middleware.ts
    Target Object(s): Zod DTO schemas from backend/src/types/dto.types.ts applied to request bodies/params/query
    Description: Request validation middleware. Runs the matching Zod schema per route, returns 400 with field-level issues on failure, and passes the parsed DTO to the handler on success.
    Prerequisites: backend/src/types/dto.types.ts, backend/src/types/auth.types.ts
*/
