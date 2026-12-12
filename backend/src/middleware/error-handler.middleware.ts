/*
    File: backend/src/middleware/error-handler.middleware.ts
    Target Object(s): MySQL SQLSTATE/errno to HTTP status mapping (SQLSTATE 45000 routine signals, 23000 constraint violations)
    Description: Central error-handling middleware mounted last in app.ts. Translates database constraint violations, routine SIGNALs, and unexpected errors into consistent JSON error responses; logs server-side details only.
    Prerequisites: backend/src/app.ts middleware order; database/08_tests verified SQLSTATE behavior
*/
