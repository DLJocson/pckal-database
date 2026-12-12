/*
    File: backend/src/config/database.config.ts
    Target Object(s): mysql2 connection pools for svc_pckal_readonly / svc_pckal_app / svc_pckal_inventory / svc_pckal_vendor / svc_pckal_admin
    Description: Creates and exports one mysql2/promise pool per least-privilege service role defined in database/05_security, plus a closeAllPools helper used by server.ts graceful shutdown and test teardown.
    Prerequisites: backend/src/config/environment.config.ts; MySQL roles/grants from database/05_security/01-03
*/

import mysql from 'mysql2/promise';
import { env } from './environment.config';
import { instrumentPool } from '../observability/sql-trace';

function makePool(user: string, password: string): mysql.Pool {
  return mysql.createPool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user,
    password,
    database: env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    namedPlaceholders: false,
    allowPublicKeyRetrieval: true,
    // Return DECIMAL/BIGINT as JS numbers so mappers and JSON responses never
    // leak numeric strings that break frontend arithmetic.
    decimalNumbers: true,
    supportBigNumbers: true,
    bigNumberStrings: false,
  });
}

export const readonlyPool = instrumentPool(makePool(env.DB_READONLY_USER, env.DB_READONLY_PASSWORD));
export const appPool = instrumentPool(makePool(env.DB_APP_USER, env.DB_APP_PASSWORD));
export const inventoryPool = instrumentPool(makePool(env.DB_INVENTORY_USER, env.DB_INVENTORY_PASSWORD));
export const vendorPool = instrumentPool(makePool(env.DB_VENDOR_USER, env.DB_VENDOR_PASSWORD));
export const adminPool = instrumentPool(makePool(env.DB_ADMIN_USER, env.DB_ADMIN_PASSWORD));

export const pools = {
  readonly: readonlyPool,
  app: appPool,
  inventory: inventoryPool,
  vendor: vendorPool,
  admin: adminPool,
} as const;

export type PoolName = keyof typeof pools;

export async function pingPools(): Promise<Record<PoolName, boolean>> {
  const entries = await Promise.all(
    (Object.keys(pools) as PoolName[]).map(async (name) => {
      try {
        await pools[name].query('SELECT 1');
        return [name, true] as const;
      } catch {
        return [name, false] as const;
      }
    }),
  );
  return Object.fromEntries(entries) as Record<PoolName, boolean>;
}

export async function closeAllPools(): Promise<void> {
  await Promise.all(Object.values(pools).map((p) => p.end()));
}
