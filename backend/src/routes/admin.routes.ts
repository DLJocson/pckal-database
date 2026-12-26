/*
    File: backend/src/routes/admin.routes.ts
    Target Object(s): /api/admin/* — users, vendors, categories, products, listings, reports (JSON + CSV)
    Description: Admin console route controller. Requires activeRole 'administrator' on the adminPool. CRUD endpoints delegate to admin.service; report endpoints serve all analytical datasets as JSON or RFC-4180 CSV via reports.service.
    Prerequisites: backend/src/services/admin.service.ts + reports.service.ts, admin.* Zod schemas, reportParamSchema
*/

import { Router } from 'express';
import * as adminService from '../services/admin.service';
import * as reportsService from '../services/reports.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import {
  adminListingCreateSchema,
  adminUserPatchSchema,
  adminUserSchema,
  adminVendorPatchSchema,
  adminVendorSchema,
  categoryPatchSchema,
  categorySchema,
  idParamSchema,
  listingPatchSchema,
  productPatchSchema,
  productSchema,
  reportParamSchema,
} from '../types/dto.types';

export const adminRouter = Router();

adminRouter.use(authenticate, requireAuth, requireActiveRole('administrator'));

// ---------- Users ----------
adminRouter.get('/users', async (_req, res, next) => {
  try {
    res.json(await adminService.listUsers());
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/users', validate({ body: adminUserSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof adminService.createUser>[0];
    res.status(201).json(await adminService.createUser(body));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id', validate({ params: idParamSchema, body: adminUserPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof adminService.updateUser>[1];
    res.json(await adminService.updateUser(id, body, req.user!.sub));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/users/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await adminService.deleteUser(id, req.user!.sub);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Vendors ----------
adminRouter.get('/vendors', async (_req, res, next) => {
  try {
    res.json(await adminService.listVendors());
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/vendors', validate({ body: adminVendorSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof adminService.createVendor>[0];
    res.status(201).json(await adminService.createVendor(body));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/vendors/:id', validate({ params: idParamSchema, body: adminVendorPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof adminService.updateVendor>[1];
    res.json(await adminService.updateVendor(id, body));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/vendors/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await adminService.deleteVendor(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Categories ----------
adminRouter.get('/categories', async (_req, res, next) => {
  try {
    res.json(await adminService.listCategories());
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/categories', validate({ body: categorySchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof adminService.createCategory>[0];
    res.status(201).json(await adminService.createCategory(body));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/categories/:id', validate({ params: idParamSchema, body: categoryPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof adminService.updateCategory>[1];
    res.json(await adminService.updateCategory(id, body));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/categories/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await adminService.deleteCategory(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Products ----------
adminRouter.get('/products', async (_req, res, next) => {
  try {
    res.json(await adminService.listProducts());
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/products/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await adminService.getProduct(id));
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/products', validate({ body: productSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof adminService.createProduct>[0];
    res.status(201).json(await adminService.createProduct(body));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/products/:id', validate({ params: idParamSchema, body: productPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof adminService.updateProduct>[1];
    res.json(await adminService.updateProduct(id, body));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/products/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await adminService.deleteProduct(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Listings ----------
adminRouter.get('/listings', async (_req, res, next) => {
  try {
    res.json(await adminService.listListings());
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/listings', validate({ body: adminListingCreateSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof adminService.createListing>[0];
    res.status(201).json(await adminService.createListing(body));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/listings/:id', validate({ params: idParamSchema, body: listingPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof adminService.updateListing>[1];
    res.json(await adminService.updateListing(id, body));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/listings/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await adminService.deleteListing(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Orders (platform-wide oversight) ----------
adminRouter.get('/orders', async (_req, res, next) => {
  try {
    res.json(await adminService.listOrders());
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/orders/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await adminService.getOrder(id));
  } catch (err) {
    next(err);
  }
});

// ---------- Reports ----------
// The .csv route must be registered before :reportName so Express prefers it.
adminRouter.get('/reports/:reportName.csv', validate({ params: reportParamSchema }), async (req, res, next) => {
  try {
    const { reportName } = req.validated?.params as { reportName: string };
    const base = reportName.replace(/\.csv$/, '');
    const { filename, csv } = await reportsService.runReportCsv(base);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports/:reportName', validate({ params: reportParamSchema }), async (req, res, next) => {
  try {
    const { reportName } = req.validated?.params as { reportName: string };
    res.json(await reportsService.runReport(reportName));
  } catch (err) {
    next(err);
  }
});
