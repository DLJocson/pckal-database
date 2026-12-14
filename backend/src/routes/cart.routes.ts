/*
    File: backend/src/routes/cart.routes.ts
    Target Object(s): GET /api/cart, POST /api/cart/items, PATCH /api/cart/items/:id, DELETE /api/cart/items/:id
    Description: Customer cart route controller. All endpoints require authentication; item mutations enforce cart ownership inside cart.service. DELETE relies on pckal_app_readwrite's Cart_Items DELETE grant.
    Prerequisites: backend/src/services/cart.service.ts, authentication.middleware.ts, addCartItemSchema/updateCartItemSchema
*/

import { Router } from 'express';
import { addItem, getCart, removeItem, updateItem } from '../services/cart.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { addCartItemSchema, updateCartItemSchema } from '../types/dto.types';
import { z } from 'zod';

const cartItemParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const cartRouter = Router();

cartRouter.use(authenticate, requireAuth, requireActiveRole('customer'));

cartRouter.get('/', async (req, res, next) => {
  try {
    res.json(await getCart(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

cartRouter.post('/items', validate({ body: addCartItemSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as { vendorProductId: number; quantity: number };
    res.json(await addItem(req.user!.sub, body.vendorProductId, body.quantity));
  } catch (err) {
    next(err);
  }
});

cartRouter.patch('/items/:id', validate({ params: cartItemParamSchema, body: updateCartItemSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    const body = req.validated?.body as { quantity: number };
    res.json(await updateItem(req.user!.sub, id, body.quantity));
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/items/:id', validate({ params: cartItemParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await removeItem(req.user!.sub, id));
  } catch (err) {
    next(err);
  }
});
