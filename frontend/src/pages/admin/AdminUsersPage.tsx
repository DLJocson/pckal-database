/*
    File: frontend/src/pages/admin/AdminUsersPage.tsx
    Target Object(s): GET/POST /api/admin/users, PATCH/DELETE /api/admin/users/:id, role assignment via User_Roles
    Description: Admin user management table with create/edit modals, account status control, and role assignment. Password resets issue new bcrypt hashes server-side.
    Prerequisites: frontend/src/components/ui/DataTable.tsx, Modal.tsx, /api/admin/users endpoints
*/
