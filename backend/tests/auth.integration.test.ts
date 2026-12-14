/*
    File: backend/tests/auth.integration.test.ts
    Target Object(s): POST /api/auth/login, GET /api/auth/me, POST /api/auth/switch-context; Users/User_Roles/Roles/Vendors
    Description: Integration tests for authentication flows and profile updates: valid/invalid bcrypt login, token issuance, /me principal shape, dual-role context switching, PATCH /api/users/me partial-update semantics, and 401/403 guards. Runs against the app factory from src/app.ts via supertest with a seeded disposable database.
    Prerequisites: backend/src/app.ts, backend/tests seeded pckal_db (database/02_sample_data), backend/.env test credentials
*/

import { afterAll, describe, expect, it } from 'vitest';
import { api, auth, closeTestPools, loginAs } from './test-utils';

afterAll(async () => {
  await closeTestPools();
});

describe('POST /api/auth/login', () => {
  it('logs in a customer with valid credentials and returns a JWT', async () => {
    const res = await (await api()).post('/api/auth/login').send({
      identifier: 'juan_dc',
      password: 'Pckal#Demo2026',
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(res.body.user.username).toBe('juan_dc');
    expect(res.body.user.roles).toContain('customer');
    expect(res.body.user.activeRole).toBe('customer');
    expect(res.body.user).not.toHaveProperty('password_hash');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password with 401', async () => {
    const res = await (await api()).post('/api/auth/login').send({
      identifier: 'juan_dc',
      password: 'wrong-password',
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects an unknown identifier with 401', async () => {
    const res = await (await api()).post('/api/auth/login').send({
      identifier: 'nobody_here',
      password: 'Pckal#Demo2026',
    });
    expect(res.status).toBe(401);
  });

  it('rejects malformed bodies with 400', async () => {
    const res = await (await api()).post('/api/auth/login').send({ identifier: 'juan_dc' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not expose account status on wrong password for suspended users', async () => {
    const res = await (await api()).post('/api/auth/login').send({
      identifier: 'carlo_b',
      password: 'wrong-password',
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects suspended user with 403 ACCOUNT_INACTIVE when password is valid', async () => {
    const res = await (await api()).post('/api/auth/login').send({
      identifier: 'carlo_b',
      password: 'Pckal#Demo2026',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});

describe('live account-status guard on existing JWTs', () => {
  it('blocks /api/auth/me once an active user is suspended in DB', async () => {
    const session = await loginAs('sofia_m');
    const { adminPool } = await import('../src/config/database.config');
    try {
      await adminPool.query(`UPDATE Users SET account_status = 'suspended' WHERE username = 'sofia_m'`);
      const res = await (await api()).get('/api/auth/me').set(auth(session.token));
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
    } finally {
      await adminPool.query(`UPDATE Users SET account_status = 'active' WHERE username = 'sofia_m'`);
    }
  });
});

describe('GET /api/auth/me', () => {
  it('returns the authenticated principal without password material', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api()).get('/api/auth/me').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('admin_marco');
    expect(res.body.roles).toContain('administrator');
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('rejects missing and invalid tokens with 401', async () => {
    const noToken = await (await api()).get('/api/auth/me');
    expect(noToken.status).toBe(401);
    const badToken = await (await api()).get('/api/auth/me').set(auth('not.a.token'));
    expect(badToken.status).toBe(401);
  });
});

describe('POST /api/auth/switch-context', () => {
  it('switches a dual-role user between customer and vendor contexts', async () => {
    const session = await loginAs('bytebazaar_ken');
    expect(session.user.roles.sort()).toEqual(['customer', 'vendor']);

    const toVendor = await (await api())
      .post('/api/auth/switch-context')
      .set(auth(session.token))
      .send({ role: 'vendor' });
    expect(toVendor.status).toBe(200);
    expect(toVendor.body.activeRole).toBe('vendor');
    expect(toVendor.body.token).toBeTruthy();

    const backToCustomer = await (await api())
      .post('/api/auth/switch-context')
      .set(auth(toVendor.body.token))
      .send({ role: 'customer' });
    expect(backToCustomer.status).toBe(200);
    expect(backToCustomer.body.activeRole).toBe('customer');
  });

  it('rejects switching to a role the user does not hold', async () => {
    const session = await loginAs('juan_dc');
    const res = await (await api())
      .post('/api/auth/switch-context')
      .set(auth(session.token))
      .send({ role: 'administrator' });
    expect(res.status).toBe(403);
  });

  it('rejects vendor context for a user with no vendor account', async () => {
    // maria_s has only the customer role; force-check via a role she does hold is covered above.
    const session = await loginAs('maria_s');
    const res = await (await api())
      .post('/api/auth/switch-context')
      .set(auth(session.token))
      .send({ role: 'vendor' });
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/users/me', () => {
  it('preserves omitted fields and clears fields explicitly set to null', async () => {
    const session = await loginAs('juan_dc');
    const h = auth(session.token);

    const before = await (await api()).get('/api/users/me').set(h);
    expect(before.status).toBe(200);
    const orig = {
      fullName: before.body.fullName as string,
      phone: (before.body.phone ?? null) as string | null,
      address: (before.body.address ?? null) as string | null,
    };

    try {
      const set = await (await api())
        .patch('/api/users/me')
        .set(h)
        .send({ phone: '0917-000-0000', address: '123 Test St' });
      expect(set.status).toBe(200);

      // A partial PATCH must not wipe phone/address back to NULL.
      const partial = await (await api())
        .patch('/api/users/me')
        .set(h)
        .send({ fullName: 'Juan Partial' });
      expect(partial.status).toBe(200);
      expect(partial.body.fullName).toBe('Juan Partial');
      expect(partial.body.phone).toBe('0917-000-0000');
      expect(partial.body.address).toBe('123 Test St');

      // An explicit null clears the nullable field.
      const cleared = await (await api())
        .patch('/api/users/me')
        .set(h)
        .send({ phone: null });
      expect(cleared.status).toBe(200);
      expect(cleared.body.phone ?? null).toBeNull();
      expect(cleared.body.address).toBe('123 Test St');
    } finally {
      await (await api())
        .patch('/api/users/me')
        .set(h)
        .send({ fullName: orig.fullName, phone: orig.phone, address: orig.address });
    }
  });
});
