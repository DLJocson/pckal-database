/*
    File: backend/src/routes/catalog.routes.ts
    Target Object(s): GET /api/categories, /api/products, /api/products/compare, /api/products/:id, /api/products/:id/offers, /api/promotions, /api/vendors/:id/storefront, /api/products/:id/reviews, /api/vendors/:id/reviews
    Description: Public catalog route controller (no auth required). Thin wrappers over catalog.service with Zod query/param validation.
    Prerequisites: backend/src/services/catalog.service.ts, validation.middleware.ts, productQuerySchema/compareQuerySchema/idParamSchema
*/

import { Router } from 'express';
import {
  compareProducts,
  getProduct,
  getProductOffers,
  getStorefront,
  listCategories,
  listProductReviews,
  listPromotions,
  listVendorReviews,
  searchProducts,
} from '../services/catalog.service';
import { validate } from '../middleware/validation.middleware';
import { compareQuerySchema, idParamSchema, productQuerySchema } from '../types/dto.types';

export const catalogRouter = Router();

catalogRouter.get('/categories', async (_req, res, next) => {
  try {
    res.json(await listCategories());
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/products', validate({ query: productQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated?.query as Parameters<typeof searchProducts>[0];
    res.json(await searchProducts(query));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/products/compare', validate({ query: compareQuerySchema }), async (req, res, next) => {
  try {
    const query = req.validated?.query as Parameters<typeof compareProducts>[0];
    res.json(await compareProducts(query));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/products/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await getProduct(id));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/products/:id/offers', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await getProductOffers(id));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/products/:id/reviews', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await listProductReviews(id));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/promotions', async (_req, res, next) => {
  try {
    res.json(await listPromotions());
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/vendors/:id/storefront', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await getStorefront(id));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/vendors/:id/reviews', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await listVendorReviews(id));
  } catch (err) {
    next(err);
  }
});
