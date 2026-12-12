/*
    File: backend/src/services/users.service.ts
    Target Object(s): Users
    Description: Profile service for GET/PATCH /api/users/me. Maps DB column names (phone_number, default_shipping_address, account_status) to the public DTO (phone, address, status) and restricts updates to self-service fields.
    Prerequisites: backend/src/config/database.config.ts app pool, backend/src/mappers/database-dto.mapper.ts, Users table
*/
