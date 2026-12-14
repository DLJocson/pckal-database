/*
    File: backend/tests/vendor.integration.test.ts
    Target Object(s): /api/vendor/*; Vendors/Vendor_Products/Inventory/Inventory_Transactions/Promotions/Vendor_Orders/Shipments; sp_adjust_inventory, sp_update_vendor_order_status
    Description: Integration tests for the vendor workspace: profile read/update, listing CRUD, cross-vendor ownership isolation (403), negative-stock rejection via sp_adjust_inventory (400), promotion overlap trigger rejection (400), and the 4-parameter sp_update_vendor_order_status with Shipments sync.
    Prerequisites: backend/src/app.ts, seeded vendors (pixelforge_rina=vendor 1, corezone_lia=vendor 3, bytebazaar_ken=vendor 2 dual-role)
*/

import { afterAll, describe, expect, it } from 'vitest';
import { api, auth, closeTestPools, loginAs } from './test-utils';

afterAll(async () => {
  await closeTestPools();
});

describe('vendor profile', () => {
  it('returns and updates own storefront profile', async () => {
    const session = await loginAs('pixelforge_rina');
    const h = auth(session.token);

    const me = await (await api()).get('/api/vendor/me').set(h);
    expect(me.status).toBe(200);
    expect(me.body.storeName).toBe('PixelForge Computers');
    expect(me.body).not.toHaveProperty('contact_email');

    const updated = await (await api()).patch('/api/vendor/me').set(h).send({
      description: 'Updated storefront description for integration test.',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.description).toBe('Updated storefront description for integration test.');
  });

  it('rejects vendor endpoints for non-vendor active role', async () => {
    const session = await loginAs('juan_dc'); // customer only
    const res = await (await api()).get('/api/vendor/me').set(auth(session.token));
    expect(res.status).toBe(403);
  });
});

describe('vendor listings', () => {
  it('lists own listings with stock', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api()).get('/api/vendor/listings').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty('vendorSku');
    expect(res.body[0]).toHaveProperty('quantityOnHand');
  });

  it('blocks cross-vendor listing mutation with 403/404', async () => {
    const session = await loginAs('pixelforge_rina');
    // vendor_product_id 8 belongs to Byte Bazaar (vendor 2).
    const res = await (await api())
      .patch('/api/vendor/listings/8')
      .set(auth(session.token))
      .send({ price: 1 });
    expect([403, 404]).toContain(res.status);
  });

  it('returns 403 when trying to delete another vendor\'s referenced listing', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api())
      .delete('/api/vendor/listings/8')
      .set(auth(session.token));
    expect(res.status).toBe(403);
  });

  it('reconciles listing stock creation and updates through Inventory_Transactions', async () => {
    const session = await loginAs('pixelforge_rina');
    const h = auth(session.token);
    const created = await (await api()).post('/api/vendor/listings').set(h).send({
      productId: 26,
      vendorSku: 'PF-ITEST-B580',
      price: 14900,
      quantityOnHand: 4,
      lowStockThreshold: 2,
    });
    expect(created.status).toBe(201);
    const vpId = Number(created.body.vendorProductId);

    try {
      const updated = await (await api())
        .patch(`/api/vendor/listings/${vpId}`)
        .set(h)
        .send({ quantityOnHand: 7 });
      expect(updated.status).toBe(200);
      expect(updated.body.quantityOnHand).toBe(7);

      const txns = await (await api()).get(`/api/vendor/inventory/${vpId}/transactions`).set(h);
      expect(txns.status).toBe(200);
      expect(txns.body.length).toBe(2);
      expect(txns.body[0].balanceAfter).toBe(7);
      expect(txns.body[1].balanceAfter).toBe(4);
    } finally {
      const { adminPool } = await import('../src/config/database.config');
      await adminPool.query(`DELETE FROM Inventory_Transactions WHERE vendor_product_id = ?`, [vpId]);
      await adminPool.query(`DELETE FROM Vendor_Products WHERE vendor_product_id = ?`, [vpId]);
    }
  });
});

describe('inventory adjustments', () => {
  it('rejects cross-vendor inventory access with 403', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api())
      .post('/api/vendor/inventory/8/adjust')
      .set(auth(session.token))
      .send({ transactionType: 'restock', quantityChange: 5, reason: 'test' });
    expect(res.status).toBe(403);
  });

  it('rejects adjustments that would drive stock negative (400)', async () => {
    const session = await loginAs('pixelforge_rina');
    // vendor_product_id 1 has qty 8; try to remove 999.
    const res = await (await api())
      .post('/api/vendor/inventory/1/adjust')
      .set(auth(session.token))
      .send({ transactionType: 'adjustment', quantityChange: -999, reason: 'overdraw test' });
    expect(res.status).toBe(400);
  });

  it('applies a valid restock and records the transaction', async () => {
    const session = await loginAs('pixelforge_rina');
    const h = auth(session.token);

    const before = await (await api()).get('/api/vendor/inventory').set(h);
    const row = before.body.find((r: { vendor_product_id?: number; vendorProductId?: number }) =>
      (r.vendor_product_id ?? r.vendorProductId) === 1,
    );
    const beforeQty = Number(row?.quantity_on_hand ?? row?.quantityOnHand ?? 0);

    const res = await (await api())
      .post('/api/vendor/inventory/1/adjust')
      .set(h)
      .send({ transactionType: 'restock', quantityChange: 2, reason: 'integration restock' });
    expect(res.status).toBe(200);
    expect(res.body.vendorProductId).toBe(1);
    expect(res.body.quantityOnHand).toBe(beforeQty + 2);

    const after = await (await api()).get('/api/vendor/inventory').set(h);
    const rowAfter = after.body.find((r: { vendor_product_id?: number; vendorProductId?: number }) =>
      (r.vendor_product_id ?? r.vendorProductId) === 1,
    );
    expect(Number(rowAfter?.quantity_on_hand ?? rowAfter?.quantityOnHand)).toBe(beforeQty + 2);

    const txns = await (await api())
      .get('/api/vendor/inventory/1/transactions')
      .set(h);
    expect(txns.status).toBe(200);
    expect(txns.body[0].transactionType).toBe('restock');
    expect(txns.body[0].quantityChange).toBe(2);
    expect(txns.body[0].balanceAfter).toBe(beforeQty + 2);
  });
});

describe('vendor promotions', () => {
  it('rejects overlapping promotions on the same listing (400)', async () => {
    const session = await loginAs('pixelforge_rina');
    const h = auth(session.token);

    // vendor_product_id 4 (PixelForge GPU) — create then overlap.
    const first = await (await api()).post('/api/vendor/promotions').set(h).send({
      vendorProductId: 4,
      type: 'percentage',
      value: 7,
      startDate: '2027-01-01',
      endDate: '2027-01-31',
    });
    expect(first.status).toBe(201);

    const overlap = await (await api()).post('/api/vendor/promotions').set(h).send({
      vendorProductId: 4,
      type: 'fixed_amount',
      value: 500,
      startDate: '2027-01-15',
      endDate: '2027-02-15',
    });
    expect(overlap.status).toBe(400);

    await (await api()).delete(`/api/vendor/promotions/${first.body.id}`).set(h);
  });
});

describe('vendor order fulfillment', () => {
  // vendor_order 15 belongs to Byte Bazaar (vendor 2, dual-role user bytebazaar_ken), status processing.
  async function vendor2Session() {
    const session = await loginAs('bytebazaar_ken');
    const switched = await (await api())
      .post('/api/auth/switch-context')
      .set(auth(session.token))
      .send({ role: 'vendor' });
    expect(switched.status).toBe(200);
    return { token: switched.body.token as string };
  }

  it('rejects shipped transition without carrier/tracking (400)', async () => {
    const { token } = await vendor2Session();
    const res = await (await api())
      .post('/api/vendor/orders/15/status')
      .set(auth(token))
      .send({ status: 'shipped' });
    expect(res.status).toBe(400);
  });

  it('blocks cross-vendor status changes with 403', async () => {
    const session = await loginAs('pixelforge_rina');
    // vendor_order 15 belongs to Byte Bazaar (vendor 2).
    const res = await (await api())
      .post('/api/vendor/orders/15/status')
      .set(auth(session.token))
      .send({ status: 'processing' });
    expect(res.status).toBe(403);
  });

  it('ships a processing order via the 4-param proc and syncs Shipments', async () => {
    const { token } = await vendor2Session();
    const h = auth(token);

    const before = await (await api()).get('/api/vendor/orders/15/shipments').set(h);
    expect(before.status).toBe(200);

    const res = await (await api())
      .post('/api/vendor/orders/15/status')
      .set(h)
      .send({
        status: 'shipped',
        carrierName: 'LBC Express',
        trackingNumber: 'ITEST-TRACK-001',
      });
    expect(res.status).toBe(204);

    const after = await (await api()).get('/api/vendor/orders/15/shipments').set(h);
    expect(after.status).toBe(200);
    const shipped = after.body.find(
      (s: { shipment_status: string }) => s.shipment_status === 'shipped',
    );
    expect(shipped).toBeTruthy();
    expect(shipped.carrier_name ?? shipped.carrierName).toBe('LBC Express');
    expect(shipped.tracking_number ?? shipped.trackingNumber).toBe('ITEST-TRACK-001');
    expect(shipped.shipped_at ?? shipped.shippedAt).toBeTruthy();

    // Restore the seeded fixture so the suite is re-runnable (proc is forward-only).
    const { adminPool } = await import('../src/config/database.config');
    await adminPool.query(`UPDATE Vendor_Orders SET vendor_order_status = 'processing' WHERE vendor_order_id = 15`);
    await adminPool.query(
      `UPDATE Shipments SET shipment_status = 'packed', carrier_name = NULL, tracking_number = NULL, shipped_at = NULL, delivered_at = NULL WHERE shipment_id = 15`,
    );
  });

  it('rejects cancelling an already-shipped suborder (400) and exposes orderId/customerName', async () => {
    const session = await loginAs('pixelforge_rina');
    const h = auth(session.token);
    const orders = await (await api()).get('/api/vendor/orders').set(h);
    expect(orders.status).toBe(200);
    const shippedVo = orders.body.find((o: { status: string }) => o.status === 'shipped');
    expect(shippedVo).toBeTruthy();
    expect(shippedVo.orderId).toBeGreaterThan(0);
    expect(typeof shippedVo.customerName).toBe('string');

    const res = await (await api())
      .post(`/api/vendor/orders/${shippedVo.vendorOrderId}/status`)
      .set(h)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(400);
  });
});

describe('vendor dashboard', () => {
  it('returns sales summary with ratings, low-stock counts, and monthly/product breakdowns', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api()).get('/api/vendor/sales-summary').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.vendorName).toBe('PixelForge Computers');
    expect(res.body).toHaveProperty('netSales');
    expect(res.body).toHaveProperty('lowStockCount');
    expect(res.body).toHaveProperty('outOfStockCount');
    expect(Array.isArray(res.body.monthlySales)).toBe(true);
    expect(res.body.monthlySales.length).toBeGreaterThan(0);
    expect(Array.isArray(res.body.salesByProduct)).toBe(true);
    expect(res.body.salesByProduct.length).toBeGreaterThan(0);
  });
});
