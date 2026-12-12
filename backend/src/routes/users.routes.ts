/*
    File: backend/src/routes/users.routes.ts
    Target Object(s): GET /api/users/me, PATCH /api/users/me
    Description: Profile route controller for the authenticated customer. Delegates to users.service for read/update of own profile fields and optional password change.
    Prerequisites: backend/src/services/users.service.ts, authentication.middleware.ts, updateProfileSchema
*/

import { Router } from 'express';
import { getProfile, updateProfile } from '../services/users.service';
import { authenticate, requireAuth } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { updateProfileSchema } from '../types/dto.types';

export const usersRouter = Router();

usersRouter.get('/me', authenticate, requireAuth, async (req, res, next) => {
  try {
    res.json(await getProfile(req.user!.sub, req.user!.activeRole));
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me', authenticate, requireAuth, validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof updateProfile>[2];
    res.json(await updateProfile(req.user!.sub, req.user!.activeRole, body));
  } catch (err) {
    next(err);
  }
});
