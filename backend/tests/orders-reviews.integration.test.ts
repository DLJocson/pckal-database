/*
    File: backend/tests/orders-reviews.integration.test.ts
    Target Object(s): GET /api/orders, GET /api/orders/:id, POST /api/order-items/:id/reviews; Orders/Vendor_Orders/Order_Items/Payments/Reviews
    Description: Integration tests for customer orders and verified reviews: order list/detail with nested vendor suborders, shipments, payments, and the derived overall_status (partially_shipped for mixed suborders), plus review gating (ownership, succeeded payment, completed suborder) and product_rating/seller_rating persistence.
    Prerequisites: backend/src/app.ts, seeded orders (order 9 = shipped+processing mix owned by paolo_r; order_item 6 = completed/unreviewed for paolo_r)
*/

import { afterAll, describe, expect, it } from 'vitest';
import type { RowDataPacket } from 'mysql2';
import { api, auth, closeTestPools, loginAs } from './test-utils';

async function unreviewedCompletedItems(userId: number, limit = 5): Promise<number[]> {
  const { readonlyPool } = await import('../src/config/database.config');
  const [rows] = await readonlyPool.query<RowDataPacket[]>(
    `SELECT oi.order_item_id
       FROM Order_Items oi
       JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id
       JOIN Orders o ON o.order_id = vo.order_id
       JOIN Payments pay ON pay.order_id = o.order_id
      WHERE o.user_id = ?
        AND vo.vendor_order_status = 'completed'
        AND pay.payment_status = 'succeeded'
        AND NOT EXISTS (SELECT 1 FROM Reviews r WHERE r.order_item_id = oi.order_item_id)
      ORDER BY oi.order_item_id
      LIMIT ?`,
    [userId, limit],
  );
  return rows.map((r) => Number(r.order_item_id));
}

async function deleteReview(reviewId: number) {
  const { adminPool } = await import('../src/config/database.config');
  await adminPool.query(`DELETE FROM Reviews WHERE review_id = ?`, [reviewId]);
}

afterAll(async () => {
  await closeTestPools();
});

describe('GET /api/orders', () => {
  it('lists only the authenticated user\'s orders', async () => {
    const session = await loginAs('paolo_r');
    const res = await (await api()).get('/api/orders').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const order of res.body) {
      expect(order).toHaveProperty('id');
      expect(order).toHaveProperty('status');
      expect(order).toHaveProperty('orderDate');
    }
  });

  it('requires authentication', async () => {
    const res = await (await api()).get('/api/orders');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/orders/:id', () => {
  it('derives partially_shipped for mixed suborder statuses', async () => {
    const session = await loginAs('paolo_r');
    const res = await (await api()).get('/api/orders/9').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('processing');
    expect(res.body.overallStatus).toBe('partially_shipped');
    expect(res.body.vendorOrders.length).toBe(2);
    const statuses = res.body.vendorOrders.map((v: { status: string }) => v.status).sort();
    expect(statuses).toEqual(['processing', 'shipped']);
    // At least the shipped suborder exposes shipment tracking info.
    const shipped = res.body.vendorOrders.find((v: { status: string }) => v.status === 'shipped');
    expect(shipped.shipment).toBeTruthy();
  });

  it('returns completed status for fully completed orders', async () => {
    const session = await loginAs('paolo_r');
    const res = await (await api()).get('/api/orders/3').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.overallStatus).toBe('completed');
    expect(res.body.vendorOrders[0].items.length).toBeGreaterThan(0);
  });

  it('hides other users\' orders behind 404', async () => {
    const session = await loginAs('maria_s');
    const res = await (await api()).get('/api/orders/9').set(auth(session.token));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/order-items/:id/reviews', () => {
  it('creates a review with product_rating and defaulted seller_rating', async () => {
    const session = await loginAs('paolo_r');
    const candidates = await unreviewedCompletedItems(7, 1); // paolo_r
    expect(candidates.length).toBeGreaterThan(0);
    const orderItemId = candidates[0];

    const res = await (await api())
      .post(`/api/order-items/${orderItemId}/reviews`)
      .set(auth(session.token))
      .send({ productRating: 5, reviewText: 'Great CPU, works perfectly.' });
    expect(res.status).toBe(201);
    expect(res.body.productRating).toBe(5);
    expect(res.body.sellerRating).toBe(5); // defaults to product_rating
    expect(res.body.comment).toBe('Great CPU, works perfectly.');
    expect(res.body.vendorName).toBeTruthy();
    await deleteReview(res.body.id); // restore fixture for reruns
  });

  it('persists an explicit distinct seller_rating', async () => {
    // juan_dc (user 5) has a separate completed/unreviewed item (order 13).
    const session = await loginAs('juan_dc');
    const candidates = await unreviewedCompletedItems(5, 5);
    expect(candidates.length).toBeGreaterThan(0);
    const res = await (await api())
      .post(`/api/order-items/${candidates[0]}/reviews`)
      .set(auth(session.token))
      .send({ productRating: 4, sellerRating: 2 });
    expect(res.status).toBe(201);
    expect(res.body.productRating).toBe(4);
    expect(res.body.sellerRating).toBe(2);
    await deleteReview(res.body.id);
  });

  it('rejects duplicate reviews on the same item', async () => {
    const session = await loginAs('paolo_r');
    const candidates = await unreviewedCompletedItems(7, 1);
    expect(candidates.length).toBeGreaterThan(0);
    const orderItemId = candidates[0];

    const first = await (await api())
      .post(`/api/order-items/${orderItemId}/reviews`)
      .set(auth(session.token))
      .send({ productRating: 5 });
    expect(first.status).toBe(201);

    const second = await (await api())
      .post(`/api/order-items/${orderItemId}/reviews`)
      .set(auth(session.token))
      .send({ productRating: 4 });
    expect(second.status).toBe(409);
    await deleteReview(first.body.id);
  });

  it('rejects reviews on items the user does not own', async () => {
    const session = await loginAs('maria_s');
    const res = await (await api())
      .post('/api/order-items/6/reviews')
      .set(auth(session.token))
      .send({ productRating: 5 });
    expect(res.status).toBe(403);
  });

  it('rejects reviews on non-completed orders', async () => {
    const session = await loginAs('paolo_r');
    // order_item from order 9 (processing/shipped, not completed) — find one.
    const order = await (await api()).get('/api/orders/9').set(auth(session.token));
    const item = order.body.vendorOrders
      .flatMap((v: { items: { orderItemId: number }[] }) => v.items)[0];
    const res = await (await api())
      .post(`/api/order-items/${item.orderItemId}/reviews`)
      .set(auth(session.token))
      .send({ productRating: 5 });
    expect([400, 409]).toContain(res.status);
  });

  it('allows owner to PATCH /api/reviews/:id and blocks non-owners with 403', async () => {
    const owner = await loginAs('paolo_r');
    const other = await loginAs('maria_s');
    const candidates = await unreviewedCompletedItems(7, 1);
    expect(candidates.length).toBeGreaterThan(0);

    const created = await (await api())
      .post(`/api/order-items/${candidates[0]}/reviews`)
      .set(auth(owner.token))
      .send({ productRating: 4, sellerRating: 4, reviewText: 'Initial review' });
    expect(created.status).toBe(201);

    try {
      const forbidden = await (await api())
        .patch(`/api/reviews/${created.body.id}`)
        .set(auth(other.token))
        .send({ productRating: 1 });
      expect(forbidden.status).toBe(403);

      const updated = await (await api())
        .patch(`/api/reviews/${created.body.id}`)
        .set(auth(owner.token))
        .send({ productRating: 5, reviewText: 'Updated review text' });
      expect(updated.status).toBe(200);
      expect(updated.body.productRating).toBe(5);
      expect(updated.body.sellerRating).toBe(4);
      expect(updated.body.comment).toBe('Updated review text');
    } finally {
      await deleteReview(created.body.id);
    }
  });
});
