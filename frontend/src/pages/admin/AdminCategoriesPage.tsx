/*
    File: frontend/src/pages/admin/AdminCategoriesPage.tsx
    Target Object(s): GET/POST /api/admin/categories, PATCH/DELETE /api/admin/categories/:id, Categories parent_id hierarchy
    Description: Category tree management with add/rename/reparent and delete protection (backend rejects cycles and FK-referenced deletes).
    Prerequisites: frontend/src/components/ui/DataTable.tsx, Modal.tsx, /api/admin/categories endpoints
*/
