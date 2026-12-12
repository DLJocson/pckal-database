/*
    File: backend/tests/test-utils.ts
    Target Object(s): supertest app wrapper, token helpers for seeded sample users
    Description: Shared integration-test utilities: builds the Express app once per suite, logs in as seeded sample users (password Pckal#Demo2026), and returns authenticated supertest agents. Also closes mysql2 pools on teardown.
    Prerequisites: backend/src/app.ts, backend/.env test DB credentials, database/02_sample_data users
*/

import request from 'supertest';
import type { Express } from 'express';
import type { RoleName } from '../src/types/auth.types';

export const DEMO_PASSWORD = 'Pckal#Demo2026';

export interface TestUser {
  token: string;
  id: number;
  username: string;
  roles: RoleName[];
  activeRole: RoleName;
  vendorId: number | null;
}

let app: Express | null = null;

export async function getApp(): Promise<Express> {
  if (!app) {
    const { createApp } = await import('../src/app');
    app = createApp();
  }
  return app;
}

export async function api() {
  return request(await getApp());
}

export interface TestSession {
  token: string;
  user: TestUser;
}

export async function loginAs(username: string, password = DEMO_PASSWORD): Promise<TestSession> {
  const res = await (await api())
    .post('/api/auth/login')
    .send({ identifier: username, password });
  if (res.status !== 200) {
    throw new Error(`loginAs(${username}) failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body as TestSession;
}

export function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export async function closeTestPools(): Promise<void> {
  const { closeAllPools } = await import('../src/config/database.config');
  await closeAllPools();
}
