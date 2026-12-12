/*
    File: backend/src/routes/vendor.routes.ts
    Target Object(s): /api/vendor/* — profile, listings, inventory, orders/fulfillment, promotions, sales-summary
    Description: Vendor workspace route controller. Requires activeRole 'vendor'; all service calls resolve the vendor strictly via Vendors.user_id = req.user.sub and return 403 on cross-vendor access. Status changes go through the 4-parameter sp_update_vendor_order_status.
    Prerequisites: backend/src/services/vendor.service.ts, authentication.middleware.ts, vendor/orders/inventory/promotion Zod schemas
*/

import { Router } from 'express';
import * as vendorService from '../services/vendor.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import {
  idParamSchema,
  inventoryAdjustSchema,
  listingPatchSchema,
  listingSchema,
  promotionPatchSchema,
  promotionSchema,
  shipmentPatchSchema,
  vpParamSchema,
  vendorOrderParamSchema,
  vendorOrderStatusSchema,
  vendorProfileSchema,
} from '../types/dto.types';

export const vendorRouter = Router();

vendorRouter.use(authenticate, requireAuth, requireActiveRole('vendor'));

// ---------- Profile ----------
vendorRouter.get('/me', async (req, res, next) => {
  try {
    res.json(await vendorService.getMyVendor(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

vendorRouter.patch('/me', validate({ body: vendorProfileSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof vendorService.updateMyVendor>[1];
    res.json(await vendorService.updateMyVendor(req.user!.sub, body));
  } catch (err) {
    next(err);
  }
});

// ---------- Listings ----------
vendorRouter.get('/listings', async (req, res, next) => {
  try {
    res.json(await vendorService.listListings(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

vendorRouter.post('/listings', validate({ body: listingSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof vendorService.createListing>[1];
    res.status(201).json(await vendorService.createListing(req.user!.sub, body));
  } catch (err) {
    next(err);
  }
});

vendorRouter.patch('/listings/:id', validate({ params: idParamSchema, body: listingPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof vendorService.updateListing>[2];
    res.json(await vendorService.updateListing(req.user!.sub, id, body));
  } catch (err) {
    next(err);
  }
});

vendorRouter.delete('/listings/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await vendorService.deleteListing(req.user!.sub, id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Inventory ----------
vendorRouter.get('/inventory', async (req, res, next) => {
  try {
    res.json(await vendorService.listInventory(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

vendorRouter.get('/inventory/:vendorProductId/transactions', validate({ params: vpParamSchema }), async (req, res, next) => {
  try {
    const { vendorProductId } = req.validated?.params as { vendorProductId: number };
    res.json(await vendorService.listInventoryTransactions(req.user!.sub, vendorProductId));
  } catch (err) {
    next(err);
  }
});

vendorRouter.post('/inventory/:vendorProductId/adjust', validate({ params: vpParamSchema, body: inventoryAdjustSchema }), async (req, res, next) => {
  try {
    const { vendorProductId } = req.validated?.params as { vendorProductId: number };
    const body = req.validated?.body as Parameters<typeof vendorService.adjustInventory>[2];
    res.json(await vendorService.adjustInventory(req.user!.sub, vendorProductId, body));
  } catch (err) {
    next(err);
  }
});

// ---------- Orders / fulfillment ----------
vendorRouter.get('/orders', async (req, res, next) => {
  try {
    res.json(await vendorService.listVendorOrders(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

vendorRouter.post(
  '/orders/:vendorOrderId/status',
  validate({ params: vendorOrderParamSchema, body: vendorOrderStatusSchema }),
  async (req, res, next) => {
    try {
      const { vendorOrderId } = req.validated?.params as { vendorOrderId: number };
      const body = req.validated?.body as Parameters<typeof vendorService.updateVendorOrderStatus>[2];
      await vendorService.updateVendorOrderStatus(req.user!.sub, vendorOrderId, body);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

vendorRouter.get('/orders/:vendorOrderId/shipments', validate({ params: vendorOrderParamSchema }), async (req, res, next) => {
  try {
    const { vendorOrderId } = req.validated?.params as { vendorOrderId: number };
    res.json(await vendorService.listShipments(req.user!.sub, vendorOrderId));
  } catch (err) {
    next(err);
  }
});

vendorRouter.patch(
  '/orders/:vendorOrderId/shipments/:shipmentId',
  validate({
    params: vendorOrderParamSchema.extend({ shipmentId: idParamSchema.shape.id }),
    body: shipmentPatchSchema,
  }),
  async (req, res, next) => {
    try {
      const params = req.validated?.params as { vendorOrderId: number; shipmentId: number };
      const body = req.validated?.body as Parameters<typeof vendorService.updateShipment>[3];
      res.json(await vendorService.updateShipment(req.user!.sub, params.vendorOrderId, params.shipmentId, body));
    } catch (err) {
      next(err);
    }
  },
);

// ---------- Promotions ----------
vendorRouter.get('/promotions', async (req, res, next) => {
  try {
    res.json(await vendorService.listPromotions(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

vendorRouter.post('/promotions', validate({ body: promotionSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof vendorService.createPromotion>[1];
    res.status(201).json(await vendorService.createPromotion(req.user!.sub, body));
  } catch (err) {
    next(err);
  }
});

vendorRouter.patch('/promotions/:id', validate({ params: idParamSchema, body: promotionPatchSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as Parameters<typeof vendorService.updatePromotion>[2];
    res.json(await vendorService.updatePromotion(req.user!.sub, id, body));
  } catch (err) {
    next(err);
  }
});

vendorRouter.delete('/promotions/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    await vendorService.deletePromotion(req.user!.sub, id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Dashboard ----------
vendorRouter.get('/sales-summary', async (req, res, next) => {
  try {
    res.json(await vendorService.getSalesSummary(req.user!.sub));
  } catch (err) {
    next(err);
  }
});
