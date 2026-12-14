/*
    File: backend/src/app.ts
    Target Object(s): Express app factory, middleware registration, /api route mounting, health endpoint
    Description: Builds and exports the Express application without starting the HTTP listener. Registers JSON parsing, CORS, helmet, authentication/error/validation middleware, and mounts all route modules under /api so the app can be exercised by supertest integration tests.
    Prerequisites: backend/src/server.ts (entry that calls listen), backend/src/routes/*.routes.ts, backend/src/middleware/*.middleware.ts
*/

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/environment.config';
import { authRouter } from './routes/auth.routes';
import { usersRouter } from './routes/users.routes';
import { catalogRouter } from './routes/catalog.routes';
import { cartRouter } from './routes/cart.routes';
import { checkoutRouter } from './routes/checkout.routes';
import { ordersRouter } from './routes/orders.routes';
import { reviewsRouter } from './routes/reviews.routes';
import { vendorRouter } from './routes/vendor.routes';
import { adminRouter } from './routes/admin.routes';
import { pingPools } from './config/database.config';
import { errorHandlerMiddleware, notFoundHandler } from './middleware/error-handler.middleware';
import { sqlTraceMiddleware } from './observability/sql-trace';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',').map((o) => o.trim()) : true,
      exposedHeaders: ['Content-Disposition', 'X-PCKAL-SQL-Trace'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.SQL_TRACE_ENABLED) {
    app.use(sqlTraceMiddleware);
  }

  app.get('/api/health', async (_req, res) => {
    const pools = await pingPools().catch(() => null);
    const healthy = pools !== null && Object.values(pools).every(Boolean);
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', pools });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api', catalogRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/checkout', checkoutRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api', reviewsRouter);
  app.use('/api/vendor', vendorRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandlerMiddleware);

  return app;
}
