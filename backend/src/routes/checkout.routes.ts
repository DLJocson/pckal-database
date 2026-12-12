/*
    File: backend/src/routes/checkout.routes.ts
    Target Object(s): POST /api/checkout
    Description: Checkout route controller. Requires customer auth; delegates atomic order creation to checkout.service which calls sp_checkout_cart.
    Prerequisites: backend/src/services/checkout.service.ts, checkoutSchema
*/

import { Router } from 'express';
import { checkout } from '../services/checkout.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { checkoutSchema } from '../types/dto.types';

export const checkoutRouter = Router();

checkoutRouter.post('/', authenticate, requireAuth, requireActiveRole('customer'), validate({ body: checkoutSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof checkout>[1];
    res.status(201).json(await checkout(req.user!.sub, body));
  } catch (err) {
    next(err);
  }
});
