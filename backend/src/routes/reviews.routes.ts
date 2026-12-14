/*
    File: backend/src/routes/reviews.routes.ts
    Target Object(s): POST /api/order-items/:id/reviews
    Description: Review route controller (mounted at /api). Verified-buyer gating (ownership + succeeded payment + completed vendor suborder) enforced in reviews.service; seller_rating defaults to product_rating when omitted.
    Prerequisites: backend/src/services/reviews.service.ts, idParamSchema, createReviewSchema
*/

import { Router } from 'express';
import { createReview, updateReview } from '../services/reviews.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { createReviewSchema, idParamSchema, updateReviewSchema } from '../types/dto.types';

export const reviewsRouter = Router();

reviewsRouter.post(
  '/order-items/:id/reviews',
  authenticate,
  requireAuth,
  requireActiveRole('customer'),
  validate({ params: idParamSchema, body: createReviewSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated?.params as { id: number };
      const body = req.validated?.body as Parameters<typeof createReview>[2];
      res.status(201).json(await createReview(req.user!.sub, id, body));
    } catch (err) {
      next(err);
    }
  },
);

reviewsRouter.patch(
  '/reviews/:id',
  authenticate,
  requireAuth,
  requireActiveRole('customer'),
  validate({ params: idParamSchema, body: updateReviewSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated?.params as { id: number };
      const body = req.validated?.body as Parameters<typeof updateReview>[2];
      res.json(await updateReview(req.user!.sub, id, body));
    } catch (err) {
      next(err);
    }
  },
);
