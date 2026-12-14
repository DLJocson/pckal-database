/*
    File: backend/src/config/environment.config.ts
    Target Object(s): process.env validation (PORT, NODE_ENV, DB_*, JWT_SECRET, JWT_EXPIRES_IN)
    Description: Centralized, validated environment configuration. Parses and type-checks required variables at startup via Zod and exports a typed config object consumed by database pools, auth middleware, and server bootstrap.
    Prerequisites: backend/.env.example values; database/05_security service accounts
*/

import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_NAME: z.string().min(1),
  DB_READONLY_USER: z.string().min(1),
  DB_READONLY_PASSWORD: z.string().default(''),
  DB_APP_USER: z.string().min(1),
  DB_APP_PASSWORD: z.string().default(''),
  DB_INVENTORY_USER: z.string().min(1),
  DB_INVENTORY_PASSWORD: z.string().default(''),
  DB_VENDOR_USER: z.string().min(1),
  DB_VENDOR_PASSWORD: z.string().default(''),
  DB_ADMIN_USER: z.string().min(1),
  DB_ADMIN_PASSWORD: z.string().default(''),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().min(1).default('8h'),
  CORS_ORIGIN: z.string().optional(), // comma-separated allowlist; unset = reflect any origin
  ENABLE_SQL_TRACE: z.enum(['true', 'false']).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = {
  ...parsed.data,
  SQL_TRACE_ENABLED:
    parsed.data.ENABLE_SQL_TRACE !== undefined
      ? parsed.data.ENABLE_SQL_TRACE === 'true'
      : parsed.data.NODE_ENV !== 'production',
};
export type Env = typeof env;
