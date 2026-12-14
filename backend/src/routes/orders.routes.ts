/*
    File: backend/src/routes/orders.routes.ts
    Target Object(s): GET /api/orders, GET /api/orders/:id
    Description: Customer order route controller. Lists and details own orders with derived overall_status; ownership enforced by user_id filter in orders.service.
    Prerequisites: backend/src/services/orders.service.ts, idParamSchema
*/

import { Router } from 'express';
import { getOrder, listOrders } from '../services/orders.service';
import { authenticate, requireAuth, requireActiveRole } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { idParamSchema } from '../types/dto.types';

export const ordersRouter = Router();

ordersRouter.use(authenticate, requireAuth, requireActiveRole('customer'));

ordersRouter.get('/', async (req, res, next) => {
  try {
    res.json(await listOrders(req.user!.sub));
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated?.params as { id: number };
    res.json(await getOrder(req.user!.sub, id));
  } catch (err) {
    next(err);
  }
});
