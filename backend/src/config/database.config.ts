/*
    File: backend/src/config/database.config.ts
    Target Object(s): mysql2 connection pools for svc_pckal_readonly / svc_pckal_app / svc_pckal_inventory / svc_pckal_vendor / svc_pckal_admin
    Description: Creates and exports one mysql2/promise pool per least-privilege service role defined in database/05_security. Provides pool lifecycle helpers (ping, end) used by health checks and graceful shutdown in server.ts.
    Prerequisites: backend/src/config/environment.config.ts; MySQL roles/grants from database/05_security/01-03
*/
