/*
    File: backend/tests/cart-checkout.integration.test.ts
    Target Object(s): GET/POST/PATCH/DELETE /api/cart*, POST /api/checkout; sp_checkout_cart; Shopping_Carts/Cart_Items/Inventory
    Description: Integration tests for the cart and atomic checkout flow: lazy single-active-cart creation, item add/update/remove with stock validation, multi-vendor cart grouping, and sp_checkout_cart order creation with stock deduction and cart closure.
    Prerequisites: backend/src/app.ts, seeded listings with stock (vendor_product_id 8 = vendor 2 / product 1, qty 14)
*/

import { afterAll, describe, expect, it } from 'vitest';
import { api, auth, closeTestPools, loginAs } from './test-utils';

const VP_ID = 8; // Byte Bazaar listing of product 1, seeded qty 14

async function emptyCart(token: string) {
  const cart = await (await api()).get('/api/cart').set(auth(token));
  for (const group of cart.body.groups ?? []) {
    for (const item of group.items) {
      await (await api()).delete(`/api/cart/items/${item.cartItemId}`).set(auth(token));
    }
  }
}

afterAll(async () => {
  await closeTestPools();
});

describe('cart lifecycle', () => {
  it('lazily returns an active cart for a customer', async () => {
    const session = await loginAs('juan_dc');
    await emptyCart(session.token);
    const res = await (await api()).get('/api/cart').set(auth(session.token));
    expect(res.status).toBe(200);
    expect(res.body.cartId).toBeGreaterThan(0);
    expect(res.body.status).toBe('active');
    expect(res.body.groups).toEqual([]);
    expect(res.body.grandTotal).toBe(0);
  });

  it('adds, updates, and removes items with live pricing', async () => {
    const session = await loginAs('juan_dc');
    const h = auth(session.token);
    await emptyCart(session.token);

    const added = await (await api()).post('/api/cart/items').set(h).send({
      vendorProductId: VP_ID,
      quantity: 2,
    });
    expect(added.status).toBe(200);
    expect(added.body.itemCount).toBe(2);
    const group = added.body.groups[0];
    expect(group.vendorName).toBe('Byte Bazaar PH');
    expect(group.items[0].vendorSku).toBe('BB-CPU-7600X');
    expect(group.items[0].effectivePrice).toBeGreaterThan(0);
    expect(group.items[0].lineTotal).toBeCloseTo(group.items[0].effectivePrice * 2, 2);

    const itemId = group.items[0].cartItemId;
    const updated = await (await api())
      .patch(`/api/cart/items/${itemId}`)
      .set(h)
      .send({ quantity: 3 });
    expect(updated.status).toBe(200);
    expect(updated.body.itemCount).toBe(3);

    const removed = await (await api()).delete(`/api/cart/items/${itemId}`).set(h);
    expect(removed.status).toBe(200);
    expect(removed.body.itemCount).toBe(0);
  });

  it('rejects adding more than available stock', async () => {
    const session = await loginAs('juan_dc');
    const res = await (await api())
      .post('/api/cart/items')
      .set(auth(session.token))
      .send({ vendorProductId: VP_ID, quantity: 32767 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('forbids touching another user\'s cart item', async () => {
    const owner = await loginAs('juan_dc');
    const other = await loginAs('maria_s');
    const h = auth(owner.token);
    await emptyCart(owner.token);

    const added = await (await api()).post('/api/cart/items').set(h).send({
      vendorProductId: VP_ID,
      quantity: 1,
    });
    const itemId = added.body.groups.flatMap((g: { items: { cartItemId: number }[] }) => g.items)[0].cartItemId;

    const res = await (await api()).delete(`/api/cart/items/${itemId}`).set(auth(other.token));
    expect(res.status).toBe(403);

    // cleanup owner's item
    await (await api()).delete(`/api/cart/items/${itemId}`).set(h);
  });

  it('rejects customer cart routes when activeRole is vendor', async () => {
    const session = await loginAs('pixelforge_rina');
    const res = await (await api()).get('/api/cart').set(auth(session.token));
    expect(res.status).toBe(403);
  });

  it('rejects updating a cart item whose listing became inactive', async () => {
    const session = await loginAs('juan_dc');
    const h = auth(session.token);
    await emptyCart(session.token);
    const added = await (await api()).post('/api/cart/items').set(h).send({ vendorProductId: VP_ID, quantity: 1 });
    const itemId = added.body.groups[0].items[0].cartItemId;
    const { adminPool } = await import('../src/config/database.config');
    try {
      await adminPool.query(`UPDATE Vendor_Products SET listing_status = 'inactive' WHERE vendor_product_id = ?`, [VP_ID]);
      const res = await (await api()).patch(`/api/cart/items/${itemId}`).set(h).send({ quantity: 2 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LISTING_UNAVAILABLE');
    } finally {
      await adminPool.query(`UPDATE Vendor_Products SET listing_status = 'active' WHERE vendor_product_id = ?`, [VP_ID]);
      await emptyCart(session.token);
    }
  });
});

describe('POST /api/checkout', () => {
  it('creates an order atomically and closes the cart', async () => {
    const session = await loginAs('juan_dc');
    const h = auth(session.token);
    await emptyCart(session.token);

    await (await api()).post('/api/cart/items').set(h).send({ vendorProductId: VP_ID, quantity: 1 });
    const checkout = await (await api()).post('/api/checkout').set(h).send({
      shippingAddress: '123 Test St, Manila',
      paymentMethod: 'cash_on_delivery',
    });
    expect(checkout.status).toBe(201);
    expect(checkout.body.orderId).toBeGreaterThan(0);
    expect(checkout.body.vendorCount).toBe(1);
    expect(checkout.body.itemCount).toBe(1);
    expect(checkout.body.grandTotal).toBeGreaterThan(0);

    // Cart is now checked_out; a fresh GET returns a new empty active cart.
    const cartAfter = await (await api()).get('/api/cart').set(h);
    expect(cartAfter.status).toBe(200);
    expect(cartAfter.body.itemCount).toBe(0);
    expect(cartAfter.body.cartId).not.toBe(checkout.body.orderId);

    // Order detail reflects the purchase.
    const order = await (await api()).get(`/api/orders/${checkout.body.orderId}`).set(h);
    expect(order.status).toBe(200);
    expect(order.body.vendorOrders.length).toBe(1);
    expect(order.body.payment.method).toBe('cash_on_delivery');
    expect(order.body.overallStatus).toBeTruthy();
  });

  it('rejects checkout with an empty cart', async () => {
    const session = await loginAs('juan_dc');
    await emptyCart(session.token);
    const res = await (await api()).post('/api/checkout').set(auth(session.token)).send({
      shippingAddress: '123 Test St, Manila',
      paymentMethod: 'simulated_card',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EMPTY_CART');
  });

  it('requires authentication', async () => {
    const res = await (await api()).post('/api/checkout').send({
      shippingAddress: 'x',
      paymentMethod: 'cash_on_delivery',
    });
    expect(res.status).toBe(401);
  });

  it('creates multi-vendor suborders atomically and normalizes COD transactionReference', async () => {
    const session = await loginAs('maria_s');
    const h = auth(session.token);
    await emptyCart(session.token);
    // vp 8 = vendor 2, vp 20 = vendor 3
    await (await api()).post('/api/cart/items').set(h).send({ vendorProductId: 8, quantity: 1 });
    await (await api()).post('/api/cart/items').set(h).send({ vendorProductId: 20, quantity: 1 });

    const res = await (await api()).post('/api/checkout').set(h).send({
      shippingAddress: '88 Osmena Blvd, Cebu City',
      paymentMethod: 'cash_on_delivery',
      transactionReference: 'SHOULD-BE-CLEARED',
    });
    expect(res.status).toBe(201);
    expect(res.body.vendorCount).toBe(2);
    expect(res.body.itemCount).toBe(2);

    const detail = await (await api()).get(`/api/orders/${res.body.orderId}`).set(h);
    expect(detail.status).toBe(200);
    expect(detail.body.payment.reference).toBeNull();
    expect(detail.body.vendorOrders.length).toBe(2);

    // Clean up test order & restore inventory ledger cleanly
    const { adminPool } = await import('../src/config/database.config');
    const orderId = Number(res.body.orderId);
    await adminPool.query(`DELETE s FROM Shipments s JOIN Vendor_Orders vo ON vo.vendor_order_id = s.vendor_order_id WHERE vo.order_id = ?`, [orderId]);
    await adminPool.query(`DELETE oi FROM Order_Items oi JOIN Vendor_Orders vo ON vo.vendor_order_id = oi.vendor_order_id WHERE vo.order_id = ?`, [orderId]);
    await adminPool.query(`DELETE FROM Vendor_Orders WHERE order_id = ?`, [orderId]);
    await adminPool.query(`DELETE FROM Payments WHERE order_id = ?`, [orderId]);
    await adminPool.query(`DELETE FROM Orders WHERE order_id = ?`, [orderId]);
    await adminPool.query(`DELETE FROM Inventory_Transactions WHERE reason = ?`, [`Order #${orderId}`]);
    await adminPool.query(`UPDATE Inventory i SET i.quantity_on_hand = COALESCE((SELECT SUM(t.quantity_change) FROM Inventory_Transactions t WHERE t.vendor_product_id = i.vendor_product_id), 0) WHERE i.vendor_product_id IN (8, 20)`);
  });
});
