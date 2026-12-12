/*
    File: backend/src/routes/auth.routes.ts
    Target Object(s): POST /api/auth/login, GET /api/auth/me, POST /api/auth/switch-context
    Description: Auth route controller. Login verifies credentials via auth.service, /me returns the authenticated principal, and switch-context validates role ownership and issues a refreshed JWT for dual-role workspace switching.
    Prerequisites: backend/src/services/auth.service.ts, authentication.middleware.ts, validation.middleware.ts, loginSchema/switchContextSchema
*/

import { Router } from 'express';
import { login, me, switchContext } from '../services/auth.service';
import { authenticate, requireAuth } from '../middleware/authentication.middleware';
import { validate } from '../middleware/validation.middleware';
import { loginSchema, switchContextSchema } from '../types/dto.types';

export const authRouter = Router();

authRouter.post('/login', validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof login>[0];
    res.json(await login(body));
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, requireAuth, async (req, res, next) => {
  try {
    res.json(await me(req.user!.sub, req.user!.activeRole));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/switch-context', authenticate, requireAuth, validate({ body: switchContextSchema }), async (req, res, next) => {
  try {
    const body = req.validated?.body as Parameters<typeof switchContext>[1];
    res.json(await switchContext(req.user!.sub, body));
  } catch (err) {
    next(err);
  }
});
