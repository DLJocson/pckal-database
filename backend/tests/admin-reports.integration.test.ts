/*
    File: backend/tests/admin-reports.integration.test.ts
    Target Object(s): /api/admin/*; Users/User_Roles/Roles/Vendors/Categories/Products/specs/Vendor_Products/Inventory; reportQueries + RFC-4180 CSV
    Description: Integration tests for the admin console and analytical reports: RBAC enforcement (administrator-only), user/vendor/category/product/listing CRUD, category parent-cycle prevention, transactional product+spec creation, report JSON shape, and .csv download headers/content.
    Prerequisites: backend/src/app.ts, seeded admin_marco (administrator), dba-grade adminPool privileges
*/

import { afterAll, describe, expect, it } from 'vitest';
import { api, auth, closeTestPools, loginAs } from './test-utils';

afterAll(async () => {
  await closeTestPools();
});

describe('admin RBAC', () => {
  it('rejects non-admin users with 403', async () => {
    const session = await loginAs('juan_dc');
    const res = await (await api()).get('/api/admin/users').set(auth(session.token));
    expect(res.status).toBe(403);
  });

  it('rejects vendor-role users with 403', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api()).get('/api/admin/products').set(auth(session.token));
    expect(res.status).toBe(403);
  });
});

describe('admin users CRUD', () => {
  it('lists users without password hashes', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api()).get('/api/admin/users').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(19);
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
    expect(JSON.stringify(res.body)).not.toContain('$2');
  });

  it('creates a user with roles and bcrypt-hashed password', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api())
      .post('/api/admin/users')
      .set(auth(session.token))
      .send({
        username: 'itest_user',
        email: 'itest@example.com',
        password: 'ITest#Pass2026',
        fullName: 'Integration Test User',
        roles: ['customer'],
      });
    expect(res.status).toBe(201);
    expect(res.body.username).toBe('itest_user');
    expect(res.body.roles).toContain('customer');

    // New user can log in.
    const login = await (await api()).post('/api/auth/login').send({
      identifier: 'itest_user',
      password: 'ITest#Pass2026',
    });
    expect(login.status).toBe(200);

    await (await api()).delete(`/api/admin/users/${res.body.id}`).set(auth(session.token));
  });

  it('protects the sole active administrator from deletion, suspension, or role removal', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);
    const adminId = session.user.id;

    const delSelf = await (await api()).delete(`/api/admin/users/${adminId}`).set(h);
    expect(delSelf.status).toBe(400);
    expect(delSelf.body.error.code).toBe('SELF_ACTION_FORBIDDEN');

    const suspendSelf = await (await api()).patch(`/api/admin/users/${adminId}`).set(h).send({ status: 'suspended' });
    expect(suspendSelf.status).toBe(400);
    expect(suspendSelf.body.error.code).toBe('SELF_ACTION_FORBIDDEN');

    const dropRole = await (await api()).patch(`/api/admin/users/${adminId}`).set(h).send({ roles: ['customer'] });
    expect(dropRole.status).toBe(400);
    expect(dropRole.body.error.code).toBe('SELF_ACTION_FORBIDDEN');
  });
});

describe('admin categories', () => {
  it('prevents parent-category cycles', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);

    // CPUs (id 2) is a child of PC Components (id 1). Try to make PC Components a child of CPUs.
    const res = await (await api())
      .patch('/api/admin/categories/1')
      .set(h)
      .send({ parentId: 2 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CATEGORY_CYCLE');
  });
});

describe('admin products', () => {
  it('creates a CPU product with specs transactionally, then deletes it', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);

    const created = await (await api())
      .post('/api/admin/products')
      .set(h)
      .send({
        name: 'ITest CPU 9000',
        brand: 'TestBrand',
        modelNumber: 'ITEST-9000',
        categoryId: 2,
        type: 'cpu',
        cpu: {
          socketType: 'AM5',
          coreCount: 16,
          threadCount: 32,
          baseClockGhz: 4.5,
          boostClockGhz: 5.7,
          tdpWatts: 170,
        },
      });
    expect(created.status).toBe(201);
    expect(created.body.type).toBe('cpu');
    expect(created.body.listingCount).toBe(0);

    const detail = await (await api()).get(`/api/admin/products/${created.body.id}`).set(h);
    expect(detail.status).toBe(200);
    expect(detail.body.type).toBe('cpu');

    const del = await (await api()).delete(`/api/admin/products/${created.body.id}`).set(h);
    expect(del.status).toBe(204);
  });

  it('lists products with spec-derived type and embedded cpu/gpu summaries', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api()).get('/api/admin/products').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(50);
    const types = new Set(res.body.map((p: { type: string }) => p.type));
    expect(types.has('cpu')).toBe(true);
    expect(types.has('gpu')).toBe(true);
    const cpu = res.body.find((p: { type: string }) => p.type === 'cpu');
    expect(cpu.cpu).toBeTruthy();
    expect(cpu.cpu.socketType).toBeTruthy();
  });

  it('preserves CPU_Specifications when PATCH /api/admin/products/:id omits type', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);

    const created = await (await api()).post('/api/admin/products').set(h).send({
      name: 'ITest CPU Spec Preserve',
      brand: 'TestBrand',
      modelNumber: 'ITEST-PRESERVE',
      categoryId: 2,
      type: 'cpu',
      cpu: {
        socketType: 'AM5',
        coreCount: 8,
        threadCount: 16,
        baseClockGhz: 4.2,
        boostClockGhz: 5.0,
        tdpWatts: 120,
      },
    });
    expect(created.status).toBe(201);

    try {
      const patched = await (await api())
        .patch(`/api/admin/products/${created.body.id}`)
        .set(h)
        .send({ name: 'ITest CPU Spec Preserved Name' });
      expect(patched.status).toBe(200);
      expect(patched.body.type).toBe('cpu');
      expect(patched.body.cpu).toBeTruthy();
      expect(patched.body.cpu.socketType).toBe('AM5');
    } finally {
      await (await api()).delete(`/api/admin/products/${created.body.id}`).set(h);
    }
  });
});

describe('admin vendors & listings oversight', () => {
  it('exposes aggregate seller ratings on GET /api/admin/vendors', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api()).get('/api/admin/vendors').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(15);
    expect(res.body[0]).toHaveProperty('avgSellerRating');
    expect(res.body[0]).toHaveProperty('sellerRatingCount');
  });

  it('lists all vendor listings with promotional pricing and supports POST + PATCH /api/admin/listings', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);
    const listRes = await (await api()).get('/api/admin/listings').set(h);
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBeGreaterThanOrEqual(80);
    expect(listRes.body[0]).toHaveProperty('vendorName');
    expect(listRes.body[0]).toHaveProperty('vendorSku');
    expect(listRes.body[0]).toHaveProperty('effectivePrice');
    expect(listRes.body[0]).toHaveProperty('discountPerUnit');
    expect(listRes.body[0]).toHaveProperty('hasPromotion');

    const created = await (await api()).post('/api/admin/listings').set(h).send({
      vendorId: 2,
      productId: 26,
      vendorSku: 'BB-ITEST-ADMIN-B580',
      price: 15200,
      quantityOnHand: 3,
      lowStockThreshold: 2,
    });
    expect(created.status).toBe(201);
    expect(created.body.vendorName).toBe('Byte Bazaar PH');
    expect(created.body.quantityOnHand).toBe(3);

    const vpId = Number(created.body.vendorProductId);
    try {
      const patched = await (await api())
        .patch(`/api/admin/listings/${vpId}`)
        .set(h)
        .send({ price: 14800, quantityOnHand: 5 });
      expect(patched.status).toBe(200);
      expect(patched.body.vendorName).toBe('Byte Bazaar PH');
      expect(patched.body.price).toBe(14800);
      expect(patched.body.quantityOnHand).toBe(5);
    } finally {
      const { adminPool } = await import('../src/config/database.config');
      await adminPool.query(`DELETE FROM Inventory_Transactions WHERE vendor_product_id = ?`, [vpId]);
      await adminPool.query(`DELETE FROM Vendor_Products WHERE vendor_product_id = ?`, [vpId]);
    }
  });
});

describe('admin reports', () => {
  it('serves every named report as JSON', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);
    const reports = [
      'best-selling-products',
      'monthly-sales',
      'vendor-sales-summary',
      'low-stock-inventory',
      'product-ratings',
      'vendor-ratings',
      'multi-vendor-orders',
      'never-ordered-customers',
      'unreviewed-completed-items',
      'discount-impact',
      'top-customers',
    ];
    for (const name of reports) {
      const res = await (await api()).get(`/api/admin/reports/${name}`).set(h);
      expect(res.status, name).toBe(200);
      expect(res.body.report).toBe(name);
      expect(Array.isArray(res.body.columns)).toBe(true);
      expect(Array.isArray(res.body.rows)).toBe(true);
    }
  });

  it('serves CSV with proper headers and content type', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api())
      .get('/api/admin/reports/monthly-sales.csv')
      .set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('monthly-sales.csv');
    const lines = res.text.split('\r\n').filter(Boolean);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0]).toContain('sales_year');
  });

  it('404s for unknown report names', async () => {
    const session = await loginAs('admin_marco');
    const res = await (await api())
      .get('/api/admin/reports/not-a-report')
      .set(auth(session.token));
    expect(res.status).toBe(404);
  });

  it('emits a CSV header row matching the JSON columns for every report', async () => {
    const session = await loginAs('admin_marco');
    const h = auth(session.token);
    const reports = [
      'best-selling-products',
      'monthly-sales',
      'vendor-sales-summary',
      'low-stock-inventory',
      'product-ratings',
      'vendor-ratings',
      'multi-vendor-orders',
      'never-ordered-customers',
      'unreviewed-completed-items',
      'discount-impact',
      'top-customers',
    ];
    const csvEscape = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    for (const name of reports) {
      const json = await (await api()).get(`/api/admin/reports/${name}`).set(h);
      const csv = await (await api()).get(`/api/admin/reports/${name}.csv`).set(h);
      expect(csv.status, name).toBe(200);
      const headerLine = csv.text.split('\r\n')[0];
      const expectedHeader = json.body.columns.map(csvEscape).join(',');
      expect(headerLine, name).toBe(expectedHeader);
      // Even a 0-row report must still produce the header line.
      expect(csv.text.trim().length).toBeGreaterThan(0);
    }
  });

  it('neutralizes spreadsheet formula injection in CSV export while keeping numeric negatives unquoted', async () => {
    const { toCsvValue } = await import('../src/services/reports.service');
    expect(toCsvValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(toCsvValue('+cmd|calc')).toBe("'+cmd|calc");
    expect(toCsvValue('-1+1')).toBe("'-1+1");
    expect(toCsvValue(-42.5)).toBe('-42.5');
    expect(toCsvValue('hello, "world"')).toBe('"hello, ""world"""');
  });
});
